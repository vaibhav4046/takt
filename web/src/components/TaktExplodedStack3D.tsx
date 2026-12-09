"use client";

import { useEffect, useRef, useState } from "react";
import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

interface StackLayerInfo {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  apis: string;
  verifiedFact: string;
}

const STACK_LAYERS: StackLayerInfo[] = [
  {
    id: "app-connection",
    index: 3,
    title: "App Connection",
    subtitle: "Private zero-copy memory per app",
    apis: "shm_create_handle() · ConnectClientInfoExt()",
    verifiedFact: `Cross-UID access denied with ${VERIFIED_HOST_EVIDENCE.qnxTargetMetrics.shmAclProof.crossInferShmErrno}`,
  },
  {
    id: "qnx-service",
    index: 2,
    title: "QNX 8.0 Service",
    subtitle: "Real-time priority and strict OS permissions",
    apis: "resmgr_attach(/dev/takt0) · SCHED_FIFO · procmgr_ability()",
    verifiedFact: `Median latency under CPU-0 contention drops 2.1x (66 us -> ${VERIFIED_HOST_EVIDENCE.qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p50Us} us end-to-end /dev/takt0 IPC)`,
  },
  {
    id: "int8-engine",
    index: 1,
    title: "INT8 Engine",
    subtitle: "Fixed-memory integer math with zero pauses",
    apis: "takt_simd_x86_64.S · mlockall()",
    verifiedFact: `Bare INT8 kernel compute: 743 ns (0.74 us) median · 0 diff across ${VERIFIED_HOST_EVIDENCE.dotParityCases.toLocaleString()} tests · 0 heap malloc`,
  },
  {
    id: "safety-guard",
    index: 0,
    title: "Safety Guard",
    subtitle: "Clamps unsafe commands and switches to safe fallback",
    apis: "takt_safety_c11.c (C11 -Werror) · core_rust/ reference",
    verifiedFact: `${VERIFIED_HOST_EVIDENCE.adversarialCaught} / ${VERIFIED_HOST_EVIDENCE.adversarialTotal} unsafe or delayed payloads caught`,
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

    function createMetalGrain(THREE: typeof import("three")) {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#888c92";
        ctx.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 256; y++) {
          const v = 120 + Math.floor((Math.random() - 0.5) * 18);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(0, y, 256, 1);
        }
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      return tex;
    }

    function createWaferSurface(THREE: typeof import("three")) {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#121418";
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = "rgba(180, 150, 115, 0.32)";
        ctx.lineWidth = 1;
        for (let i = 16; i < 256; i += 24) {
          ctx.beginPath();
          ctx.moveTo(i, 12);
          ctx.lineTo(i, 244);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(12, i);
          ctx.lineTo(244, i);
          ctx.stroke();
        }
      }
      return new THREE.CanvasTexture(canvas);
    }

    async function initStack() {
      try {
        const [THREE, { RoomEnvironment }, { RoundedBoxGeometry }] = await Promise.all([
          import("three"),
          import("three/examples/jsm/environments/RoomEnvironment.js"),
          import("three/examples/jsm/geometries/RoundedBoxGeometry.js"),
        ]);
        if (disposed || !container) return;

        const renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(container.clientWidth, container.clientHeight);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;

        const canvas = renderer.domElement;
        canvas.style.width = "100%";
        canvas.style.height = "100%";
        canvas.style.display = "block";
        canvas.style.cursor = "grab";
        canvas.setAttribute("aria-label", "Interactive exploded 3D layers of Takt hardware architecture");
        container.appendChild(canvas);

        const scene = new THREE.Scene();
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTexture;

        const camera = new THREE.PerspectiveCamera(
          34,
          Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
          0.1,
          50
        );
        camera.position.set(0.2, 1.9, 6.7);
        camera.lookAt(0, 0.05, 0);

        const keyLight = new THREE.DirectionalLight(0xffffff, 1.7);
        keyLight.position.set(4, 7, 5);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0xd4d4d8, 0.7);
        rimLight.position.set(-5, 2, -4);
        scene.add(rimLight);

        const grainTex = createMetalGrain(THREE);
        const waferTex = createWaferSurface(THREE);

        const stackGroup = new THREE.Group();
        stackGroup.rotation.set(0.18, -0.46, 0);
        scene.add(stackGroup);

        // Layer 0: Brushed surgical steel Safety Guard base
        const layer0Mat = new THREE.MeshStandardMaterial({
          color: 0x26292e,
          metalness: 0.88,
          roughness: 0.34,
          roughnessMap: grainTex,
        });
        const layer0 = new THREE.Mesh(
          new RoundedBoxGeometry(3.2, 0.19, 2.25, 3, 0.05),
          layer0Mat
        );

        // Layer 1: Matte etched silicon INT8 Engine
        const layer1Mat = new THREE.MeshStandardMaterial({
          color: 0x242830,
          map: waferTex,
          metalness: 0.55,
          roughness: 0.28,
        });
        const layer1 = new THREE.Mesh(
          new RoundedBoxGeometry(2.62, 0.14, 1.82, 3, 0.03),
          layer1Mat
        );

        // Layer 2: Machined natural titanium QNX Service housing
        const layer2Mat = new THREE.MeshStandardMaterial({
          color: 0x5c6066,
          metalness: 0.92,
          roughness: 0.3,
          roughnessMap: grainTex,
        });
        const layer2 = new THREE.Mesh(
          new RoundedBoxGeometry(3.05, 0.2, 2.1, 3, 0.05),
          layer2Mat
        );

        // Layer 3: Smoked optical sapphire App Connection top plate
        const layer3Mat = new THREE.MeshPhysicalMaterial({
          color: 0x13171d,
          metalness: 0.05,
          roughness: 0.08,
          transmission: 0.55,
          ior: 1.52,
          thickness: 0.08,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.85,
        });
        const layer3 = new THREE.Mesh(
          new RoundedBoxGeometry(2.88, 0.08, 1.96, 3, 0.025),
          layer3Mat
        );

        const layers = [layer0, layer1, layer2, layer3];
        const materials = [layer0Mat, layer1Mat, layer2Mat, layer3Mat];
        layers.forEach((m) => stackGroup.add(m));

        const assembledY = [-0.25, -0.08, 0.09, 0.24];
        const explodedY = [-1.15, -0.35, 0.42, 1.12];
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
            const targetScale = isSelected ? 1.04 : 1.0;
            layers[i].scale.x += (targetScale - layers[i].scale.x) * 0.12;
            layers[i].scale.z += (targetScale - layers[i].scale.z) * 0.12;
          }

          if (!isDragging && !reduceMotion) {
            stackGroup.rotation.y += 0.0018;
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
          grainTex.dispose();
          waferTex.dispose();
          envTexture.dispose();
          pmremGenerator.dispose();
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
        {/* Studio PBR 3D Viewport */}
        <div className="relative h-[340px] w-full border-b border-[#333336] bg-black sm:h-[420px] lg:border-b-0 lg:border-r">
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

          <div className="absolute left-5 top-5 z-10">
            <button
              type="button"
              onClick={() => setExploded((prev) => !prev)}
              className="inline-flex h-[34px] items-center rounded-[980px] border border-[#6e6e73] bg-black/80 px-4 text-xs text-[#f5f5f7] backdrop-blur-md transition-colors hover:border-white hover:text-white"
            >
              {exploded ? "Assemble" : "Explode"}
            </button>
          </div>
          <span className="pointer-events-none absolute bottom-4 left-5 text-xs text-[#86868b]">
            Drag to rotate
          </span>
        </div>

        {/* Clean Plain-English Layer Inspector */}
        <div className="flex flex-col justify-between bg-[#161617] p-6 sm:p-8">
          <div className="space-y-2.5">
            {STACK_LAYERS.map((layer) => {
              const selected = layer.index === activeLayer;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => setActiveLayer(layer.index)}
                  className={`w-full rounded-[18px] border px-4 py-3.5 text-left transition-colors ${
                    selected
                      ? "border-[#f5f5f7] bg-black text-white"
                      : "border-[#333336] bg-[#1d1d1f]/60 text-[#86868b] hover:border-[#6e6e73] hover:text-[#f5f5f7]"
                  }`}
                >
                  <div className="text-sm font-semibold">{layer.title}</div>
                  <div className="mt-0.5 text-xs text-[#86868b]">{layer.subtitle}</div>
                </button>
              );
            })}
          </div>

          <div className="mt-6 rounded-[18px] border border-[#333336] bg-black p-4">
            <div className="font-mono text-[11px] text-[#2997ff]">{currentInfo.apis}</div>
            <div className="mt-2 text-sm text-[#f5f5f7]">{currentInfo.verifiedFact}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
