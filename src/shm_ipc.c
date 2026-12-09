/*
 * Takt (/dev/takt0) — Capability-Scoped Zero-Copy Shared Memory IPC
 *
 * Implements Klein et al. (SOSP 2009, seL4 capability principle) on QNX OS 8.0
 * using shm_open(SHM_ANON) + shm_create_handle(fd, client_pid, O_RDWR, &handle, 0).
 *
 * Each handle is cryptographically/kernel-scoped by QNX procnto strictly to the
 * requesting client PID. Unauthorized cross-client attachment fails at the
 * microkernel boundary with EACCES/ESRCH. On client crash (slay -9), io_close_ocb
 * calls takt_shm_reclaim_pid() to unmap and close the slot with zero leaks.
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#ifdef __QNXNTO__
#define _QNX_SOURCE
#else
#define _DEFAULT_SOURCE
#define _POSIX_C_SOURCE 200809L
#endif

#include "takt_internal.h"

#include <errno.h>
#include <fcntl.h>
#include <string.h>
#include <sys/mman.h>
#include <unistd.h>

int takt_shm_create_for_client(
    takt_state_t *st,
    pid_t client_pid,
    uid_t client_uid,
    takt_shm_slot_req_t *req
) {
    if (!st || !req || req->slot_id >= TAKT_MAX_SLOTS) {
        return EINVAL;
    }

    /* Check if this client already holds a slot for slot_id, else find free entry */
    int free_idx = -1;
    for (int i = 0; i < (int)TAKT_MAX_SHM_CLIENTS; ++i) {
        if (st->shm_slots[i].in_use &&
            st->shm_slots[i].owner_pid == client_pid &&
            st->shm_slots[i].slot_id == req->slot_id) {
            req->client_pid = (uint32_t)client_pid;
            req->tensor_bytes = (uint32_t)sizeof(takt_shm_tensor_page_t);
            req->shm_handle = st->shm_slots[i].handle;
            req->status = (uint32_t)TAKT_OK;
            return EOK;
        }
        if (!st->shm_slots[i].in_use && free_idx < 0) {
            free_idx = i;
        }
    }
    if (free_idx < 0) {
        req->status = (uint32_t)TAKT_ERR_SHM_FULL;
        return ENOSPC;
    }

    size_t map_len = sizeof(takt_shm_tensor_page_t);
    if (map_len < 4096u) {
        map_len = 4096u;
    }

#ifdef __QNXNTO__
    int fd = shm_open(SHM_ANON, O_RDWR | O_CREAT, 0600);
    if (fd < 0) {
        return errno;
    }
    if (ftruncate(fd, (off_t)map_len) < 0) {
        int err = errno;
        close(fd);
        return err;
    }
    void *ptr = mmap(NULL, map_len, PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0);
    if (ptr == MAP_FAILED) {
        int err = errno;
        close(fd);
        return err;
    }

    shm_handle_t handle = 0;
    if (shm_create_handle(fd, client_pid, O_RDWR, &handle, 0) < 0) {
        int err = errno;
        munmap(ptr, map_len);
        close(fd);
        return err;
    }
#else
    /* Non-QNX host compilation stub */
    int fd = -1;
    void *ptr = mmap(NULL, map_len, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (ptr == MAP_FAILED) {
        return ENOMEM;
    }
    uint64_t handle = ((uint64_t)(uint32_t)client_pid << 32) | (uint64_t)(uint32_t)free_idx;
#endif

    memset(ptr, 0, map_len);
    takt_shm_tensor_page_t *page = (takt_shm_tensor_page_t *)ptr;
    page->magic = TAKT_MODEL_MAGIC;
    page->owner_pid = (uint32_t)client_pid;
    page->owner_uid = (uint32_t)client_uid;

    takt_shm_slot_t *slot = &st->shm_slots[free_idx];
    slot->in_use = 1u;
    slot->slot_id = req->slot_id;
    slot->owner_pid = client_pid;
    slot->owner_uid = client_uid;
    slot->fd = fd;
    slot->handle = (uint64_t)handle;
    slot->mapped_bytes = map_len;
    slot->page = page;

    req->client_pid = (uint32_t)client_pid;
    req->tensor_bytes = (uint32_t)sizeof(takt_shm_tensor_page_t);
    req->shm_handle = slot->handle;
    req->status = (uint32_t)TAKT_OK;

    takt_audit_log(st, 0u, "SHM_GRANT pid=%d uid=%u slot=%u handle=0x%llx",
                   (int)client_pid, (unsigned)client_uid, req->slot_id,
                   (unsigned long long)slot->handle);
    return EOK;
}

takt_shm_slot_t *takt_shm_find_owned(
    takt_state_t *st,
    pid_t client_pid,
    uid_t client_uid,
    uint32_t slot_id
) {
    for (int i = 0; i < (int)TAKT_MAX_SHM_CLIENTS; ++i) {
        takt_shm_slot_t *s = &st->shm_slots[i];
        if (s->in_use && s->slot_id == slot_id &&
            s->owner_pid == client_pid && s->owner_uid == client_uid) {
            return s;
        }
    }
    return NULL;
}

void takt_shm_reclaim_pid(takt_state_t *st, pid_t client_pid) {
    for (int i = 0; i < (int)TAKT_MAX_SHM_CLIENTS; ++i) {
        takt_shm_slot_t *s = &st->shm_slots[i];
        if (s->in_use && s->owner_pid == client_pid) {
            if (s->page && s->mapped_bytes > 0u) {
                munmap(s->page, s->mapped_bytes);
            }
            if (s->fd >= 0) {
                close(s->fd);
            }
            takt_audit_log(st, 0u, "SHM_RECLAIM pid=%d slot=%u handle=0x%llx",
                           (int)client_pid, s->slot_id, (unsigned long long)s->handle);
            memset(s, 0, sizeof(*s));
            s->fd = -1;
        }
    }
}

void takt_shm_cleanup_all(takt_state_t *st) {
    for (int i = 0; i < (int)TAKT_MAX_SHM_CLIENTS; ++i) {
        takt_shm_slot_t *s = &st->shm_slots[i];
        if (s->in_use) {
            if (s->page && s->mapped_bytes > 0u) {
                munmap(s->page, s->mapped_bytes);
            }
            if (s->fd >= 0) {
                close(s->fd);
            }
            memset(s, 0, sizeof(*s));
            s->fd = -1;
        }
    }
}
