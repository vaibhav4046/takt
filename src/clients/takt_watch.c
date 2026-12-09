/*
 * Takt QNX 8.0 Supervisor Watchdog Daemon (takt_watch)
 *
 * Fallback respawn supervisor per docs/SPEC.md Section 4 when QNX High Availability
 * Manager (ham) is absent from the QSTI QEMU IFS. Spawns taktd, monitors abnormal
 * termination via waitpid(), logs the fault, and respawns /dev/takt0 cleanly.
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#define _POSIX_C_SOURCE 200809L

#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

static volatile sig_atomic_t g_quit = 0;
static volatile pid_t g_child = -1;

static void on_term(int sig) {
    (void)sig;
    g_quit = 1;
    if (g_child > 0) {
        kill(g_child, SIGTERM);
    }
}

int main(int argc, char **argv) {
    if (argc < 2) {
        fprintf(stderr, "Usage: takt_watch <path-to-taktd> [taktd args...]\n");
        return 2;
    }

    signal(SIGTERM, on_term);
    signal(SIGINT, on_term);

    int respawns = 0;
    while (!g_quit) {
        pid_t pid = fork();
        if (pid == 0) {
            execv(argv[1], &argv[1]);
            perror("execv(taktd)");
            _exit(127);
        }
        if (pid < 0) {
            perror("fork");
            return 1;
        }
        g_child = pid;
        fprintf(stderr, "[takt_watch] spawned %s pid=%d (respawns=%d)\n", argv[1], (int)pid, respawns);
        fflush(stderr);

        int status = 0;
        while (waitpid(pid, &status, 0) < 0) {
            if (errno == EINTR && !g_quit) continue;
            break;
        }
        g_child = -1;
        if (g_quit) break;

        if (WIFSIGNALED(status)) {
            fprintf(stderr, "[takt_watch] taktd pid=%d died by signal=%d -> respawning in 50ms\n",
                    (int)pid, WTERMSIG(status));
        } else {
            fprintf(stderr, "[takt_watch] taktd pid=%d exited code=%d -> respawning in 50ms\n",
                    (int)pid, WEXITSTATUS(status));
        }
        fflush(stderr);
        respawns++;
        struct timespec slp = { 0, 50000000L };
        nanosleep(&slp, NULL);
    }

    return 0;
}
