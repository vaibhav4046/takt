"use client";

import { useEffect, useRef, useState } from "react";
import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

export interface StackLayerInfo {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  apis: string;
  verifiedFact: string;
  accent: string;
}

const STACK_LAYERS: StackLayerInfo[] = [
  {
    id: "ipc-glass",
    index: 3,
    title: "Layer 3 · Client IPC Glass",
    subtitle: "Capability-scoped zero-copy tensor boundary",
    apis: "shm_create_handle() · ConnectClientInfoExt() · EACCES/EPERM",
    verifiedFact: `Cross-UID infer blocked with ${VERIFIED_HOST_EVIDENCE.qnxTargetMetrics.shmAclProof.crossInferShmErrno}`,
    accent: "#2997ff",
  },
  {
    id: "microkernel-frame",
    index: 2,
    title: "Layer 2 · QNX 8.0 Microkernel Frame",
    subtitle: "Real-time preemption & least-privilege confinement",
    apis: "resmgr_attach(/dev/takt0) · SCHED_FIFO Prio 60 · procmgr_ability()",
    verifiedFact: `P99 preemption drop 246 us -> ${VERIFIED_HOST_EVIDENCE.qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p99Us} us under HI mode`,
    accent: "#a5b4fc",
  },
  {
    id: "int8-die",
    index: 1,
    title: "Layer 1 · Static-Arena INT8 AVX2 Die",
    subtitle: "Zero-allocation integer-arithmetic-only execution",
    apis: "takt_simd_x86_64.S (AVX2/SSE4.1/Scalar) · mlockall()",
    verifiedFact: `743 ns p50 · ${VERIFIED_HOST_EVIDENCE.dotMaxDiffAvx2}-diff across ${VERIFIED_HOST_EVIDENCE.dotParityCases} vectors · 0 malloc`,
    accent: "#67e8f9",
  },
  {
    id: "safety-base",
    index: 0,
    title: "Layer 0 · #![no_std] Guardrail & Simplex HAC",
    subtitle: "Conservative action authorization & atomic fallback",
    apis: "libtakt_core.a · Safe-Set Projection · Burns-Davis AMC",
    verifiedFact: `${VERIFIED_HOST_EVIDENCE.adversarialCaught}/${VERIFIED_HOST_EVIDENCE.adversarialTotal} adversarial faults caught (${VERIFIED_HOST_EVIDENCE.adversarialProjected} projected, ${VERIFIED_HOST_EVIDENCE.adversarialSimplexHac} HAC)`,
    accent: "#00d959",
  },
];

export function TaktExplodedStack3D() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const explodedRef = useRef(true);
  const activeLayerRef = useRef(1);

  const [exploded, setExploded] = useState(true);
  const [activeLayer, setActiveLayer] = useState(1);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    explodedRef.current = exploded;
  }, [exploded]);

  useEffect(() => {
    activeLayerRef.current = activeLayer;
  }, [activeLayer]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let disposed = false;
    let rafId = 0;
    let cleanupFn: (() => void) | null = null;

    async function initStack() {
      try {
        const THREE = await import("three");
        if (disposed || !container) return;

        const renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(container.clientWidth, container.clientHeight);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;

        const canvas = renderer.domElement;
        canvas.style.width = "100%";
        canvas.style.height = "100%";
        canvas.style.display = "block";
        canvas.style.cursor = "grab";
        canvas.setAttribute("aria-label", "Interactive exploded 3D stack of Takt QNX layers");
        container.appendChild(canvas);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(
          36,
          Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
          0.1,
          50
        );
        camera.position.set(0.2, 1.9, 6.8);
        camera.lookAt(0, 0.1, 0);

        scene.add(new THREE.AmbientLight(0xe0f2fe, 0.4));

        const keyLight = new THREE.DirectionalLight(0xffffff, 2.3);
        keyLight.position.set(4, 7, 5);
        scene.add(keyLight);

        const cyanRim = new THREE.DirectionalLight(0x67e8f9, 1.6);
        cyanRim.position.set(-5, 2, -4);
        scene.add(cyanRim);

        const stackGroup = new THREE.Group();
        stackGroup.rotation.set(0.18, -0.45, 0);
        scene.add(stackGroup);

        // Layer 0 (Bottom): Guardrail & Simplex HAC Base
        const layer0Mat = new THREE.MeshStandardMaterial({
          color: 0x0c1913,
          emissive: 0x00d959,
          emissiveIntensity: 0.25,
          metalness: 0.78,
          roughness: 0.28,
        });
        const layer0 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 2.2), layer0Mat);

        // Layer 1: Static-Arena INT8 AVX2 Die
        const layer1Mat = new THREE.MeshStandardMaterial({
          color: 0x0a1c2a,
          emissive: 0x67e8f9,
          emissiveIntensity: 0.4,
          metalness: 0.65,
          roughness: 0.22,
        });
        const layer1 = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 1.8), layer1Mat);

        // Layer 2: QNX 8.0 Microkernel Titanium Frame
        const layer2Mat = new THREE.MeshStandardMaterial({
          color: 0x26282e,
          emissive: 0x6366f1,
          emissiveIntensity: 0.12,
          metalness: 0.9,
          roughness: 0.25,
        });
        const layer2 = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.2, 2.08), layer2Mat);

        // Layer 3 (Top): Client IPC Glass
        const layer3Mat = new THREE.MeshPhysicalMaterial({
          color: 0x1e3a5f,
          emissive: 0x2997ff,
          emissiveIntensity: 0.22,
          metalness: 0.12,
          roughness: 0.1,
          transparent: true,
          opacity: 0.72,
          clearcoat: 1.0,
        });
        const layer3 = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.09, 1.95), layer3Mat);

        const layers = [layer0, layer1, layer2, layer3];
        const materials = [layer0Mat, layer1Mat, layer2Mat, layer3Mat];
        layers.forEach((m) => stackGroup.add(m));

        const assembledY = [-0.26, -0.09, 0.09, 0.25];
        const explodedY = [-1.18, -0.36, 0.44, 1.18];
        const currentY = [...explodedY];

        let isDragging = false;
        let lastX = 0;
        let lastY = 0;

        const onPointerDown = (e: PointerEvent) => {
          isDragging = true;
          lastX = e.clientX;
          lastY = e.clientY;
          canvas.style.cursor = "grabbing";
          canvas.setPointerCapture(e.pointerId);
        };

        const onPointerMove = (e: PointerEvent) => {
          if (!isDragging) return;
          const dx = e.clientX - lastX;
          const dy = e.clientY - lastY;
          lastX = e.clientX;
          lastY = e.clientY;
          stackGroup.rotation.y += dx * 0.008;
          stackGroup.rotation.x = Math.max(-0.4, Math.min(0.85, stackGroup.rotation.x + dy * 0.006));
        };

        const onPointerUp = (e: PointerEvent) => {
          if (!isDragging) return;
          isDragging = false;
          canvas.style.cursor = "grab";
          try {
            canvas.releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        };

        canvas.addEventListener("pointerdown", onPointerDown);
        canvas.addEventListener("pointermove", onPointerMove);
        canvas.addEventListener("pointerup", onPointerUp);
        canvas.addEventListener("pointercancel", onPointerUp);

        const resizeObserver = new ResizeObserver(() => {
          if (!container || disposed) return;
          const w = Math.max(1, container.clientWidth);
          const h = Math.max(1, container.clientHeight);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        });
        resizeObserver.observe(container);

        const animate = () => {
          if (disposed) return;
          rafId = requestAnimationFrame(animate);

          const targetArr = explodedRef.current ? explodedY : assembledY;
          const lerpRate = reduceMotion ? 1.0 : 0.1;

          for (let i = 0; i < layers.length; i++) {
            currentY[i] += (targetArr[i] - currentY[i]) * lerpRate;
            layers[i].position.y = currentY[i];

            const isSelected = activeLayerRef.current === i;
            const targetScale = isSelected ? 1.045 : 1.0;
            layers[i].scale.x += (targetScale - layers[i].scale.x) * 0.12;
            layers[i].scale.z += (targetScale - layers[i].scale.z) * 0.12;

            const baseEmissive = i === 1 ? 0.4 : i === 0 ? 0.25 : i === 3 ? 0.22 : 0.12;
            materials[i].emissiveIntensity +=
              ((isSelected ? baseEmissive + 0.35 : baseEmissive) - materials[i].emissiveIntensity) * 0.12;
          }

          if (!isDragging && !reduceMotion) {
            stackGroup.rotation.y += 0.0022;
          }

          renderer.render(scene, camera);
        };
        animate();

        cleanupFn = () => {
          cancelAnimationFrame(rafId);
          resizeObserver.disconnect();
          canvas.removeEventListener("pointerdown", onPointerDown);
          canvas.removeEventListener("pointermove", onPointerMove);
          canvas.removeEventListener("pointerup", onPointerUp);
          canvas.removeEventListener("pointercancel", onPointerUp);
          layers.forEach((m) => m.geometry.dispose());
          materials.forEach((m) => m.dispose());
          renderer.dispose();
          if (canvas.parentElement === container) {
            container.removeChild(canvas);
          }
        };
      } catch {
        if (!disposed) {
          setWebglFailed(true);
        }
      }
    }

    initStack();

    return () => {
      disposed = true;
      if (cleanupFn) cleanupFn();
    };
  }, []);

  const currentInfo = STACK_LAYERS.find((l) => l.index === activeLayer) ?? STACK_LAYERS[2];

  return (
    <div className="mx-auto w-full max-w-[1050px] overflow-hidden rounded-[28px] border border-[#333336] bg-black">
      <div className="grid gap-0 lg:grid-cols-[1.25fr_0.95fr]">
        {/* 3D Viewport */}
        <div className="relative h-[340px] w-full border-b border-[#333336] bg-[radial-gradient(ellipse_at_center,rgba(41,151,255,0.12)_0%,rgba(0,0,0,0)_68%)] sm:h-[420px] lg:border-b-0 lg:border-r">
          {!webglFailed ? (
            <div ref={containerRef} className="h-full w-full" />
          ) : (
            <div className="flex h-full flex-col justify-center gap-3 p-6">
              {STACK_LAYERS.map((layer) => (
                <div
                  key={layer.id}
                  className="rounded-2xl border border-[#333336] bg-[#161617] px-4 py-3 text-sm text-[#f5f5f7]"
                >
                  {layer.title}
                </div>
              ))}
            </div>
          )}

          {/* Assemble / Explode pill toggle */}
          <div className="absolute left-5 top-5 z-10 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setExploded((prev) => !prev)}
              className="inline-flex h-[36px] items-center rounded-[980px] border border-[#6e6e73] bg-black/75 px-4 text-xs font-medium text-[#f5f5f7] backdrop-blur-md transition-colors hover:border-[#2997ff] hover:text-white"
            >
              {exploded ? "Assemble Stack" : "Explode Layers"}
            </button>
          </div>
          <span className="pointer-events-none absolute bottom-4 left-5 font-mono text-[11px] text-[#86868b]">
            Drag to rotate · Click layer on right to isolate
          </span>
        </div>

        {/* Layer Inspector */}
        <div className="flex flex-col justify-between bg-[#161617] p-6 sm:p-8">
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-[#86868b]">
              Microkernel Isolation Stack
            </div>
            <div className="mt-4 space-y-2.5">
              {STACK_LAYERS.map((layer) => {
                const selected = layer.index === activeLayer;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setActiveLayer(layer.index)}
                    className={`w-full rounded-[18px] border px-4 py-3 text-left transition-colors ${
                      selected
                        ? "border-[#2997ff] bg-black text-white"
                        : "border-[#333336] bg-[#1d1d1f]/60 text-[#86868b] hover:border-[#6e6e73] hover:text-[#f5f5f7]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold">{layer.title}</span>
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: layer.accent }}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="mt-0.5 text-xs text-[#86868b]">{layer.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 rounded-[18px] border border-[#333336] bg-black p-4">
            <div className="font-mono text-[11px] text-[#2997ff]">{currentInfo.apis}</div>
            <div className="mt-2 text-sm font-medium text-[#f5f5f7]">
              {currentInfo.verifiedFact}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
