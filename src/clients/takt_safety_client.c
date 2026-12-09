/*
 * Takt Priority-60 SCHED_FIFO Hard Real-Time Safety Client (takt_safety_client)
 *
 * Emulates a 200 Hz (5 ms period) robotics/SDV reflex safety loop calling /dev/takt0.
 * Measures authentic QNX ClockCycles() end-to-end latency (p50/p95/p99/max) and
 * handles authentic QNX ESRCH server crash detection with clean reconnect after
 * HAM / takt_watch respawns /dev/takt0.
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
#include <time.h>
#include <unistd.h>

#ifdef __QNXNTO__
#include <devctl.h>
#include <sys/neutrino.h>
#include <sys/syspage.h>
#endif

static int cmp_u64(const void *a, const void *b) {
    uint64_t va = *(const uint64_t *)a;
    uint64_t vb = *(const uint64_t *)b;
    return (va > vb) - (va < vb);
}

static uint64_t now_us(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (uint64_t)ts.tv_sec * 1000000ULL + (uint64_t)ts.tv_nsec / 1000ULL;
}

#ifdef __QNXNTO__

int main(int argc, char **argv) {
    int count = 200;
    int period_us = 5000;
    int priority = 60;
    int reconnect_mode = 0;
    int pin_cpu = -1;

    for (int i = 1; i < argc; ++i) {
        if (strcmp(argv[i], "--count") == 0 && i + 1 < argc) count = atoi(argv[++i]);
        else if (strcmp(argv[i], "--period-us") == 0 && i + 1 < argc) period_us = atoi(argv[++i]);
        else if (strcmp(argv[i], "--prio") == 0 && i + 1 < argc) priority = atoi(argv[++i]);
        else if (strcmp(argv[i], "--cpu") == 0 && i + 1 < argc) pin_cpu = atoi(argv[++i]);
        else if (strcmp(argv[i], "--reconnect") == 0) reconnect_mode = 1;
    }

    if (pin_cpu >= 0) {
        unsigned runmask = 1u << (unsigned)pin_cpu;
        ThreadCtl(_NTO_TCTL_RUNMASK, (void *)(uintptr_t)runmask);
    }

    if (priority > 0) {
        struct sched_param sp;
        memset(&sp, 0, sizeof(sp));
        sp.sched_priority = priority;
        if (sched_setscheduler(0, SCHED_FIFO, &sp) != 0) {
            perror("sched_setscheduler(SCHED_FIFO)");
        }
    }

    int fd = open(TAKT_DEVICE_PATH, O_RDWR);
    if (fd < 0) {
        perror("open(" TAKT_DEVICE_PATH ")");
        return 1;
    }

    uint64_t cps = SYSPAGE_ENTRY(qtime)->cycles_per_sec;
    if (cps == 0ULL) cps = 1000000000ULL;

    uint64_t *samples = (uint64_t *)calloc((size_t)count, sizeof(uint64_t));
    if (!samples) return 1;

    int ok_beats = 0;
    int missed_beats = 0;
    int esrch_events = 0;
    int reconnected = 0;

    for (int i = 0; i < count; ++i) {
        takt_infer_msg_t msg;
        memset(&msg, 0, sizeof(msg));
        msg.slot_id = 0;
        msg.criticality = TAKT_CRIT_HI;
        msg.input_len = 32;
        uint64_t t = now_us();
        msg.sensor_timestamp_us = t - 1000ULL;
        msg.now_timestamp_us = t;
        for (int k = 0; k < 32; ++k) msg.input_q8[k] = (int8_t)((i + k) % 90 - 45);

        uint64_t c0 = ClockCycles();
        int rc = devctl(fd, DCMD_TAKT_INFER_BOUNDED, &msg, sizeof(msg), NULL);
        uint64_t c1 = ClockCycles();

        if (rc != EOK) {
            if (rc == ESRCH || rc == EBADF || rc == ECONNRESET) {
                esrch_events++;
                printf("SAFETY_CLIENT_FAULT beat=%d errno=%d(%s) -> ENTER_SAFE_STATE\n",
                       i, rc, strerror(rc));
                fflush(stdout);
                if (reconnect_mode) {
                    close(fd);
                    fd = -1;
                    for (int retry = 0; retry < 40; ++retry) {
                        struct timespec rslp = { 0, 50000000L };
                        nanosleep(&rslp, NULL);
                        fd = open(TAKT_DEVICE_PATH, O_RDWR);
                        if (fd >= 0) {
                            reconnected++;
                            printf("SAFETY_CLIENT_RECONNECTED beat=%d retries=%d\n", i, retry + 1);
                            fflush(stdout);
                            break;
                        }
                    }
                    if (fd < 0) break;
                    continue;
                }
            }
            missed_beats++;
            continue;
        }

        uint64_t cyc = c1 - c0;
        uint64_t us = (cyc * 1000000ULL) / cps;
        samples[ok_beats++] = cyc;
        if (us > (uint64_t)period_us) {
            missed_beats++;
        }

        if (period_us > 0) {
            struct timespec slp = { period_us / 1000000, (period_us % 1000000) * 1000L };
            nanosleep(&slp, NULL);
        }
    }

    if (ok_beats > 0) {
        qsort(samples, (size_t)ok_beats, sizeof(uint64_t), cmp_u64);
        uint64_t p50 = samples[(ok_beats * 50) / 100];
        uint64_t p95 = samples[(ok_beats * 95) / 100];
        uint64_t p99 = samples[(ok_beats * 99) / 100];
        uint64_t mx  = samples[ok_beats - 1];
        printf("SAFETY_CLIENT_SUMMARY prio=%d ok=%d missed=%d esrch=%d reconnected=%d "
               "p50_cyc=%" PRIu64 " p95_cyc=%" PRIu64 " p99_cyc=%" PRIu64 " max_cyc=%" PRIu64 " "
               "p50_us=%" PRIu64 " p95_us=%" PRIu64 " p99_us=%" PRIu64 " max_us=%" PRIu64 " cps=%" PRIu64 "\n",
               priority, ok_beats, missed_beats, esrch_events, reconnected,
               p50, p95, p99, mx,
               (uint64_t)((p50 * 1000000ULL) / cps),
               (uint64_t)((p95 * 1000000ULL) / cps),
               (uint64_t)((p99 * 1000000ULL) / cps),
               (uint64_t)((mx  * 1000000ULL) / cps),
               cps);
    }

    free(samples);
    if (fd >= 0) close(fd);
    return 0;
}

#else
int main(void) {
    fprintf(stderr, "takt_safety_client targets QNX OS 8.0.\n");
    return 1;
}
#endif
