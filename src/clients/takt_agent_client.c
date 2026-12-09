/*
 * Takt Priority-15 Soft Real-Time Agent Client & Contention Generator (takt_agent_client)
 *
 * Generates low-criticality (LO) agentic inference traffic + optional CPU stress
 * to validate mixed-criticality preemption (Proof 3) and mid-flight slay -9
 * client crash isolation with zero SHM leaks (Proof 6).
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#ifdef __QNXNTO__
#define _QNX_SOURCE
#else
#define _POSIX_C_SOURCE 200809L
#endif

#include "takt_abi.h"

#include <errno.h>
#include <fcntl.h>
#include <inttypes.h>
#include <sched.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <time.h>
#include <unistd.h>

#ifdef __QNXNTO__
#include <devctl.h>
#include <sys/neutrino.h>
#endif

static uint64_t now_us(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (uint64_t)ts.tv_sec * 1000000ULL + (uint64_t)ts.tv_nsec / 1000ULL;
}

#ifdef __QNXNTO__

int main(int argc, char **argv) {
    int duration_ms = 2000;
    int priority = 15;
    int cpu_stress = 0;
    int use_shm = 0;
    int pin_cpu = -1;

    for (int i = 1; i < argc; ++i) {
        if (strcmp(argv[i], "--duration-ms") == 0 && i + 1 < argc) duration_ms = atoi(argv[++i]);
        else if (strcmp(argv[i], "--prio") == 0 && i + 1 < argc) priority = atoi(argv[++i]);
        else if (strcmp(argv[i], "--cpu") == 0 && i + 1 < argc) pin_cpu = atoi(argv[++i]);
        else if (strcmp(argv[i], "--cpu-stress") == 0) cpu_stress = 1;
        else if (strcmp(argv[i], "--use-shm") == 0) use_shm = 1;
    }

    if (pin_cpu >= 0) {
        unsigned runmask = 1u << (unsigned)pin_cpu;
        ThreadCtl(_NTO_TCTL_RUNMASK, (void *)(uintptr_t)runmask);
    }

    if (priority > 0) {
        struct sched_param sp;
        memset(&sp, 0, sizeof(sp));
        sp.sched_priority = priority;
        sched_setscheduler(0, SCHED_FIFO, &sp);
    }

    int fd = open(TAKT_DEVICE_PATH, O_RDWR);
    if (fd < 0) {
        perror("open(" TAKT_DEVICE_PATH ")");
        return 1;
    }

    takt_shm_tensor_page_t *page = NULL;
    int shm_fd = -1;
    if (use_shm) {
        takt_shm_slot_req_t sreq;
        memset(&sreq, 0, sizeof(sreq));
        sreq.slot_id = 0;
        if (devctl(fd, DCMD_TAKT_CREATE_SHM_SLOT, &sreq, sizeof(sreq), NULL) == EOK) {
            shm_fd = shm_open_handle((shm_handle_t)sreq.shm_handle, O_RDWR);
            if (shm_fd >= 0) {
                page = mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_SHARED, shm_fd, 0);
            }
        }
    }

    uint64_t start_us = now_us();
    uint64_t end_us = start_us + (uint64_t)duration_ms * 1000ULL;
    uint64_t sent = 0, shed = 0;

    while (now_us() < end_us) {
        if (cpu_stress) {
            volatile uint64_t spin = 0;
            for (int k = 0; k < 50000; ++k) spin += (uint64_t)k * 3ULL;
            (void)spin;
        }

        takt_infer_msg_t msg;
        memset(&msg, 0, sizeof(msg));
        msg.slot_id = 0;
        msg.criticality = TAKT_CRIT_LO;
        msg.input_len = 32;
        uint64_t t = now_us();
        msg.sensor_timestamp_us = t - 1000ULL;
        msg.now_timestamp_us = t;

        int rc;
        if (page && page != MAP_FAILED) {
            page->input_len = 32;
            page->sensor_timestamp_us = msg.sensor_timestamp_us;
            rc = devctl(fd, DCMD_TAKT_INFER_SHM, &msg, sizeof(msg), NULL);
        } else {
            rc = devctl(fd, DCMD_TAKT_INFER_BOUNDED, &msg, sizeof(msg), NULL);
        }

        if (rc == EOK) {
            sent++;
            if (msg.status == TAKT_ERR_SHED_LO) shed++;
        } else if (rc == ESRCH) {
            break;
        }
    }

    printf("AGENT_CLIENT_DONE pid=%d prio=%d sent=%" PRIu64 " shed=%" PRIu64 "\n",
           (int)getpid(), priority, sent, shed);

    if (page && page != MAP_FAILED) munmap(page, 4096);
    if (shm_fd >= 0) close(shm_fd);
    close(fd);
    return 0;
}

#else
int main(void) {
    fprintf(stderr, "takt_agent_client targets QNX OS 8.0.\n");
    return 1;
}
#endif
