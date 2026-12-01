import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createAnimationRuntime, stepVorakAnimation } from "@/lib/vorak/animateVorak";
import { buildVorakRig } from "@/lib/vorak/buildVorakRig";
import { createVorakMaterials } from "@/lib/vorak/materials";
import type { CameraViewMode, VorakAnimationId } from "@/lib/vorak/types";
import { createVorakVfx } from "@/lib/vorak/vfx";

interface VorakViewportProps {
  animation: VorakAnimationId;
  triggerId: number;
  phase: 1 | 2;
  cameraMode: CameraViewMode;
  onOneShotComplete: () => void;
}

export default function VorakViewport({
  animation,
  triggerId,
  phase,
  cameraMode,
  onOneShotComplete,
}: VorakViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ animation, triggerId, phase, cameraMode, onOneShotComplete });
  stateRef.current = { animation, triggerId, phase, cameraMode, onOneShotComplete };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0b0d);
    scene.fog = new THREE.FogExp2(0x0d0b0d, 0.028);

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      80,
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.32;
    container.appendChild(renderer.domElement);

    // Procedural dark-forge environment for crisp metallic edge highlights (zero blue light)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x161315);
    const envTop = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({ color: 0x7c7470, side: THREE.DoubleSide }),
    );
    envTop.position.set(0, 8, 2);
    envTop.rotation.x = Math.PI / 2;
    envScene.add(envTop);
    const envRim = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 10),
      new THREE.MeshBasicMaterial({ color: 0x8c1822, side: THREE.DoubleSide }),
    );
    envRim.position.set(-8, 4, -7);
    envRim.lookAt(0, 2, 0);
    envScene.add(envRim);
    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // Dark ancient fortress lighting (no blue light)
    scene.add(new THREE.HemisphereLight(0x7a7372, 0x261214, 1.35));

    const keyLight = new THREE.DirectionalLight(0xf5ece4, 2.8);
    keyLight.position.set(5.5, 9.0, 7.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -3;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd9202e, 2.1);
    rimLight.position.set(-5.5, 6.5, -6.0);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xb2aaa4, 1.15);
    fillLight.position.set(-6.0, 4.0, 5.5);
    scene.add(fillLight);

    // Obsidian floor slab & subtle crimson seal ring
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x111014,
      roughness: 0.78,
      metalness: 0.28,
    });
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 0.4, 32), floorMat);
    floor.position.y = -0.2;
    floor.receiveShadow = true;
    scene.add(floor);

    const sealMat = new THREE.MeshBasicMaterial({
      color: 0x6b1018,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    });
    const sealRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.74, 48), sealMat);
    sealRing.rotation.x = -Math.PI / 2;
    sealRing.position.y = 0.015;
    scene.add(sealRing);

    const mats = createVorakMaterials();
    const rig = buildVorakRig(mats);
    const vfx = createVorakVfx();
    scene.add(rig.root);
    scene.add(vfx.group);

    const runtime = createAnimationRuntime(stateRef.current.animation);
    let lastTriggerId = stateRef.current.triggerId;
    let lastAnimation = stateRef.current.animation;

    // Camera orbit controls
    let yaw = 0.36;
    let pitch = 0.14;
    let distance = container.clientWidth < 640 ? 13.8 : 11.2;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (stateRef.current.cameraMode !== "orbit") return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      yaw -= dx * 0.008;
      pitch = Math.max(-0.18, Math.min(0.85, pitch + dy * 0.006));
    };
    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      distance = Math.max(5.5, Math.min(16, distance + e.deltaY * 0.006));
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const targetPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3(0, 2.35, 0);
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * distance,
      2.35 + Math.sin(pitch) * distance,
      Math.cos(yaw) * Math.cos(pitch) * distance,
    );
    camera.lookAt(lookTarget);
    let lastTime = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const latest = stateRef.current;
      if (latest.triggerId !== lastTriggerId || latest.animation !== lastAnimation) {
        if (lastAnimation === "death" && latest.animation !== "death") {
          rig.attachWeaponToHand();
        }
        lastTriggerId = latest.triggerId;
        lastAnimation = latest.animation;
        runtime.current = latest.animation;
        runtime.elapsed = 0;
        runtime.phase = latest.phase;
        runtime.firedEvents.clear();
        runtime.stepIndex = -1;
      }

      stepVorakAnimation(rig, mats, vfx, runtime, dt, () => {
        stateRef.current.onOneShotComplete();
      });

      // Camera positioning: 2.5D side-view or 360° orbit
      const isSide = latest.cameraMode === "side25d";
      const desiredYaw = isSide ? Math.PI * 0.44 : yaw;
      const desiredPitch = isSide ? 0.09 : pitch;
      const desiredDist = isSide ? (container.clientWidth < 640 ? 14.4 : 11.8) : distance;

      targetPos.set(
        Math.sin(desiredYaw) * Math.cos(desiredPitch) * desiredDist,
        2.35 + Math.sin(desiredPitch) * desiredDist,
        Math.cos(desiredYaw) * Math.cos(desiredPitch) * desiredDist,
      );
      camera.position.lerp(targetPos, 1 - Math.exp(-dt * 8));
      camera.lookAt(lookTarget);

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      mats.dispose();
      vfx.dispose();
      floorMat.dispose();
      sealMat.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="h-full w-full touch-none select-none cursor-grab active:cursor-grabbing"
      aria-label="Interactive 3D view of VORAK – The Abyssal King"
    />
  );
}