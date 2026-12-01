import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { solveLeftArmTwoHandIK } from "@/lib/vorak/twoHandIk";
import {
  completeVorakAnimation,
  INITIAL_VORAK_STATE,
  resetVorak,
  transitionVorakAnimation,
  VORAK_ANIMATIONS,
} from "@/lib/vorak/types";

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
});