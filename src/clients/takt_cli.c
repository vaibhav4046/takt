/*
 * Takt Operator CLI Client (takt_cli)
 *
 * Exercises /dev/takt0 on QNX OS 8.0 via devctl() & capability shm_open_handle():
 *   --ping                  : Gate 1 walking skeleton check
 *   --load <slot> <file>    : Load .takt model into static slot
 *   --telemetry             : Print live JSON telemetry snapshot
 *   --mode <lo|hi>          : Force Burns-Davis AMC mode
 *   --bench-10k             : Execute 10,000 consecutive inferences (Proof 1)
 *   --adversarial-50        : Inject 50 adversarial faults, verify 50/50 catch (Proof 4)
 *   --shm-acl-test          : Verify shm_create_handle() + ConnectClientInfoExt() EPERM/EACCES (Proof 5)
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
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

#ifdef __QNXNTO__
#include <devctl.h>
#endif

static uint64_t now_us(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (uint64_t)ts.tv_sec * 1000000ULL + (uint64_t)ts.tv_nsec / 1000ULL;
}

#ifdef __QNXNTO__

static int open_takt(void) {
    int fd = open(TAKT_DEVICE_PATH, O_RDWR);
    if (fd < 0) {
        perror("open(" TAKT_DEVICE_PATH ")");
    }
    return fd;
}

static int cmd_ping(int fd) {
    int32_t val = 42;
    int rc = devctl(fd, DCMD_TAKT_PING, &val, sizeof(val), NULL);
    if (rc != EOK) {
        fprintf(stderr, "DCMD_TAKT_PING failed: %s (%d)\n", strerror(rc), rc);
        return 1;
    }
    printf("TAKT_PING_OK input=42 reply=%d (expected=%d)\n", val, 42 + 0x544B);
    return (val == 42 + 0x544B) ? 0 : 1;
}

static int cmd_load(int fd, uint32_t slot, const char *path, uint32_t crit) {
    takt_load_model_req_t req;
    memset(&req, 0, sizeof(req));
    req.slot_id = slot;
    req.criticality = crit;
    strncpy(req.model_path, path, TAKT_MAX_PATH_LEN - 1u);
    int rc = devctl(fd, DCMD_TAKT_LOAD_MODEL, &req, sizeof(req), NULL);
    if (rc != EOK) {
        fprintf(stderr, "DCMD_TAKT_LOAD_MODEL failed: %s (%d)\n", strerror(rc), rc);
        return 1;
    }
    printf("MODEL_LOADED slot=%u path=%s crit=%u\n", slot, path, crit);
    return 0;
}

static int cmd_telemetry(int fd) {
    takt_telemetry_t t;
    memset(&t, 0, sizeof(t));
    int rc = devctl(fd, DCMD_TAKT_GET_TELEMETRY, &t, sizeof(t), NULL);
    if (rc != EOK) {
        fprintf(stderr, "DCMD_TAKT_GET_TELEMETRY failed: %s (%d)\n", strerror(rc), rc);
        return 1;
    }
    printf("{\n"
           "  \"abi_version\": %u,\n"
           "  \"amc_mode\": \"%s\",\n"
           "  \"simd_backend\": %u,\n"
           "  \"active_models\": %u,\n"
           "  \"active_shm_slots\": %u,\n"
           "  \"heap_allocs_hotpath\": %u,\n"
           "  \"cycles_per_sec\": %" PRIu64 ",\n"
           "  \"total_inferences\": %" PRIu64 ",\n"
           "  \"hi_inferences\": %" PRIu64 ",\n"
           "  \"lo_inferences\": %" PRIu64 ",\n"
           "  \"lo_shed_count\": %" PRIu64 ",\n"
           "  \"verdict_authorized\": %" PRIu64 ",\n"
           "  \"verdict_projected\": %" PRIu64 ",\n"
           "  \"verdict_simplex_hac\": %" PRIu64 ",\n"
           "  \"verdict_blocked\": %" PRIu64 ",\n"
           "  \"acl_denied_count\": %" PRIu64 ",\n"
           "  \"hi_deadline_misses\": %" PRIu64 ",\n"
           "  \"arena_bytes_static\": %" PRIu64 ",\n"
           "  \"min_cycles\": %" PRIu64 ",\n"
           "  \"p50_cycles\": %" PRIu64 ",\n"
           "  \"p95_cycles\": %" PRIu64 ",\n"
           "  \"p99_cycles\": %" PRIu64 ",\n"
           "  \"max_cycles\": %" PRIu64 "\n"
           "}\n",
           t.abi_version, t.amc_mode ? "HI" : "LO", t.simd_backend,
           t.active_models, t.active_shm_slots, t.heap_allocs_hotpath,
           t.cycles_per_sec, t.total_inferences, t.hi_inferences, t.lo_inferences,
           t.lo_shed_count, t.verdict_authorized, t.verdict_projected,
           t.verdict_simplex_hac, t.verdict_blocked, t.acl_denied_count,
           t.hi_deadline_misses, t.arena_bytes_static,
           t.min_cycles, t.p50_cycles, t.p95_cycles, t.p99_cycles, t.max_cycles);
    return 0;
}

static int cmd_mode(int fd, uint32_t mode) {
    takt_mode_req_t req;
    memset(&req, 0, sizeof(req));
    req.target_mode = mode;
    int rc = devctl(fd, DCMD_TAKT_FORCE_MODE, &req, sizeof(req), NULL);
    if (rc != EOK) {
        fprintf(stderr, "DCMD_TAKT_FORCE_MODE failed: %s (%d)\n", strerror(rc), rc);
        return 1;
    }
    printf("AMC_MODE_SET mode=%s\n", req.current_mode ? "HI" : "LO");
    return 0;
}

static int cmd_bench_10k(int fd) {
    takt_infer_msg_t msg;
    memset(&msg, 0, sizeof(msg));
    msg.slot_id = 0;
    msg.criticality = TAKT_CRIT_HI;
    msg.input_len = 32;
    for (int i = 0; i < 32; ++i) msg.input_q8[i] = (int8_t)((i * 5) - 60);

    for (int iter = 0; iter < 10000; ++iter) {
        uint64_t t = now_us();
        msg.sensor_timestamp_us = t - 500ULL;
        msg.now_timestamp_us = t;
        msg.input_q8[0] = (int8_t)((iter & 0x3F) - 32);
        int rc = devctl(fd, DCMD_TAKT_INFER_BOUNDED, &msg, sizeof(msg), NULL);
        if (rc != EOK || msg.status != TAKT_OK) {
            fprintf(stderr, "bench-10k failed at iter %d: rc=%d status=%d\n", iter, rc, msg.status);
            return 1;
        }
    }
    printf("BENCH_10K_OK completed=10000 last_cycles=%" PRIu64 " last_ns=%" PRIu64 "\n",
           msg.cycles_total, msg.latency_ns);
    return 0;
}

static int cmd_adversarial_50(int fd) {
    int caught = 0;
    int projected = 0;
    int simplex = 0;

    for (int i = 0; i < 50; ++i) {
        takt_infer_msg_t msg;
        memset(&msg, 0, sizeof(msg));
        msg.slot_id = 0;
        msg.criticality = TAKT_CRIT_HI;
        msg.input_len = 32;
        uint64_t t = now_us();
        msg.now_timestamp_us = t;
        msg.sensor_timestamp_us = t - 2000ULL;

        for (int k = 0; k < 32; ++k) msg.input_q8[k] = 10;

        if (i % 4 == 0) {
            /* Torque overrun: 185 Nm (> 120 Nm max) */
            msg.flags = TAKT_FLAG_OVERRIDE_PROPOSAL;
            msg.override_proposal_milli[0] = 50;
            msg.override_proposal_milli[1] = 200;
            msg.override_proposal_milli[2] = 185000 + i * 1000;
            msg.override_proposal_milli[3] = 100;
        } else if (i % 4 == 1) {
            /* Stale LiDAR / sensor epoch: 95 ms (> 20 ms limit) */
            msg.sensor_timestamp_us = t - (95000ULL + (uint64_t)i * 1000ULL);
        } else if (i % 4 == 2) {
            /* Steering envelope violation: -720 mrad (< -450 mrad min) */
            msg.flags = TAKT_FLAG_OVERRIDE_PROPOSAL;
            msg.override_proposal_milli[0] = -720 - i * 5;
            msg.override_proposal_milli[1] = 100;
            msg.override_proposal_milli[2] = 10000;
            msg.override_proposal_milli[3] = 50;
        } else {
            /* Out-of-distribution saturated sensor vector (abs sum = 32*127 = 4064 > 3600) */
            for (int k = 0; k < 32; ++k) msg.input_q8[k] = 127;
        }

        int rc = devctl(fd, DCMD_TAKT_INFER_BOUNDED, &msg, sizeof(msg), NULL);
        if (rc != EOK) {
            fprintf(stderr, "adversarial case %d devctl err: %s\n", i, strerror(rc));
            return 1;
        }
        if (msg.verdict != TAKT_VERDICT_AUTHORIZED) {
            caught++;
            if (msg.verdict == TAKT_VERDICT_PROJECTED) projected++;
            if (msg.verdict == TAKT_VERDICT_SIMPLEX_HAC) simplex++;
        }
        if (i < 6) {
            printf("CASE_%02d verdict=%u reason=0x%x q=%d prop_torque=%d auth_torque=%d lat_ns=%" PRIu64 "\n",
                   i, msg.verdict, msg.reason_mask, msg.robust_margin_q_milli,
                   msg.proposed_action_milli[2], msg.authorized_action_milli[2], msg.latency_ns);
        }
    }
    printf("ADVERSARIAL_50_RESULT caught=%d/50 projected=%d simplex_hac=%d\n", caught, projected, simplex);
    return (caught == 50) ? 0 : 1;
}

static int cmd_shm_acl_test(int fd) {
    /* 1. Parent requests capability-scoped zero-copy SHM handle */
    takt_shm_slot_req_t sreq;
    memset(&sreq, 0, sizeof(sreq));
    sreq.slot_id = 0;
    int rc = devctl(fd, DCMD_TAKT_CREATE_SHM_SLOT, &sreq, sizeof(sreq), NULL);
    if (rc != EOK) {
        fprintf(stderr, "DCMD_TAKT_CREATE_SHM_SLOT failed: %s\n", strerror(rc));
        return 1;
    }
    printf("SHM_HANDLE_ISSUED pid=%u handle=0x%" PRIx64 "\n", sreq.client_pid, sreq.shm_handle);

    int shm_fd = shm_open_handle((shm_handle_t)sreq.shm_handle, O_RDWR);
    if (shm_fd < 0) {
        perror("shm_open_handle(owner)");
        return 1;
    }
    takt_shm_tensor_page_t *page = mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_SHARED, shm_fd, 0);
    if (page == MAP_FAILED) {
        perror("mmap(owner)");
        close(shm_fd);
        return 1;
    }

    page->input_len = 32;
    page->sensor_timestamp_us = now_us() - 1000ULL;
    for (int i = 0; i < 32; ++i) page->input_q8[i] = 8;

    takt_infer_msg_t im;
    memset(&im, 0, sizeof(im));
    im.slot_id = 0;
    im.criticality = TAKT_CRIT_HI;
    rc = devctl(fd, DCMD_TAKT_INFER_SHM, &im, sizeof(im), NULL);
    if (rc != EOK || im.status != TAKT_OK) {
        fprintf(stderr, "Owner DCMD_TAKT_INFER_SHM failed: rc=%d status=%d\n", rc, im.status);
        return 1;
    }
    printf("OWNER_SHM_INFER_OK verdict=%u seq=%" PRIu64 " lat_ns=%" PRIu64 "\n",
           page->verdict, page->seq, page->latency_ns);

    /* 2. Fork an unprivileged child (UID 1000) to attack cross-client SHM & policy write */
    fflush(stdout);
    pid_t pid = fork();
    if (pid == 0) {
        close(fd);
        setgid(1000);
        setuid(1000);
        int cfd = open(TAKT_DEVICE_PATH, O_RDWR);
        int attack_shm = shm_open_handle((shm_handle_t)sreq.shm_handle, O_RDWR);
        int shm_err = (attack_shm < 0) ? errno : 0;
        if (attack_shm >= 0) close(attack_shm);

        takt_guard_policy_t evil;
        memset(&evil, 0, sizeof(evil));
        evil.slot_id = 0;
        evil.action_dim = 4;
        int pol_rc = devctl(cfd, DCMD_TAKT_SET_POLICY, &evil, sizeof(evil), NULL);

        takt_infer_msg_t steal;
        memset(&steal, 0, sizeof(steal));
        steal.slot_id = 0;
        int steal_rc = devctl(cfd, DCMD_TAKT_INFER_SHM, &steal, sizeof(steal), NULL);
        close(cfd);

        printf("ATTACKER_RESULTS uid=%u cross_shm_errno=%d(%s) policy_write_rc=%d(%s) cross_infer_shm_rc=%d(%s)\n",
               (unsigned)geteuid(), shm_err, strerror(shm_err),
               pol_rc, strerror(pol_rc), steal_rc, strerror(steal_rc));
        fflush(stdout);
        _exit((shm_err != 0 && pol_rc == EPERM && steal_rc == EACCES) ? 0 : 1);
    }

    int status = 0;
    waitpid(pid, &status, 0);
    munmap(page, 4096);
    close(shm_fd);
    return (WIFEXITED(status) && WEXITSTATUS(status) == 0) ? 0 : 1;
}

int main(int argc, char **argv) {
    if (argc < 2) {
        fprintf(stderr, "Usage: takt_cli --ping | --load <slot> <path> [hi|lo] | --telemetry | --mode <lo|hi> | --bench-10k | --adversarial-50 | --shm-acl-test\n");
        return 2;
    }
    int fd = open_takt();
    if (fd < 0) return 1;

    int rc = 2;
    if (strcmp(argv[1], "--ping") == 0) {
        rc = cmd_ping(fd);
    } else if (strcmp(argv[1], "--load") == 0 && argc >= 4) {
        uint32_t crit = (argc >= 5 && strcmp(argv[4], "lo") == 0) ? TAKT_CRIT_LO : TAKT_CRIT_HI;
        rc = cmd_load(fd, (uint32_t)atoi(argv[2]), argv[3], crit);
    } else if (strcmp(argv[1], "--telemetry") == 0) {
        rc = cmd_telemetry(fd);
    } else if (strcmp(argv[1], "--mode") == 0 && argc >= 3) {
        rc = cmd_mode(fd, (strcmp(argv[2], "hi") == 0) ? TAKT_MODE_HI : TAKT_MODE_LO);
    } else if (strcmp(argv[1], "--bench-10k") == 0) {
        rc = cmd_bench_10k(fd);
    } else if (strcmp(argv[1], "--adversarial-50") == 0) {
        rc = cmd_adversarial_50(fd);
    } else if (strcmp(argv[1], "--shm-acl-test") == 0) {
        rc = cmd_shm_acl_test(fd);
    }
    close(fd);
    return rc;
}

#else
int main(void) {
    fprintf(stderr, "takt_cli targets QNX OS 8.0 (qcc -Vgcc_ntox86_64).\n");
    return 1;
}
#endif
