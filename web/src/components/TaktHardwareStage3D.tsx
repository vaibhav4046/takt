"use client";

import { useEffect, useRef, useState } from "react";

export function TaktHardwareStage3D() {
  const [viewMode, setViewMode] = useState<"photo" | "3d">("photo");
  const [webglFailed, setWebglFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (viewMode !== "3d") return;
    const container = containerRef.current;
    if (!container) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let disposed = false;
    let rafId = 0;
    let cleanupFn: (() => void) | null = null;

    function createBrushedTitaniumTexture(THREE: typeof import("three")) {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#8a8e94";
        ctx.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y++) {
          const v = 115 + Math.floor(Math.sin(y * 0.7) * 14 + (Math.random() - 0.5) * 18);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
          ctx.fillRect(0, y, 512, 1);
        }
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(2, 2);
      return tex;
    }

    function createSiliconWaferTexture(THREE: typeof import("three")) {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#111317";
        ctx.fillRect(0, 0, 512, 512);
        // Subtle wafer quadrants & metallic lithography traces (zero neon)
        ctx.strokeStyle = "rgba(180, 145, 108, 0.36)";
        ctx.lineWidth = 1.5;
        for (let i = 32; i < 512; i += 32) {
          ctx.beginPath();
          ctx.moveTo(i, 24);
          ctx.lineTo(i, 488);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(24, i);
          ctx.lineTo(488, i);
          ctx.stroke();
        }
        ctx.fillStyle = "#1a1d23";
        for (let gx = 48; gx < 464; gx += 112) {
          for (let gy = 48; gy < 464; gy += 112) {
            ctx.fillRect(gx, gy, 84, 84);
            ctx.strokeStyle = "rgba(210, 214, 220, 0.25)";
            ctx.strokeRect(gx, gy, 84, 84);
          }
        }
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.anisotropy = 4;
      return tex;
    }

    async function initThree() {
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
        canvas.setAttribute("aria-label", "Interactive 3D view of Takt compute hardware module");
        container.appendChild(canvas);

        const scene = new THREE.Scene();
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTexture;

        const camera = new THREE.PerspectiveCamera(
          32,
          Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
          0.1,
          50
        );
        camera.position.set(0.3, 2.05, 6.2);
        camera.lookAt(0, 0, 0);

        const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
        keyLight.position.set(4, 6, 5);
        scene.add(keyLight);

        const fillLight = new THREE.DirectionalLight(0xe4e4e7, 0.75);
        fillLight.position.set(-5, 3, -3);
        scene.add(fillLight);

        const brushedTex = createBrushedTitaniumTexture(THREE);
        const waferTex = createSiliconWaferTexture(THREE);

        const titaniumMat = new THREE.MeshStandardMaterial({
          color: 0x62666d,
          metalness: 0.9,
          roughness: 0.34,
          roughnessMap: brushedTex,
          bumpMap: brushedTex,
          bumpScale: 0.004,
        });

        const darkCharcoalMat = new THREE.MeshStandardMaterial({
          color: 0x16171a,
          metalness: 0.78,
          roughness: 0.42,
        });

        const dieMat = new THREE.MeshStandardMaterial({
          color: 0x22252b,
          map: waferTex,
          metalness: 0.55,
          roughness: 0.28,
        });

        const smokedGlassMat = new THREE.MeshPhysicalMaterial({
          color: 0x0e1116,
          metalness: 0.05,
          roughness: 0.08,
          transmission: 0.5,
          ior: 1.52,
          thickness: 0.08,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          transparent: true,
          opacity: 0.88,
        });

        const fastenerMat = new THREE.MeshStandardMaterial({
          color: 0x9ca3af,
          metalness: 0.95,
          roughness: 0.22,
        });

        const goldPinMat = new THREE.MeshStandardMaterial({
          color: 0xc99c4a,
          metalness: 0.96,
          roughness: 0.22,
        });

        const moduleGroup = new THREE.Group();
        moduleGroup.rotation.set(0.2, -0.42, 0.02);
        scene.add(moduleGroup);

        // Precision CNC chamfered titanium unibody
        const chassis = new THREE.Mesh(
          new RoundedBoxGeometry(3.8, 0.48, 2.75, 4, 0.08),
          titaniumMat
        );
        moduleGroup.add(chassis);

        // Recessed perimeter shadow lip
        const bezel = new THREE.Mesh(
          new RoundedBoxGeometry(1.78, 0.06, 1.72, 3, 0.03),
          darkCharcoalMat
        );
        bezel.position.y = 0.23;
        moduleGroup.add(bezel);

        // Etched silicon die core
        const siliconDie = new THREE.Mesh(
          new RoundedBoxGeometry(1.48, 0.05, 1.42, 2, 0.015),
          dieMat
        );
        siliconDie.position.y = 0.245;
        moduleGroup.add(siliconDie);

        // Smoked sapphire glass window
        const glassWindow = new THREE.Mesh(
          new RoundedBoxGeometry(1.68, 0.024, 1.62, 2, 0.01),
          smokedGlassMat
        );
        glassWindow.position.y = 0.278;
        moduleGroup.add(glassWindow);

        // Milled cooling fins left & right
        const finGeo = new RoundedBoxGeometry(0.76, 0.07, 0.095, 2, 0.015);
        for (let i = -6; i <= 6; i++) {
          const z = i * 0.175;
          const lf = new THREE.Mesh(finGeo, darkCharcoalMat);
          lf.position.set(-1.38, 0.245, z);
          moduleGroup.add(lf);

          const rf = new THREE.Mesh(finGeo, darkCharcoalMat);
          rf.position.set(1.38, 0.245, z);
          moduleGroup.add(rf);
        }

        // Four corner precision Torx fasteners
        const screwGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.03, 18);
        const corners = [
          [-1.72, 0.242, -1.2],
          [1.72, 0.242, -1.2],
          [-1.72, 0.242, 1.2],
          [1.72, 0.242, 1.2],
        ];
        corners.forEach(([cx, cy, cz]) => {
          const screw = new THREE.Mesh(screwGeo, fastenerMat);
          screw.position.set(cx, cy, cz);
          moduleGroup.add(screw);
        });

        // Gold backplane edge pins
        const pinBoard = new THREE.Mesh(
          new RoundedBoxGeometry(2.3, 0.055, 0.26, 2, 0.01),
          darkCharcoalMat
        );
        pinBoard.position.set(0, -0.1, 1.44);
        moduleGroup.add(pinBoard);

        const pinGeo = new THREE.BoxGeometry(0.036, 0.058, 0.18);
        for (let p = -14; p <= 14; p++) {
          if (Math.abs(p) < 2) continue;
          const pin = new THREE.Mesh(pinGeo, goldPinMat);
          pin.position.set(p * 0.072, -0.098, 1.49);
          moduleGroup.add(pin);
        }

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
          moduleGroup.rotation.x = Math.max(-0.4, Math.min(0.85, moduleGroup.rotation.x + velX));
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
          if (!isDragging) {
            if (!reduceMotion) {
              moduleGroup.rotation.y += 0.002 + velY * 0.45;
            } else {
              moduleGroup.rotation.y += velY * 0.45;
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
          brushedTex.dispose();
          waferTex.dispose();
          envTexture.dispose();
          pmremGenerator.dispose();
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
  }, [viewMode]);

  return (
    <div className="relative mx-auto flex h-[360px] w-full max-w-[1160px] items-center justify-center sm:h-[460px] lg:h-[540px]">
      {/* Subtle metallic sculpture lettering behind hardware */}
      <svg
        viewBox="0 0 1200 420"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full select-none"
      >
        <defs>
          <linearGradient id="taktSubtleMetal" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#e4e4e7" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#52525b" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#09090b" stopOpacity="0.06" />
          </linearGradient>
        </defs>
        <text
          x="50%"
          y="62%"
          textAnchor="middle"
          fill="url(#taktSubtleMetal)"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
          style={{
            fontFamily: "var(--font-display)",
            fontWeight: 700,
            fontSize: "272px",
            letterSpacing: "-0.04em",
          }}
        >
          TAKT
        </text>
      </svg>

      {viewMode === "photo" || webglFailed ? (
        <div className="relative z-10 flex h-full w-full items-center justify-center">
          <img
            src="/images/hero-module.jpg"
            alt="Precision dark titanium Takt hardware compute module with recessed silicon die and gold edge pins"
            className="studio-feather max-h-[92%] w-auto max-w-[92%] object-contain"
          />
        </div>
      ) : (
        <div ref={containerRef} className="relative z-10 h-full w-full" />
      )}

      {/* Subtle view switcher pill */}
      <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1 rounded-[980px] border border-[#333336] bg-black/80 p-1 backdrop-blur-md sm:bottom-5 sm:right-6">
        <button
          type="button"
          onClick={() => setViewMode("photo")}
          aria-pressed={viewMode === "photo"}
          className={`rounded-[980px] px-3 py-1 text-xs transition-colors ${
            viewMode === "photo" ? "bg-[#f5f5f7] text-black font-medium" : "text-[#86868b] hover:text-white"
          }`}
        >
          Photo
        </button>
        {!webglFailed && (
          <button
            type="button"
            onClick={() => setViewMode("3d")}
            aria-pressed={viewMode === "3d"}
            className={`rounded-[980px] px-3 py-1 text-xs transition-colors ${
              viewMode === "3d" ? "bg-[#f5f5f7] text-black font-medium" : "text-[#86868b] hover:text-white"
            }`}
          >
            3D View
          </button>
        )}
      </div>
    </div>
  );
}
