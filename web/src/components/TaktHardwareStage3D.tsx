"use client";

import { useEffect, useRef, useState } from "react";

export function TaktHardwareStage3D() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      pausedRef.current = true;
      setPaused(true);
    }

    let disposed = false;
    let rafId = 0;
    let cleanupFn: (() => void) | null = null;

    async function initThree() {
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
        renderer.toneMappingExposure = 1.18;

        const canvas = renderer.domElement;
        canvas.style.width = "100%";
        canvas.style.height = "100%";
        canvas.style.display = "block";
        canvas.style.cursor = "grab";
        canvas.setAttribute("aria-label", "Interactive 3D Takt QNX Safety Island hardware module");
        container.appendChild(canvas);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(
          34,
          Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
          0.1,
          50
        );
        camera.position.set(0, 1.35, 6.4);
        camera.lookAt(0, 0, 0);

        // 3-point softbox studio lighting
        const ambient = new THREE.AmbientLight(0xdbeafe, 0.35);
        scene.add(ambient);

        const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
        keyLight.position.set(4.5, 6.0, 5.5);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x67e8f9, 1.8);
        rimLight.position.set(-5.0, 3.2, -3.5);
        scene.add(rimLight);

        const warmBounce = new THREE.PointLight(0x93c5fd, 1.4, 14);
        warmBounce.position.set(2.2, -1.8, 3.2);
        scene.add(warmBounce);

        // Compute module assembly
        const moduleGroup = new THREE.Group();
        moduleGroup.rotation.set(0.24, -0.32, 0.03);
        scene.add(moduleGroup);

        const titaniumMat = new THREE.MeshStandardMaterial({
          color: 0x1e2024,
          metalness: 0.88,
          roughness: 0.28,
        });
        const darkBezelMat = new THREE.MeshStandardMaterial({
          color: 0x0f1013,
          metalness: 0.72,
          roughness: 0.36,
        });
        const brushedEdgeMat = new THREE.MeshStandardMaterial({
          color: 0x6e737b,
          metalness: 0.94,
          roughness: 0.22,
        });
        const goldPinMat = new THREE.MeshStandardMaterial({
          color: 0xd4a348,
          metalness: 0.95,
          roughness: 0.2,
        });
        const glassMat = new THREE.MeshPhysicalMaterial({
          color: 0x0b1622,
          metalness: 0.1,
          roughness: 0.08,
          transparent: true,
          opacity: 0.45,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
        });
        const dieMat = new THREE.MeshStandardMaterial({
          color: 0x091928,
          emissive: 0x2997ff,
          emissiveIntensity: 0.55,
          metalness: 0.55,
          roughness: 0.24,
        });
        const traceMat = new THREE.MeshStandardMaterial({
          color: 0x67e8f9,
          emissive: 0x67e8f9,
          emissiveIntensity: 1.45,
          roughness: 0.15,
        });
        const guardRingMat = new THREE.MeshStandardMaterial({
          color: 0x00d959,
          emissive: 0x00d959,
          emissiveIntensity: 0.85,
          roughness: 0.2,
        });

        // Main titanium unibody slab
        const chassisGeo = new THREE.BoxGeometry(3.8, 0.46, 2.35);
        const chassis = new THREE.Mesh(chassisGeo, titaniumMat);
        moduleGroup.add(chassis);

        // Chamfered aluminum perimeter rail
        const railGeo = new THREE.BoxGeometry(3.84, 0.06, 2.39);
        const topRail = new THREE.Mesh(railGeo, brushedEdgeMat);
        topRail.position.y = 0.21;
        moduleGroup.add(topRail);

        // Recessed heatsink cooling channels along left and right wings
        const finGeo = new THREE.BoxGeometry(0.72, 0.08, 0.09);
        for (let i = -6; i <= 6; i++) {
          const z = i * 0.155;
          const leftFin = new THREE.Mesh(finGeo, darkBezelMat);
          leftFin.position.set(-1.38, 0.25, z);
          moduleGroup.add(leftFin);

          const rightFin = new THREE.Mesh(finGeo, darkBezelMat);
          rightFin.position.set(1.38, 0.25, z);
          moduleGroup.add(rightFin);
        }

        // Center sapphire aperture frame
        const apertureFrameGeo = new THREE.BoxGeometry(1.76, 0.1, 1.66);
        const apertureFrame = new THREE.Mesh(apertureFrameGeo, darkBezelMat);
        apertureFrame.position.y = 0.22;
        moduleGroup.add(apertureFrame);

        // Glowing INT8 Tensor Die + Static Arena core inside window
        const dieGeo = new THREE.BoxGeometry(1.42, 0.08, 1.32);
        const dieMesh = new THREE.Mesh(dieGeo, dieMat);
        dieMesh.position.y = 0.24;
        moduleGroup.add(dieMesh);

        // Die grid traces representing zero-alloc static arena banks
        const barGeoH = new THREE.BoxGeometry(1.12, 0.02, 0.025);
        const barGeoV = new THREE.BoxGeometry(0.025, 0.02, 1.02);
        for (let k = -2; k <= 2; k++) {
          const hTrace = new THREE.Mesh(barGeoH, traceMat);
          hTrace.position.set(0, 0.285, k * 0.22);
          moduleGroup.add(hTrace);

          const vTrace = new THREE.Mesh(barGeoV, traceMat);
          vTrace.position.set(k * 0.24, 0.285, 0);
          moduleGroup.add(vTrace);
        }

        // Emerald guardrail safety perimeter bar inside the die
        const guardBarGeo = new THREE.BoxGeometry(1.48, 0.03, 0.04);
        const guardFront = new THREE.Mesh(guardBarGeo, guardRingMat);
        guardFront.position.set(0, 0.28, 0.69);
        moduleGroup.add(guardFront);
        const guardBack = new THREE.Mesh(guardBarGeo, guardRingMat);
        guardBack.position.set(0, 0.28, -0.69);
        moduleGroup.add(guardBack);

        // Sapphire glass cover
        const glassGeo = new THREE.BoxGeometry(1.66, 0.025, 1.56);
        const glassCover = new THREE.Mesh(glassGeo, glassMat);
        glassCover.position.y = 0.305;
        moduleGroup.add(glassCover);

        // Backplane gold contacts along front edge
        const pinGeo = new THREE.BoxGeometry(0.06, 0.06, 0.16);
        for (let p = -10; p <= 10; p++) {
          if (Math.abs(p) < 2) continue;
          const pin = new THREE.Mesh(pinGeo, goldPinMat);
          pin.position.set(p * 0.145, -0.08, 1.22);
          moduleGroup.add(pin);
        }

        // Pointer drag interaction
        let isDragging = false;
        let lastX = 0;
        let lastY = 0;
        let velY = 0;
        let velX = 0;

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
          velY = dx * 0.008;
          velX = dy * 0.006;
          moduleGroup.rotation.y += velY;
          moduleGroup.rotation.x = Math.max(-0.55, Math.min(0.85, moduleGroup.rotation.x + velX));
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

        let clockTime = 0;
        const animate = () => {
          if (disposed) return;
          rafId = requestAnimationFrame(animate);

          if (!isDragging) {
            if (!pausedRef.current) {
              clockTime += 0.014;
              moduleGroup.rotation.y += 0.0032 + velY * 0.4;
              moduleGroup.position.y = Math.sin(clockTime) * 0.045;
              dieMat.emissiveIntensity = 0.48 + Math.sin(clockTime * 1.8) * 0.14;
            } else {
              moduleGroup.rotation.y += velY * 0.4;
            }
            velY *= 0.92;
            velX *= 0.92;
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
          scene.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.geometry.dispose();
              if (Array.isArray(obj.material)) {
                obj.material.forEach((m) => m.dispose());
              } else {
                obj.material.dispose();
              }
            }
          });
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

    initThree();

    return () => {
      disposed = true;
      if (cleanupFn) cleanupFn();
    };
  }, []);

  return (
    <div className="relative mx-auto flex h-[360px] w-full max-w-[1160px] items-center justify-center sm:h-[450px] lg:h-[520px]">
      {/* Luminous Word Sculpture (SVG behind foreground 3D hardware) */}
      <svg
        viewBox="0 0 1200 420"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full select-none"
      >
        <defs>
          <linearGradient id="taktSilverSculpture" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="28%" stopColor="#d2d2d7" stopOpacity="0.88" />
            <stop offset="68%" stopColor="#6e6e73" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#161617" stopOpacity="0.45" />
          </linearGradient>
          <filter id="taktRimGlow" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="14" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Restrained pale cyan rim glow */}
        <text
          x="50%"
          y="64%"
          textAnchor="middle"
          fill="rgba(103, 232, 249, 0.16)"
          filter="url(#taktRimGlow)"
          style={{
            fontFamily: "var(--font-display)",
            fontWeight: 700,
            fontSize: "275px",
            letterSpacing: "-0.04em",
          }}
        >
          TAKT
        </text>

        {/* Extruded dark silhouette offset */}
        <text
          x="50%"
          y="65.8%"
          textAnchor="middle"
          fill="#0f1114"
          stroke="#27272a"
          strokeWidth="2"
          style={{
            fontFamily: "var(--font-display)",
            fontWeight: 700,
            fontSize: "275px",
            letterSpacing: "-0.04em",
          }}
        >
          TAKT
        </text>

        {/* Primary sculpted silver lettering */}
        <text
          x="50%"
          y="64%"
          textAnchor="middle"
          fill="url(#taktSilverSculpture)"
          stroke="rgba(255,255,255,0.42)"
          strokeWidth="1.25"
          style={{
            fontFamily: "var(--font-display)",
            fontWeight: 700,
            fontSize: "275px",
            letterSpacing: "-0.04em",
          }}
        >
          TAKT
        </text>
      </svg>

      {/* Three.js Hardware Stage */}
      {!webglFailed ? (
        <div ref={containerRef} className="relative z-10 h-full w-full" />
      ) : (
        <div className="relative z-10 flex h-[240px] w-full max-w-[540px] flex-col items-center justify-center rounded-[28px] border border-[#333336] bg-[#161617]/90 px-6 text-center">
          <div className="font-mono text-xs uppercase tracking-widest text-[#2997ff]">
            /dev/takt0 · QNX 8.0 Safety Island
          </div>
          <div className="mt-2 font-mono text-sm text-[#f5f5f7]">
            INT8 Static Arena · Zero Heap Allocation · Safe-Set Projection
          </div>
        </div>
      )}

      {/* Drag hint & 36px circular Play/Pause control */}
      <div className="absolute bottom-3 right-3 z-20 flex items-center gap-3 sm:bottom-5 sm:right-6">
        <span className="hidden font-mono text-[11px] text-[#86868b] sm:inline">
          Drag to orbit · 3D compute stage
        </span>
        {!webglFailed && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Resume hardware rotation" : "Pause hardware rotation"}
            className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-[rgba(66,66,69,0.72)] text-white/85 transition-colors hover:bg-[rgba(73,73,76,0.73)] active:bg-[rgba(57,57,60,0.74)]"
          >
            {paused ? (
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                <path d="M3.5 2.2v9.6l8-4.8-8-4.8z" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                <rect x="3" y="2.5" width="2.7" height="9" rx="0.6" />
                <rect x="8.3" y="2.5" width="2.7" height="9" rx="0.6" />
              </svg>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
