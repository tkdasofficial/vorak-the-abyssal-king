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

function measureMinHammerGroundY(anim: VorakAnimationId, duration: number): number {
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
  const dt = 1 / 60;
  for (let t = 0; t < duration; t += dt) {
    stepVorakAnimation(rig, mats, vfx, rt, dt, () => {});
    rig.root.updateMatrixWorld(true);
    rig.strikeFaceAnchor.getWorldPosition(pos);
    if (pos.y < minY) minY = pos.y;
  }
  return minY;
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

  it("strikes the ground with the hammer face during Hammer Strike and Ground Slam", () => {
    const strikeMinY = measureMinHammerGroundY("basicAttack", 1.25);
    const slamMinY = measureMinHammerGroundY("groundSlam", 1.85);
    expect(strikeMinY).toBeLessThanOrEqual(0.25);
    expect(strikeMinY).toBeGreaterThanOrEqual(-0.35);
    expect(slamMinY).toBeLessThanOrEqual(0.25);
    expect(slamMinY).toBeGreaterThanOrEqual(-0.35);
  });
});