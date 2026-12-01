import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createAnimationRuntime, stepVorakAnimation } from "@/lib/vorak/animateVorak";
import { buildVorakRig } from "@/lib/vorak/buildVorakRig";
import type { VorakMaterials } from "@/lib/vorak/materials";
import { solveLeftArmTwoHandIK } from "@/lib/vorak/twoHandIk";
import type { VorakVfx } from "@/lib/vorak/vfx";
import {
  completeVorakAnimation,
  INITIAL_VORAK_STATE,
  resetVorak,
  transitionVorakAnimation,
  VORAK_ANIMATIONS,
  type VorakAnimationId,
} from "@/lib/vorak/types";

function makeMockMaterials(): VorakMaterials {
  const mat = () => new THREE.MeshStandardMaterial();
  return {
    obsidian: mat(),
    charcoal: mat(),
    gunmetal: mat(),
    metallicGrey: mat(),
    mutedIron: mat(),
    agedSilver: mat(),
    faceplate: mat(),
    crimsonCore: mat(),
    crimsonEyes: mat(),
    crimsonVein: mat(),
    dispose: () => {},
  };
}

function measureHammerStrike(anim: VorakAnimationId, duration: number): {
  minY: number;
  impactX: number;
} {
  const mats = makeMockMaterials();
  const rig = buildVorakRig(mats);
  const vfx: VorakVfx = {
    group: new THREE.Group(),
    spawnShockwave: () => {},
    spawnImpactBurst: () => {},
    update: () => {},
    dispose: () => {},
  };
  const rt = createAnimationRuntime(anim);
  const pos = new THREE.Vector3();
  let minY = Infinity;
  let impactX = 0;
  const dt = 1 / 60;
  for (let t = 0; t < duration; t += dt) {
    stepVorakAnimation(rig, mats, vfx, rt, dt, () => {});
    rig.root.updateMatrixWorld(true);
    rig.strikeFaceAnchor.getWorldPosition(pos);
    if (pos.y < minY) {
      minY = pos.y;
      impactX = pos.x;
    }
  }
  return { minY, impactX };
}

describe("VORAK animation state rules", () => {
  it("provides all 13 required boss animations A through M", () => {
    expect(VORAK_ANIMATIONS).toHaveLength(13);
    expect(VORAK_ANIMATIONS.map((a) => a.code)).toEqual([
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G",
      "H",
      "I",
      "J",
      "K",
      "L",
      "M",
    ]);
  });

  it("returns one-shot combat animations to idle when finished while alive", () => {
    const slam = transitionVorakAnimation(INITIAL_VORAK_STATE, "groundSlam");
    expect(slam.animation).toBe("groundSlam");
    const after = completeVorakAnimation(slam);
    expect(after.animation).toBe("idle");
  });

  it("activates Phase 2 on phaseTransition", () => {
    const p2 = transitionVorakAnimation(INITIAL_VORAK_STATE, "phaseTransition");
    expect(p2.phase).toBe(2);
  });

  it("never returns to idle or combat animations after death", () => {
    const dead = transitionVorakAnimation(INITIAL_VORAK_STATE, "death");
    expect(dead.isDead).toBe(true);
    expect(dead.animation).toBe("death");

    expect(completeVorakAnimation(dead).animation).toBe("death");
    expect(transitionVorakAnimation(dead, "idle").animation).toBe("death");
    expect(transitionVorakAnimation(dead, "groundSlam").animation).toBe("death");

    const revived = resetVorak();
    expect(revived.isDead).toBe(false);
    expect(revived.animation).toBe("awakening");
  });

  it("locks left hand onto the warhammer lower grip during two-handed attacks", () => {
    const shoulder = new THREE.Group();
    shoulder.position.set(-1.24, 1.5, 0);
    const upperArm = new THREE.Group();
    upperArm.position.set(-0.14, -0.1, 0);
    const forearm = new THREE.Group();
    forearm.position.set(0, -0.9, 0);
    const palmGrip = new THREE.Object3D();
    palmGrip.position.set(0, -1.34, 0);

    shoulder.add(upperArm);
    upperArm.add(forearm);
    forearm.add(palmGrip);

    const target = new THREE.Vector3(-0.35, 1.85, 1.15);
    solveLeftArmTwoHandIK(shoulder, upperArm, forearm, target, 1.0);
    shoulder.updateMatrixWorld(true);

    const actual = new THREE.Vector3();
    palmGrip.getWorldPosition(actual);
    expect(actual.distanceTo(target)).toBeLessThan(0.05);
  });

  it("performs Hammer Strike and Ground Slam along the central body axis (X ≈ 0) and hits the ground", () => {
    const strike = measureHammerStrike("basicAttack", 1.25);
    const slam = measureHammerStrike("groundSlam", 1.85);
    expect(Math.abs(strike.impactX)).toBeLessThan(0.15);
    expect(Math.abs(slam.impactX)).toBeLessThan(0.15);
    expect(strike.minY).toBeLessThanOrEqual(0.15);
    expect(strike.minY).toBeGreaterThanOrEqual(-0.3);
    expect(slam.minY).toBeLessThanOrEqual(0.15);
    expect(slam.minY).toBeGreaterThanOrEqual(-0.3);
  });

  it("sweeps the warhammer in a wide level horizontal arc across both sides of the body", () => {
    const mats = makeMockMaterials();
    const rig = buildVorakRig(mats);
    const vfx: VorakVfx = {
      group: new THREE.Group(),
      spawnShockwave: () => {},
      spawnImpactBurst: () => {},
      update: () => {},
      dispose: () => {},
    };
    const rt = createAnimationRuntime("horizontalSweep");
    const headPos = new THREE.Vector3();
    let minX = Infinity;
    let maxX = -Infinity;
    let activeMinY = Infinity;
    let activeMaxY = -Infinity;
    const dt = 1 / 60;
    for (let t = 0; t < 1.45; t += dt) {
      stepVorakAnimation(rig, mats, vfx, rt, dt, () => {});
      rig.root.updateMatrixWorld(true);
      rig.strikeFaceAnchor.getWorldPosition(headPos);
      const p = t / 1.45;
      if (p >= 0.3 && p <= 0.7) {
        minX = Math.min(minX, headPos.x);
        maxX = Math.max(maxX, headPos.x);
        activeMinY = Math.min(activeMinY, headPos.y);
        activeMaxY = Math.max(activeMaxY, headPos.y);
      }
    }
    // Wide horizontal cleave from right (+X) across center to left (-X)
    expect(maxX).toBeGreaterThan(2.0);
    expect(minX).toBeLessThan(-2.0);
    // Stays level around mid-body height during the active cleave
    expect(activeMinY).toBeGreaterThan(1.8);
    expect(activeMaxY).toBeLessThan(3.8);
  });

  it("never crosses the warhammer or hands through Vorak's torso or head in any alive animation", () => {
    const mats = makeMockMaterials();
    const vfx: VorakVfx = {
      group: new THREE.Group(),
      spawnShockwave: () => {},
      spawnImpactBurst: () => {},
      update: () => {},
      dispose: () => {},
    };
    const v = new THREE.Vector3();
    const dt = 1 / 60;

    for (const meta of VORAK_ANIMATIONS) {
      if (meta.id === "death") continue;
      const rig = buildVorakRig(mats);
      const rt = createAnimationRuntime(meta.id);
      const headCenter = new THREE.Object3D();
      headCenter.position.set(0, 2.55, 0);
      rig.warhammer.add(headCenter);
      const lPalm = new THREE.Object3D();
      lPalm.position.set(0, -0.34, 0);
      rig.leftHand.add(lPalm);
      const rPalm = new THREE.Object3D();
      rPalm.position.set(0, -0.34, 0);
      rig.rightHand.add(rPalm);

      const checkpoints = [
        rig.pommelAnchor,
        rig.leftGripAnchor,
        rig.rightGripAnchor,
        headCenter,
        lPalm,
        rPalm,
      ];

      let overlaps = 0;
      for (let t = 0; t < meta.duration; t += dt) {
        stepVorakAnimation(rig, mats, vfx, rt, dt, () => {});
        rig.root.updateMatrixWorld(true);
        for (const obj of checkpoints) {
          obj.getWorldPosition(v);
          rig.torso.worldToLocal(v);
          const inTorso =
            Math.abs(v.x) < 1.06 && v.y > -0.08 && v.y < 1.76 && v.z > -0.92 && v.z < 0.74;
          const inHead =
            Math.abs(v.x) < 0.58 && v.y >= 1.76 && v.y < 2.82 && v.z > -0.52 && v.z < 0.58;
          if (inTorso || inHead) overlaps++;
        }
      }
      expect(overlaps, `${meta.id} had body/weapon overlaps`).toBe(0);
    }
  });
});