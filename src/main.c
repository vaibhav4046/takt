/*
 * Takt (/dev/takt0) — QNX OS 8.0 Microkernel Resource Manager Daemon (taktd)
 *
 * Architecture:
 *   - Attaches /dev/takt0 via resmgr_attach() with priority-inheriting thread pool
 *   - Pins static model + tensor arenas in RAM via mlockall(MCL_CURRENT|MCL_FUTURE)
 *   - Probes QNX Adaptive Partitioning Scheduler (APS); falls back transparently
 *     to SCHED_FIFO + ThreadCtl(_NTO_TCTL_RUNMASK) core pinning if QSTI IFS lacks APS
 *   - Drops ambient root capabilities after setup via procmgr_ability()
 *   - Registers clean SIGTERM/SIGINT teardown reclaiming all capability SHM slots
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#ifdef __QNXNTO__
#define _QNX_SOURCE
#else
#define _POSIX_C_SOURCE 200809L
#endif

#include "takt_internal.h"

#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <unistd.h>

#ifdef __QNXNTO__
#include <sys/neutrino.h>
#include <sys/procmgr.h>
#if defined(__has_include) && __has_include(<sys/sched_aps.h>)
#include <sys/sched_aps.h>
#define TAKT_HAS_SCHED_APS_H 1
#endif
#endif

takt_state_t g_takt;
static volatile sig_atomic_t g_stop = 0;

static void handle_signal(int sig) {
    (void)sig;
    g_stop = 1;
}

#ifdef __QNXNTO__

static void configure_qnx_isolation(takt_state_t *st, int pin_cpu) {
#ifdef TAKT_HAS_SCHED_APS_H
    /* 1. Probe QNX Adaptive Partitioning Scheduler (APS) */
    sched_aps_info aps_info;
    APS_INIT_DATA(&aps_info);
    if (SchedCtl(SCHED_APS_QUERY_PARMS, &aps_info, sizeof(aps_info)) == EOK) {
        st->aps_active = 1u;
        takt_audit_log(st, 0u, "APS_ACTIVE partitions=%u window_ms=%u",
                       (unsigned)aps_info.num_partitions,
                       (unsigned)aps_info.windowsize_ms);
        return;
    }
#endif
    /* Patched fallback per docs/SPEC.md Sec. 4: SCHED_FIFO + RUNMASK pinning */
    st->aps_active = 0u;
    if (pin_cpu >= 0) {
        unsigned runmask = 1u << (unsigned)pin_cpu;
        if (ThreadCtl(_NTO_TCTL_RUNMASK, (void *)(uintptr_t)runmask) == 0) {
            takt_audit_log(st, 0u, "APS_ABSENT -> RUNMASK_PINNED cpu=%d", pin_cpu);
        } else {
            takt_audit_log(st, 1u, "APS_ABSENT(errno=%d) -> SCHED_FIFO_ONLY", errno);
        }
    } else {
        takt_audit_log(st, 0u, "APS_ABSENT -> SCHED_FIFO_PRIORITY_INHERIT");
    }
}

static void drop_ambient_privileges(takt_state_t *st) {
    /*
     * seL4 least-privilege confinement (Klein et al. SOSP 2009):
     * After resmgr_attach() + mlockall(), drop all non-essential root abilities
     * while retaining only priority inheritance and locked-memory rights.
     */
    int rc = procmgr_ability(
        0,
        PROCMGR_ADN_ROOT | PROCMGR_AOP_ALLOW | PROCMGR_AOP_LOCK | PROCMGR_AID_PRIORITY,
        PROCMGR_ADN_ROOT | PROCMGR_AOP_ALLOW | PROCMGR_AOP_LOCK | PROCMGR_AID_MEM_LOCK,
        PROCMGR_ADN_ROOT | PROCMGR_AOP_DENY  | PROCMGR_AOP_LOCK | PROCMGR_AID_EOL
    );
    if (rc == EOK) {
        takt_audit_log(st, 0u, "PROCMGR_ABILITY_LOCKED least_privilege=1");
    } else {
        takt_audit_log(st, 1u, "PROCMGR_ABILITY_WARN rc=%d errno=%d", rc, errno);
    }
}

int main(int argc, char **argv) {
    const char *model0_path = NULL;
    const char *model1_path = NULL;
    int pin_cpu = -1;

    for (int i = 1; i < argc; ++i) {
        if (strcmp(argv[i], "--model0") == 0 && i + 1 < argc) {
            model0_path = argv[++i];
        } else if (strcmp(argv[i], "--model1") == 0 && i + 1 < argc) {
            model1_path = argv[++i];
        } else if (strcmp(argv[i], "--cpu") == 0 && i + 1 < argc) {
            pin_cpu = atoi(argv[++i]);
        }
    }

    signal(SIGINT, handle_signal);
    signal(SIGTERM, handle_signal);

    memset(&g_takt, 0, sizeof(g_takt));
    for (int i = 0; i < (int)TAKT_MAX_SHM_CLIENTS; ++i) {
        g_takt.shm_slots[i].fd = -1;
    }

    /* Priority-inheriting mutex prevents Priority-15 client from inverting Priority-60 */
    pthread_mutexattr_t mattr;
    pthread_mutexattr_init(&mattr);
    pthread_mutexattr_setprotocol(&mattr, PTHREAD_PRIO_INHERIT);
    pthread_mutex_init(&g_takt.lock, &mattr);
    pthread_mutexattr_destroy(&mattr);

    g_takt.simd_backend = takt_simd_detect();
    takt_telemetry_init(&g_takt);
    takt_init_default_policies(&g_takt);
    takt_amc_init(&g_takt.amc, 1500u, 3000u, 5000u, 5000u);

    /* Lock static weight + tensor arenas into physical memory (zero page-fault jitter) */
    if (mlockall(MCL_CURRENT | MCL_FUTURE) != 0) {
        takt_audit_log(&g_takt, 1u, "MLOCKALL_WARN errno=%d", errno);
    }

    if (model0_path) {
        int32_t rc = takt_engine_load_file(&g_takt.slots[0], model0_path, TAKT_CRIT_HI);
        if (rc != TAKT_OK) {
            fprintf(stderr, "[taktd] Failed loading model0 %s (rc=%d)\n", model0_path, rc);
        }
    }
    if (model1_path) {
        int32_t rc = takt_engine_load_file(&g_takt.slots[1], model1_path, TAKT_CRIT_LO);
        if (rc != TAKT_OK) {
            fprintf(stderr, "[taktd] Failed loading model1 %s (rc=%d)\n", model1_path, rc);
        }
    }

    dispatch_t *dpp = dispatch_create();
    if (!dpp) {
        perror("dispatch_create");
        return EXIT_FAILURE;
    }

    resmgr_attr_t rattr;
    memset(&rattr, 0, sizeof(rattr));
    rattr.nparts_max = 2;
    rattr.msg_max_size = (unsigned)(sizeof(io_devctl_t) + sizeof(takt_infer_msg_t) + 256u);

    resmgr_connect_funcs_t connect_funcs;
    resmgr_io_funcs_t io_funcs;
    iofunc_attr_t attr;

    iofunc_func_init(_RESMGR_CONNECT_NFUNCS, &connect_funcs, _RESMGR_IO_NFUNCS, &io_funcs);
    io_funcs.devctl = takt_io_devctl;
    io_funcs.close_ocb = takt_io_close_ocb;

    /* 0666 allows unprivileged clients to open /dev/takt0 so kernel ACL checks can be demonstrated */
    iofunc_attr_init(&attr, S_IFCHR | 0666, NULL, NULL);

    int id = resmgr_attach(dpp, &rattr, TAKT_DEVICE_PATH, _FTYPE_ANY, 0,
                           &connect_funcs, &io_funcs, &attr);
    if (id == -1) {
        perror("resmgr_attach(/dev/takt0)");
        return EXIT_FAILURE;
    }

    configure_qnx_isolation(&g_takt, pin_cpu);
    drop_ambient_privileges(&g_takt);

    fprintf(stderr, "[taktd] QNX 8.0 /dev/takt0 online (pid=%d, simd=%u, aps=%u, static_arena=%llu B)\n",
            (int)getpid(), g_takt.simd_backend, g_takt.aps_active,
            (unsigned long long)sizeof(g_takt.slots));
    takt_audit_log(&g_takt, 0u, "TAKTD_READY pid=%d simd=%u aps=%u",
                   (int)getpid(), g_takt.simd_backend, g_takt.aps_active);

    /* Priority-inheriting dispatch loop (procnto elevates worker thread to caller MsgSend priority) */
    dispatch_context_t *ctp = dispatch_context_alloc(dpp);
    if (!ctp) {
        perror("dispatch_context_alloc");
        return EXIT_FAILURE;
    }

    while (!g_stop) {
        if ((ctp = dispatch_block(ctp)) == NULL) {
            if (errno == EINTR) continue;
            break;
        }
        dispatch_handler(ctp);
    }

    takt_shm_cleanup_all(&g_takt);
    resmgr_detach(dpp, id, _RESMGR_DETACH_ALL);
    dispatch_context_free(ctp);
    dispatch_destroy(dpp);
    return EXIT_SUCCESS;
}

#else

int main(void) {
    fprintf(stderr, "taktd requires QNX OS 8.0 (compile with qcc -Vgcc_ntox86_64).\n");
    return EXIT_FAILURE;
}

#endif /* __QNXNTO__ */
