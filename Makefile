# Takt (/dev/takt0) — Top-Level Build Orchestrator
# Supports QNX OS 8.0 (x86_64 & aarch64le) + Host Parity/Test Builds.
# Parallelism strictly capped at -j4 for 16 GB RAM hosts.
#
# SPDX-License-Identifier: Apache-2.0

MAKEFLAGS += -j4

QCC            ?= qcc
QNX_ARCH_X86   ?= gcc_ntox86_64
QNX_ARCH_ARM64 ?= gcc_ntoaarch64le
USE_RUST_CORE  ?= 0

# Optional QNX 8.0 binary hardening flags (pass HARDEN=1): stack canaries + RELRO/BIND_NOW + fortify
HARDEN_CFLAGS  ?= -fstack-protector-strong -D_FORTIFY_SOURCE=2
HARDEN_LDFLAGS ?= -Wl,-z,relro,-z,now

CFLAGS_COMMON  := -O2 -std=c11 -Wall -Wextra -Iinclude -Isrc $(if $(filter 1,$(HARDEN)),$(HARDEN_CFLAGS),)
QNX_LIBS       := -lslog2 -lm $(if $(filter 1,$(HARDEN)),$(HARDEN_LDFLAGS),)

BUILD_X86      := build/qnx_x86_64
BUILD_ARM64    := build/qnx_aarch64le
BUILD_HOST     := build/host

ifeq ($(USE_RUST_CORE),1)
SAFETY_OBJ_X86   := core_rust/target/x86_64-pc-nto-qnx800/release/libtakt_core.a
SAFETY_OBJ_ARM64 := core_rust/target/aarch64-unknown-nto-qnx800/release/libtakt_core.a
else
SAFETY_OBJ_X86   := $(BUILD_X86)/takt_safety_c11.o
SAFETY_OBJ_ARM64 := $(BUILD_ARM64)/takt_safety_c11.o
endif

.PHONY: all host qnx qnx-x86 qnx-aarch64 rust-host clean

all: host

host:
	mkdir -p $(BUILD_HOST)
	gcc -O3 -std=c11 -Wall -Wextra -Werror -Iinclude -c src/safety/takt_safety_c11.c -o $(BUILD_HOST)/takt_safety_c11.o
	gcc -O3 -std=c11 -Wall -Wextra -Iinclude -c src/simd/takt_simd_scalar.c -o $(BUILD_HOST)/takt_simd_scalar.o
	gcc -O3 -c src/simd/takt_simd_x86_64.S -o $(BUILD_HOST)/takt_simd_x86_64.o
	gcc -O3 -std=c11 -Wall -Wextra -Iinclude -c src/inference_engine.c -o $(BUILD_HOST)/inference_engine.o
	gcc -O3 -std=c11 -Wall -Wextra -Iinclude -c src/simd/host_parity_bench.c -o $(BUILD_HOST)/host_parity_bench.o
	gcc -O3 -std=c11 -Wall -Wextra -Iinclude -Isrc -c src/telemetry.c -o $(BUILD_HOST)/telemetry.o
	gcc -O3 -std=c11 -Wall -Wextra -Iinclude -Isrc -c src/shm_ipc.c -o $(BUILD_HOST)/shm_ipc.o
	gcc -O3 -std=c11 -Wall -Wextra -Iinclude -Isrc -c src/devctl_handlers.c -o $(BUILD_HOST)/devctl_handlers.o
	gcc -O3 -std=c11 -Wall -Wextra -Iinclude -c src/clients/takt_watch.c -o $(BUILD_HOST)/takt_watch.o
	gcc -O3 -std=c11 -Wall -Wextra -Iinclude -Isrc -c src/simd/host_e2e_test.c -o $(BUILD_HOST)/host_e2e_test.o
	gcc -O3 $(BUILD_HOST)/takt_simd_scalar.o $(BUILD_HOST)/takt_simd_x86_64.o $(BUILD_HOST)/inference_engine.o $(BUILD_HOST)/host_parity_bench.o -o $(BUILD_HOST)/takt_parity_bin
	gcc -O3 $(BUILD_HOST)/host_e2e_test.o $(BUILD_HOST)/devctl_handlers.o $(BUILD_HOST)/shm_ipc.o $(BUILD_HOST)/telemetry.o $(BUILD_HOST)/inference_engine.o $(BUILD_HOST)/takt_simd_scalar.o $(BUILD_HOST)/takt_simd_x86_64.o $(BUILD_HOST)/takt_safety_c11.o -o $(BUILD_HOST)/takt_e2e_test
	@echo "[Makefile] Host engine, SIMD assembly, C11 safety core, and QNX-portable modules compiled cleanly."

rust-host:
	cd core_rust && cargo test --lib -- --nocapture && cargo build --release

# -------------------------------------------------------------------------
# QNX OS 8.0 x86_64 Target Build (requires: source ~/qnx800/qnxsdp-env.sh)
# -------------------------------------------------------------------------
qnx: qnx-x86

qnx-x86: $(BUILD_X86)/taktd $(BUILD_X86)/takt_cli $(BUILD_X86)/takt_safety_client $(BUILD_X86)/takt_agent_client $(BUILD_X86)/takt_watch $(BUILD_X86)/takt_parity_bin

$(BUILD_X86):
	mkdir -p $(BUILD_X86)

core_rust/target/x86_64-pc-nto-qnx800/release/libtakt_core.a:
	cd core_rust && cargo build --release --target x86_64-pc-nto-qnx800

$(BUILD_X86)/takt_safety_c11.o: src/safety/takt_safety_c11.c include/takt_abi.h | $(BUILD_X86)
	$(QCC) -V$(QNX_ARCH_X86) $(CFLAGS_COMMON) -Werror -c $< -o $@

$(BUILD_X86)/takt_simd_scalar.o: src/simd/takt_simd_scalar.c include/takt_abi.h | $(BUILD_X86)
	$(QCC) -V$(QNX_ARCH_X86) $(CFLAGS_COMMON) -c $< -o $@

$(BUILD_X86)/takt_simd_x86_64.o: src/simd/takt_simd_x86_64.S | $(BUILD_X86)
	$(QCC) -V$(QNX_ARCH_X86) -c $< -o $@

$(BUILD_X86)/inference_engine.o: src/inference_engine.c include/takt_abi.h | $(BUILD_X86)
	$(QCC) -V$(QNX_ARCH_X86) $(CFLAGS_COMMON) -c $< -o $@

$(BUILD_X86)/telemetry.o: src/telemetry.c src/takt_internal.h include/takt_abi.h | $(BUILD_X86)
	$(QCC) -V$(QNX_ARCH_X86) $(CFLAGS_COMMON) -c $< -o $@

$(BUILD_X86)/shm_ipc.o: src/shm_ipc.c src/takt_internal.h include/takt_abi.h | $(BUILD_X86)
	$(QCC) -V$(QNX_ARCH_X86) $(CFLAGS_COMMON) -c $< -o $@

$(BUILD_X86)/devctl_handlers.o: src/devctl_handlers.c src/takt_internal.h include/takt_abi.h | $(BUILD_X86)
	$(QCC) -V$(QNX_ARCH_X86) $(CFLAGS_COMMON) -c $< -o $@

$(BUILD_X86)/main.o: src/main.c src/takt_internal.h include/takt_abi.h | $(BUILD_X86)
	$(QCC) -V$(QNX_ARCH_X86) $(CFLAGS_COMMON) -c $< -o $@

$(BUILD_X86)/taktd: $(BUILD_X86)/main.o $(BUILD_X86)/devctl_handlers.o $(BUILD_X86)/shm_ipc.o $(BUILD_X86)/telemetry.o $(BUILD_X86)/inference_engine.o $(BUILD_X86)/takt_simd_scalar.o $(BUILD_X86)/takt_simd_x86_64.o $(SAFETY_OBJ_X86)
	$(QCC) -V$(QNX_ARCH_X86) -o $@ $^ $(QNX_LIBS)

$(BUILD_X86)/takt_cli: src/clients/takt_cli.c include/takt_abi.h | $(BUILD_X86)
	$(QCC) -V$(QNX_ARCH_X86) $(CFLAGS_COMMON) -o $@ $<

$(BUILD_X86)/takt_safety_client: src/clients/takt_safety_client.c include/takt_abi.h | $(BUILD_X86)
	$(QCC) -V$(QNX_ARCH_X86) $(CFLAGS_COMMON) -o $@ $<

$(BUILD_X86)/takt_agent_client: src/clients/takt_agent_client.c include/takt_abi.h | $(BUILD_X86)
	$(QCC) -V$(QNX_ARCH_X86) $(CFLAGS_COMMON) -o $@ $<

$(BUILD_X86)/takt_watch: src/clients/takt_watch.c | $(BUILD_X86)
	$(QCC) -V$(QNX_ARCH_X86) $(CFLAGS_COMMON) -o $@ $<

$(BUILD_X86)/takt_parity_bin: src/simd/host_parity_bench.c $(BUILD_X86)/inference_engine.o $(BUILD_X86)/takt_simd_scalar.o $(BUILD_X86)/takt_simd_x86_64.o | $(BUILD_X86)
	$(QCC) -V$(QNX_ARCH_X86) $(CFLAGS_COMMON) -o $@ $^

# -------------------------------------------------------------------------
# QNX OS 8.0 aarch64le Cross-Compile Verification (Raspberry Pi 5 / SDV SoC)
# Uses portable C11 scalar INT8 kernel automatically (no x86_64 assembly)
# -------------------------------------------------------------------------
qnx-aarch64: $(BUILD_ARM64)/taktd $(BUILD_ARM64)/takt_cli

$(BUILD_ARM64):
	mkdir -p $(BUILD_ARM64)

$(BUILD_ARM64)/takt_safety_c11.o: src/safety/takt_safety_c11.c include/takt_abi.h | $(BUILD_ARM64)
	$(QCC) -V$(QNX_ARCH_ARM64) $(CFLAGS_COMMON) -Werror -c $< -o $@

$(BUILD_ARM64)/takt_simd_scalar.o: src/simd/takt_simd_scalar.c include/takt_abi.h | $(BUILD_ARM64)
	$(QCC) -V$(QNX_ARCH_ARM64) $(CFLAGS_COMMON) -c $< -o $@

$(BUILD_ARM64)/inference_engine.o: src/inference_engine.c include/takt_abi.h | $(BUILD_ARM64)
	$(QCC) -V$(QNX_ARCH_ARM64) $(CFLAGS_COMMON) -c $< -o $@

$(BUILD_ARM64)/telemetry.o: src/telemetry.c src/takt_internal.h include/takt_abi.h | $(BUILD_ARM64)
	$(QCC) -V$(QNX_ARCH_ARM64) $(CFLAGS_COMMON) -c $< -o $@

$(BUILD_ARM64)/shm_ipc.o: src/shm_ipc.c src/takt_internal.h include/takt_abi.h | $(BUILD_ARM64)
	$(QCC) -V$(QNX_ARCH_ARM64) $(CFLAGS_COMMON) -c $< -o $@

$(BUILD_ARM64)/devctl_handlers.o: src/devctl_handlers.c src/takt_internal.h include/takt_abi.h | $(BUILD_ARM64)
	$(QCC) -V$(QNX_ARCH_ARM64) $(CFLAGS_COMMON) -c $< -o $@

$(BUILD_ARM64)/main.o: src/main.c src/takt_internal.h include/takt_abi.h | $(BUILD_ARM64)
	$(QCC) -V$(QNX_ARCH_ARM64) $(CFLAGS_COMMON) -c $< -o $@

$(BUILD_ARM64)/taktd: $(BUILD_ARM64)/main.o $(BUILD_ARM64)/devctl_handlers.o $(BUILD_ARM64)/shm_ipc.o $(BUILD_ARM64)/telemetry.o $(BUILD_ARM64)/inference_engine.o $(BUILD_ARM64)/takt_simd_scalar.o $(SAFETY_OBJ_ARM64)
	$(QCC) -V$(QNX_ARCH_ARM64) -o $@ $^ $(QNX_LIBS)

$(BUILD_ARM64)/takt_cli: src/clients/takt_cli.c include/takt_abi.h | $(BUILD_ARM64)
	$(QCC) -V$(QNX_ARCH_ARM64) $(CFLAGS_COMMON) -o $@ $<

clean:
	rm -rf build core_rust/target
