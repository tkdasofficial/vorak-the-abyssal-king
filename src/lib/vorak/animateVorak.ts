import * as THREE from "three";
import type { VorakRig } from "./buildVorakRig";
import type { VorakMaterials } from "./materials";
import { solveArmToGripIK } from "./twoHandIk";
import { getAnimationMeta, type VorakAnimationId } from "./types";
import type { VorakVfx } from "./vfx";

interface Pose {
  pelvisY: number;
  pelvisZ: number;
  pelvisRx: number;
  pelvisRy: number;
  pelvisRz: number;
  torsoRx: number;
  torsoRy: number;
  torsoRz: number;
  headRx: number;
  headRy: number;
  lArmRx: number;
  lArmRz: number;
  lForeRx: number;
  rArmRx: number;
  rArmRz: number;
  rForeRx: number;
  rHandRx: number;
  weaponMountRy: number;
  weaponMountRz: number;
  useCenterWeapon: boolean;
  centerX: number;
  centerY: number;
  centerZ: number;
  centerRx: number;
  centerRy: number;
  centerRz: number;
  centerSpinY: number;
  lThighRx: number;
  lShinRx: number;
  rThighRx: number;
  rShinRx: number;
  coreIntensity: number;
  eyeIntensity: number;
  veinIntensity: number;
  fragSpread: number;
}

const BASE_POSE: Pose = {
  pelvisY: 2.42,
  pelvisZ: 0,
  pelvisRx: 0,
  pelvisRy: 0,
  pelvisRz: 0,
  torsoRx: 0.04,
  torsoRy: 0,
  torsoRz: 0,
  headRx: 0.04,
  headRy: 0,
  lArmRx: -0.18,
  lArmRz: 0.14,
  lForeRx: -0.32,
  rArmRx: 0.06,
  rArmRz: 0.12,
  rForeRx: -0.24,
  rHandRx: 0.18,
  weaponMountRy: 0,
  weaponMountRz: 0,
  useCenterWeapon: false,
  centerX: 0,
  centerY: 1.28,
  centerZ: 1.28,
  centerRx: 0.25,
  centerRy: 0,
  centerRz: 0,
  centerSpinY: 0,
  lThighRx: -0.06,
  lShinRx: 0.12,
  rThighRx: 0.06,
  rShinRx: 0.08,
  coreIntensity: 2.1,
  eyeIntensity: 2.9,
  veinIntensity: 1.35,
  fragSpread: 0,
};

export interface AnimationRuntime {
  current: VorakAnimationId;
  elapsed: number;
  totalTime: number;
  phase: 1 | 2;
  firedEvents: Set<string>;
  stepIndex: number;
  twoHandBlend: number;
}

export function createAnimationRuntime(initial: VorakAnimationId): AnimationRuntime {
  return {
    current: initial,
    elapsed: 0,
    totalTime: 0,
    phase: 1,
    firedEvents: new Set(),
    stepIndex: -1,
    twoHandBlend: 0,
  };
}

const _leftGripPos = new THREE.Vector3();
const _rightGripPos = new THREE.Vector3();
const _strikeWorldPos = new THREE.Vector3();

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function fireOnce(rt: AnimationRuntime, key: string, fn: () => void) {
  if (!rt.firedEvents.has(key)) {
    rt.firedEvents.add(key);
    fn();
  }
}

export function stepVorakAnimation(
  rig: VorakRig,
  mats: VorakMaterials,
  vfx: VorakVfx,
  rt: AnimationRuntime,
  dt: number,
  onOneShotComplete: () => void,
): void {
  const meta = getAnimationMeta(rt.current);
  rt.elapsed += dt;
  rt.totalTime += dt;

  const t = rt.elapsed;
  const p = Math.min(1, t / meta.duration);
  const phaseBoost = rt.phase === 2 ? 1.45 : 1.0;
  const pose: Pose = { ...BASE_POSE };
  pose.coreIntensity *= phaseBoost;
  pose.veinIntensity *= phaseBoost;

  switch (rt.current) {
    case "idle": {
      const breath = Math.sin(t * 2.0);
      pose.pelvisY = 2.42 + breath * 0.04;
      pose.torsoRx = 0.05 + breath * 0.03;
      pose.headRx = 0.03 - breath * 0.02;
      pose.headRy = Math.sin(t * 0.7) * 0.14;
      pose.lArmRx = -0.18 + breath * 0.04;
      pose.rArmRx = 0.06 - breath * 0.03;
      pose.rArmRz = 0.12;
      pose.rForeRx = -0.24;
      pose.rHandRx = 0.18;
      const flicker = Math.sin(t * 17) > 0.96 ? 0.55 : 0;
      pose.coreIntensity = (1.7 + (breath * 0.5 + 0.5) * 1.1 + flicker) * phaseBoost;
      pose.fragSpread = rt.phase === 2 ? 0.25 : 0;
      break;
    }

    case "awakening": {
      // Dormant kneeling with hammer grounded -> raise head -> eyes & core ignite -> lift warhammer into stance
      const headLift = smooth((p - 0.12) / 0.35);
      const coreIgnite = smooth((p - 0.35) / 0.32);
      const hammerLift = smooth((p - 0.55) / 0.42);
      pose.pelvisY = lerpNum(2.14, 2.42, hammerLift);
      pose.torsoRx = lerpNum(0.38, 0.04, hammerLift);
      pose.headRx = lerpNum(0.58, 0.02, headLift);
      pose.lArmRx = lerpNum(0.14, -0.18, hammerLift);
      pose.rArmRx = lerpNum(0.34, 0.06, hammerLift);
      pose.rArmRz = lerpNum(-0.15, 0.12, hammerLift);
      pose.rForeRx = lerpNum(-0.08, -0.24, hammerLift);
      pose.rHandRx = lerpNum(0.45, 0.18, hammerLift);
      pose.lThighRx = lerpNum(-0.28, -0.06, hammerLift);
      pose.lShinRx = lerpNum(0.52, 0.12, hammerLift);
      pose.eyeIntensity = smooth((p - 0.24) / 0.22) * 3.4;
      pose.coreIntensity = coreIgnite * 3.6;
      pose.veinIntensity = coreIgnite * 1.6;
      if (p > 0.46) {
        fireOnce(rt, "awaken_pulse", () => vfx.spawnShockwave(0, 0, 3.2, 0.7));
      }
      break;
    }

    case "walk": {
      const cyc = (t / meta.duration) * Math.PI * 2;
      const s = Math.sin(cyc);
      const c = Math.cos(cyc);
      pose.pelvisY = 2.42 - Math.abs(s) * 0.1;
      pose.pelvisRz = s * 0.06;
      pose.torsoRy = -s * 0.1;
      pose.torsoRx = 0.1;
      pose.lThighRx = s * 0.46;
      pose.lShinRx = Math.max(0.06, -c * 0.48);
      pose.rThighRx = -s * 0.46;
      pose.rShinRx = Math.max(0.06, c * 0.48);
      pose.lArmRx = -s * 0.32 - 0.12;
      pose.rArmRx = s * 0.22 + 0.06;
      pose.rArmRz = 0.12;
      const stepIdx = Math.floor((t / meta.duration) * 2);
      if (stepIdx !== rt.stepIndex) {
        rt.stepIndex = stepIdx;
        const footX = stepIdx % 2 === 0 ? -0.58 : 0.58;
        vfx.spawnImpactBurst(footX, 0.08, 0.15, 6, 0x8a141c, 1.4);
      }
      break;
    }

    case "charge": {
      const recover = smooth((p - 0.78) / 0.22);
      const run = 1 - recover;
      const cyc = t * 8.5;
      const s = Math.sin(cyc);
      pose.torsoRx = lerpNum(0.42, 0.05, recover);
      pose.pelvisY = 2.28 + Math.abs(s) * 0.12 * run + recover * 0.14;
      pose.pelvisZ = Math.sin(p * Math.PI) * 0.55;
      pose.lThighRx = s * 0.72 * run;
      pose.rThighRx = -s * 0.72 * run;
      pose.lShinRx = Math.max(0.12, -Math.cos(cyc) * 0.65) * run;
      pose.rShinRx = Math.max(0.12, Math.cos(cyc) * 0.65) * run;
      pose.lArmRx = (-0.5 - s * 0.45) * run - 0.18 * recover;
      pose.rArmRx = (-0.55 + s * 0.25) * run + 0.06 * recover;
      pose.rArmRz = 0.12;
      pose.coreIntensity = (3.4 * run + 2.0 * recover) * phaseBoost;
      if (p > 0.22 && p < 0.75) {
        const stepIdx = Math.floor(t * 4.2);
        if (stepIdx !== rt.stepIndex) {
          rt.stepIndex = stepIdx;
          vfx.spawnImpactBurst(stepIdx % 2 === 0 ? -0.6 : 0.6, 0.08, pose.pelvisZ, 8, 0xd91a28, 2.0);
        }
      }
      break;
    }

    case "basicAttack": {
      // Central-axis two-handed overhead Hammer Strike (back arches & bends deeply so weapon/hands never clip body):
      pose.useCenterWeapon = p < 0.92;
      pose.centerX = 0;
      if (p < 0.34) {
        const k = smooth(p / 0.34);
        pose.pelvisY = lerpNum(2.42, 2.52, k);
        pose.torsoRx = lerpNum(0.04, -0.44, k);
        pose.centerY = lerpNum(1.28, 2.18, k);
        pose.centerZ = lerpNum(1.28, 1.18, k);
        pose.centerRx = lerpNum(0.25, -0.22, k);
        pose.coreIntensity = lerpNum(2.1, 3.8, k) * phaseBoost;
      } else if (p < 0.48) {
        const k = smooth((p - 0.34) / 0.14);
        pose.pelvisY = lerpNum(2.48, 1.94, k);
        pose.pelvisZ = lerpNum(0, 0.18, k);
        pose.torsoRx = lerpNum(-0.44, 0.88, k);
        pose.centerY = lerpNum(2.18, 0.92, k);
        pose.centerZ = lerpNum(1.18, 1.68, k);
        pose.centerRx = lerpNum(-0.22, 0.92, k);
        pose.lThighRx = lerpNum(-0.06, -0.58, k);
        pose.lShinRx = lerpNum(0.12, 1.02, k);
        pose.rThighRx = lerpNum(0.06, -0.4, k);
        pose.rShinRx = lerpNum(0.08, 0.82, k);
        pose.coreIntensity = 4.2 * phaseBoost;
      } else if (p < 0.7) {
        // Planted dead-center ground-impact hold with deep back bend
        pose.pelvisY = 1.94;
        pose.pelvisZ = 0.18;
        pose.torsoRx = 0.88;
        pose.centerY = 0.92;
        pose.centerZ = 1.68;
        pose.centerRx = 0.92;
        pose.lThighRx = -0.58;
        pose.lShinRx = 1.02;
        pose.rThighRx = -0.4;
        pose.rShinRx = 0.82;
        pose.coreIntensity = 4.4 * phaseBoost;
        if (p > 0.49) {
          fireOnce(rt, "basic_hit", () => {
            rig.root.updateMatrixWorld(true);
            rig.strikeFaceAnchor.getWorldPosition(_strikeWorldPos);
            vfx.spawnShockwave(0, _strikeWorldPos.z, 3.2, 0.55);
            vfx.spawnImpactBurst(0, 0.08, _strikeWorldPos.z, 16, 0xe61c2c, 2.9);
          });
        }
      } else {
        const k = smooth((p - 0.7) / 0.3);
        pose.pelvisY = lerpNum(1.94, 2.42, k);
        pose.pelvisZ = lerpNum(0.18, 0, k);
        pose.torsoRx = lerpNum(0.88, 0.04, k);
        pose.centerY = lerpNum(0.92, 1.28, k);
        pose.centerZ = lerpNum(1.68, 1.28, k);
        pose.centerRx = lerpNum(0.92, 0.25, k);
        pose.lThighRx = lerpNum(-0.58, -0.06, k);
        pose.lShinRx = lerpNum(1.02, 0.12, k);
        pose.rThighRx = lerpNum(-0.4, 0.06, k);
        pose.rShinRx = lerpNum(0.82, 0.08, k);
      }
      break;
    }

    case "groundSlam": {
      // Central-axis Heavy Ground Slam (dramatic back arch & deep forward bend, zero body clipping):
      pose.useCenterWeapon = p < 0.94;
      pose.centerX = 0;
      if (p < 0.32) {
        const k = smooth(p / 0.32);
        pose.pelvisY = lerpNum(2.42, 2.56, k);
        pose.torsoRx = lerpNum(0.04, -0.54, k);
        pose.centerY = lerpNum(1.28, 2.28, k);
        pose.centerZ = lerpNum(1.28, 1.16, k);
        pose.centerRx = lerpNum(0.25, -0.28, k);
        pose.coreIntensity = lerpNum(2.2, 4.6, k) * phaseBoost;
      } else if (p < 0.46) {
        pose.pelvisY = 2.56 + Math.sin(t * 32) * 0.025;
        pose.torsoRx = -0.54;
        pose.centerY = 2.28;
        pose.centerZ = 1.16;
        pose.centerRx = -0.28 + Math.sin(t * 28) * 0.03;
        pose.coreIntensity = 5.0 * phaseBoost;
      } else if (p < 0.58) {
        const k = smooth((p - 0.46) / 0.12);
        pose.pelvisY = lerpNum(2.56, 1.9, k);
        pose.pelvisZ = lerpNum(0, 0.22, k);
        pose.torsoRx = lerpNum(-0.54, 0.9, k);
        pose.centerY = lerpNum(2.28, 0.9, k);
        pose.centerZ = lerpNum(1.16, 1.68, k);
        pose.centerRx = lerpNum(-0.28, 0.9, k);
        pose.lThighRx = -0.62 * k;
        pose.lShinRx = 1.08 * k;
        pose.rThighRx = -0.44 * k;
        pose.rShinRx = 0.88 * k;
        pose.coreIntensity = 5.5 * phaseBoost;
      } else if (p < 0.78) {
        // Grounded slam hold while shockwave erupts across the floor
        pose.pelvisY = 1.9;
        pose.pelvisZ = 0.22;
        pose.torsoRx = 0.9;
        pose.centerY = 0.9;
        pose.centerZ = 1.68;
        pose.centerRx = 0.9;
        pose.lThighRx = -0.62;
        pose.lShinRx = 1.08;
        pose.rThighRx = -0.44;
        pose.rShinRx = 0.88;
        pose.coreIntensity = 5.5 * phaseBoost;
        if (p > 0.59) {
          fireOnce(rt, "slam_impact", () => {
            rig.root.updateMatrixWorld(true);
            rig.strikeFaceAnchor.getWorldPosition(_strikeWorldPos);
            vfx.spawnShockwave(0, _strikeWorldPos.z, 6.5, 0.85);
            vfx.spawnImpactBurst(0, 0.08, _strikeWorldPos.z, 26, 0xff1e2d, 4.5);
          });
        }
      } else {
        const k = smooth((p - 0.78) / 0.22);
        pose.pelvisY = lerpNum(1.9, 2.42, k);
        pose.pelvisZ = lerpNum(0.22, 0, k);
        pose.torsoRx = lerpNum(0.9, 0.04, k);
        pose.centerY = lerpNum(0.9, 1.28, k);
        pose.centerZ = lerpNum(1.68, 1.28, k);
        pose.centerRx = lerpNum(0.9, 0.25, k);
        pose.lThighRx = lerpNum(-0.62, -0.06, k);
        pose.lShinRx = lerpNum(1.08, 0.12, k);
        pose.rThighRx = lerpNum(-0.44, 0.06, k);
        pose.rShinRx = lerpNum(0.88, 0.08, k);
      }
      break;
    }

    case "horizontalSweep": {
      // Full-body two-handed horizontal cleave with forward back bend so hammer & hands stay 100% clear of body
      pose.useCenterWeapon = p < 0.92;
      if (p < 0.34) {
        // Wind-up: bend back forward, drop weight, coil hips & torso right (+X), level warhammer out on right side
        const k = smooth(p / 0.34);
        pose.pelvisY = lerpNum(2.42, 2.18, k);
        pose.pelvisZ = lerpNum(0, -0.1, k);
        pose.pelvisRy = lerpNum(0, 0.3, k);
        pose.torsoRy = lerpNum(0, 0.64, k);
        pose.torsoRx = lerpNum(0.04, 0.6, k);
        pose.headRy = lerpNum(0, -0.38, k);
        pose.centerX = lerpNum(0, 0.18, k);
        pose.centerY = lerpNum(1.28, 1.12, k);
        pose.centerZ = lerpNum(1.28, 1.64, k);
        pose.centerRx = lerpNum(0.25, 0.9, k);
        pose.centerRz = lerpNum(0, -0.68, k);
        pose.centerSpinY = lerpNum(0, -Math.PI / 2, k);
        pose.lThighRx = lerpNum(-0.06, -0.26, k);
        pose.lShinRx = lerpNum(0.12, 0.48, k);
        pose.rThighRx = lerpNum(0.06, 0.2, k);
        pose.rShinRx = lerpNum(0.08, 0.32, k);
        pose.coreIntensity = lerpNum(2.2, 4.0, k) * phaseBoost;
      } else if (p < 0.58) {
        // Active cleave: hips, torso, and weapon pivot whip together from +X through front (+Z) to -X
        const raw = (p - 0.34) / 0.24;
        const k = smooth(raw);
        pose.pelvisY = lerpNum(2.18, 2.12, k);
        pose.pelvisZ = lerpNum(-0.1, 0.24, k);
        pose.pelvisRy = lerpNum(0.3, -0.3, k);
        pose.torsoRy = lerpNum(0.64, -0.64, k);
        pose.torsoRx = lerpNum(0.6, 0.68, k);
        pose.headRy = lerpNum(-0.38, 0.48, k);
        pose.centerX = lerpNum(0.18, -0.14, k);
        pose.centerY = lerpNum(1.12, 1.08, k);
        pose.centerZ = 1.66;
        pose.centerRx = lerpNum(0.9, 0.86, k);
        pose.centerRz = lerpNum(-0.68, 0.68, k);
        pose.centerSpinY = -Math.PI / 2;
        pose.lThighRx = lerpNum(-0.26, -0.4, k);
        pose.lShinRx = lerpNum(0.48, 0.72, k);
        pose.rThighRx = lerpNum(0.2, 0.26, k);
        pose.rShinRx = lerpNum(0.32, 0.36, k);
        pose.coreIntensity = 4.9 * phaseBoost;
        const spawnSweepSpark = (key: string, count: number) => {
          fireOnce(rt, key, () => {
            rig.root.updateMatrixWorld(true);
            rig.strikeFaceAnchor.getWorldPosition(_strikeWorldPos);
            vfx.spawnImpactBurst(
              _strikeWorldPos.x,
              _strikeWorldPos.y,
              _strikeWorldPos.z,
              count,
              0xe61c2c,
              3.0,
            );
          });
        };
        if (p > 0.41) spawnSweepSpark("sweep_arc_1", 8);
        if (p > 0.47) spawnSweepSpark("sweep_arc_2", 14);
        if (p > 0.53) spawnSweepSpark("sweep_arc_3", 10);
      } else if (p < 0.72) {
        // Heavy momentum follow-through hold on left (-X) side
        const k = smooth((p - 0.58) / 0.14);
        pose.pelvisY = 2.12;
        pose.pelvisZ = 0.24;
        pose.pelvisRy = lerpNum(-0.3, -0.34, k);
        pose.torsoRy = lerpNum(-0.64, -0.68, k);
        pose.torsoRx = 0.68;
        pose.headRy = 0.52;
        pose.centerX = -0.14;
        pose.centerY = 1.08;
        pose.centerZ = 1.66;
        pose.centerRx = 0.86;
        pose.centerRz = lerpNum(0.68, 0.74, k);
        pose.centerSpinY = -Math.PI / 2;
        pose.lThighRx = -0.4;
        pose.lShinRx = 0.72;
        pose.rThighRx = 0.26;
        pose.rShinRx = 0.36;
        pose.coreIntensity = 4.2 * phaseBoost;
      } else {
        // Smooth recovery back to idle stance
        const k = smooth((p - 0.72) / 0.28);
        pose.pelvisY = lerpNum(2.12, 2.42, k);
        pose.pelvisZ = lerpNum(0.24, 0, k);
        pose.pelvisRy = lerpNum(-0.34, 0, k);
        pose.torsoRy = lerpNum(-0.68, 0, k);
        pose.torsoRx = lerpNum(0.68, 0.04, k);
        pose.headRy = lerpNum(0.52, 0, k);
        pose.centerX = lerpNum(-0.14, 0, k);
        pose.centerY = lerpNum(1.08, 1.28, k);
        pose.centerZ = lerpNum(1.66, 1.28, k);
        pose.centerRx = lerpNum(0.86, 0.25, k);
        pose.centerRz = lerpNum(0.74, 0, k);
        pose.centerSpinY = lerpNum(-Math.PI / 2, 0, k);
        pose.lThighRx = lerpNum(-0.4, -0.06, k);
        pose.lShinRx = lerpNum(0.72, 0.12, k);
        pose.rThighRx = lerpNum(0.26, 0.06, k);
        pose.rShinRx = lerpNum(0.36, 0.08, k);
      }
      break;
    }

    case "stomp": {
      if (p < 0.42) {
        const k = smooth(p / 0.42);
        pose.pelvisY = lerpNum(2.42, 2.52, k);
        pose.pelvisRz = lerpNum(0, 0.12, k);
        pose.lThighRx = lerpNum(-0.06, -1.18, k);
        pose.lShinRx = lerpNum(0.12, 1.05, k);
        pose.torsoRx = -0.14 * k;
      } else if (p < 0.58) {
        const k = smooth((p - 0.42) / 0.16);
        pose.pelvisY = lerpNum(2.52, 2.24, k);
        pose.lThighRx = lerpNum(-1.18, 0.08, k);
        pose.lShinRx = lerpNum(1.05, 0.12, k);
        pose.torsoRx = lerpNum(-0.14, 0.24, k);
        pose.coreIntensity = 4.0 * phaseBoost;
        if (p > 0.54) {
          fireOnce(rt, "stomp_hit", () => {
            vfx.spawnShockwave(-0.58, 0.3, 3.8, 0.65);
            vfx.spawnImpactBurst(-0.58, 0.1, 0.3, 14, 0xe61c2c, 2.8);
          });
        }
      } else {
        const k = smooth((p - 0.58) / 0.42);
        pose.pelvisY = lerpNum(2.24, 2.42, k);
        pose.torsoRx = lerpNum(0.24, 0.04, k);
      }
      break;
    }

    case "defend": {
      const guardIn = smooth(p / 0.22);
      const guardOut = smooth((p - 0.78) / 0.22);
      const hold = guardIn * (1 - guardOut);
      pose.useCenterWeapon = hold > 0.08;
      pose.centerX = 0;
      pose.centerY = 1.06;
      pose.centerZ = 1.12;
      pose.centerRx = 0.24;
      pose.centerRz = 0.88 * hold;
      pose.pelvisY = 2.42 - 0.16 * hold;
      pose.torsoRx = 0.16 * hold;
      if (p > 0.42) {
        fireOnce(rt, "defend_spark_1", () => vfx.spawnImpactBurst(0.1, 2.9, 1.2, 9, 0xd8d0cc, 2.2));
      }
      if (p > 0.64) {
        fireOnce(rt, "defend_spark_2", () => vfx.spawnImpactBurst(-0.2, 2.7, 1.2, 7, 0xe61c2c, 1.9));
      }
      break;
    }

    case "hit": {
      const recoil = Math.sin(p * Math.PI);
      pose.pelvisZ = -0.26 * recoil;
      pose.torsoRx = -0.28 * recoil;
      pose.torsoRy = 0.26 * recoil;
      pose.headRx = -0.35 * recoil;
      pose.lArmRx = -0.18 - 0.45 * recoil;
      pose.rArmRx = -0.32 + 0.35 * recoil;
      pose.coreIntensity = (Math.sin(t * 48) > 0 ? 0.5 : 3.2) * phaseBoost;
      break;
    }

    case "stagger": {
      const bend = Math.sin(p * Math.PI);
      const wobble = Math.sin(t * 14) * 0.08 * bend;
      pose.pelvisY = 2.42 - 0.32 * bend;
      pose.pelvisRz = wobble;
      pose.torsoRx = 0.46 * bend;
      pose.headRx = 0.42 * bend;
      pose.rArmRx = lerpNum(-0.32, 0.38, bend);
      pose.lArmRx = lerpNum(-0.18, 0.34, bend);
      pose.coreIntensity = (0.4 + Math.abs(Math.sin(t * 28)) * 2.8) * phaseBoost;
      pose.veinIntensity = 0.5 + Math.abs(Math.cos(t * 24)) * 1.4;
      break;
    }

    case "phaseTransition": {
      rt.phase = 2;
      const chargeUp = smooth(p / 0.38);
      const roar = smooth((p - 0.38) / 0.25) * (1 - smooth((p - 0.78) / 0.22));
      pose.pelvisY = 2.42 - 0.16 * chargeUp + 0.2 * roar;
      pose.torsoRx = 0.26 * chargeUp - 0.52 * roar;
      pose.headRx = 0.28 * chargeUp - 0.62 * roar;
      pose.lArmRx = -0.2 - 0.9 * roar;
      pose.lArmRz = 0.14 + 0.95 * roar;
      pose.rArmRx = -0.3 - 1.1 * roar;
      pose.rArmRz = -0.14 - 0.85 * roar;
      pose.coreIntensity = 2.5 + chargeUp * 3.5 + roar * 2.5;
      pose.eyeIntensity = 3.2 + roar * 2.8;
      pose.veinIntensity = 1.6 + roar * 2.6;
      pose.fragSpread = 0.25 + roar * 0.75;
      if (p > 0.45) {
        fireOnce(rt, "phase_shockwave", () => {
          vfx.spawnShockwave(0, 0, 7.2, 1.0);
          vfx.spawnImpactBurst(0, 2.2, 0.5, 22, 0xff1a2a, 4.5);
        });
      }
      break;
    }

    case "death": {
      // Lose balance -> drop hammer -> kneel -> power down -> collapse permanently
      const kneel = smooth(p / 0.42);
      const collapse = smooth((p - 0.46) / 0.44);
      const powerDown = 1 - smooth((p - 0.3) / 0.55);
      const flicker = p > 0.25 && p < 0.75 && Math.sin(t * 36) > 0.5 ? 0.5 : 0;

      if (p > 0.24) {
        fireOnce(rt, "drop_hammer", () => rig.detachWeaponToRoot());
      }

      pose.pelvisY = lerpNum(2.42, 1.48, kneel) - collapse * 0.96;
      pose.pelvisRx = collapse * 1.42;
      pose.pelvisRz = kneel * 0.14 + collapse * 0.18;
      pose.torsoRx = kneel * 0.48 + collapse * 0.15;
      pose.headRx = kneel * 0.5 + collapse * 0.22;
      pose.lArmRx = kneel * 0.4 - collapse * 0.6;
      pose.lArmRz = 0.2 + collapse * 0.65;
      pose.rArmRx = kneel * 0.35 - collapse * 0.75;
      pose.rArmRz = -0.2 - collapse * 0.55;
      pose.lThighRx = -kneel * 0.9 + collapse * 0.45;
      pose.lShinRx = kneel * 1.6 - collapse * 1.1;
      pose.rThighRx = -kneel * 0.55 + collapse * 0.2;
      pose.rShinRx = kneel * 1.1 - collapse * 0.7;
      pose.coreIntensity = Math.max(0, powerDown * 2.2 + flicker);
      pose.eyeIntensity = Math.max(0, powerDown * 2.8 + flicker);
      pose.veinIntensity = Math.max(0, powerDown * 1.2);

      if (p > 0.85) {
        fireOnce(rt, "death_thud", () => vfx.spawnImpactBurst(0, 0.2, 0.8, 14, 0x551218, 2.2));
      }
      break;
    }
  }

  // Snappy blend during active attacks so impacts hit exact ground poses cleanly
  const isActiveStrike =
    rt.current === "basicAttack" ||
    rt.current === "groundSlam" ||
    rt.current === "horizontalSweep" ||
    rt.current === "stomp";
  const damp = 1 - Math.exp(-dt * (isActiveStrike ? 22 : 12));
  rig.pelvis.position.y = lerpNum(rig.pelvis.position.y, pose.pelvisY, damp);
  rig.pelvis.position.z = lerpNum(rig.pelvis.position.z, pose.pelvisZ, damp);
  rig.pelvis.rotation.x = lerpNum(rig.pelvis.rotation.x, pose.pelvisRx, damp);
  rig.pelvis.rotation.y = lerpNum(rig.pelvis.rotation.y, pose.pelvisRy, damp);
  rig.pelvis.rotation.z = lerpNum(rig.pelvis.rotation.z, pose.pelvisRz, damp);

  rig.torso.rotation.x = lerpNum(rig.torso.rotation.x, pose.torsoRx, damp);
  rig.torso.rotation.y = lerpNum(rig.torso.rotation.y, pose.torsoRy, damp);
  rig.torso.rotation.z = lerpNum(rig.torso.rotation.z, pose.torsoRz, damp);
  rig.head.rotation.x = lerpNum(rig.head.rotation.x, pose.headRx, damp);
  rig.head.rotation.y = lerpNum(rig.head.rotation.y, pose.headRy, damp);

  rig.leftUpperArm.rotation.x = lerpNum(rig.leftUpperArm.rotation.x, pose.lArmRx, damp);
  rig.leftUpperArm.rotation.z = lerpNum(rig.leftUpperArm.rotation.z, pose.lArmRz, damp);
  rig.leftForearm.rotation.x = lerpNum(rig.leftForearm.rotation.x, pose.lForeRx, damp);

  rig.rightUpperArm.rotation.x = lerpNum(rig.rightUpperArm.rotation.x, pose.rArmRx, damp);
  rig.rightUpperArm.rotation.z = lerpNum(rig.rightUpperArm.rotation.z, pose.rArmRz, damp);
  rig.rightForearm.rotation.x = lerpNum(rig.rightForearm.rotation.x, pose.rForeRx, damp);
  rig.rightHand.rotation.x = lerpNum(rig.rightHand.rotation.x, pose.rHandRx, damp);
  rig.weaponMount.rotation.y = lerpNum(rig.weaponMount.rotation.y, pose.weaponMountRy, damp);
  rig.weaponMount.rotation.z = lerpNum(rig.weaponMount.rotation.z, pose.weaponMountRz, damp);

  // Central body-axis two-handed weapon rig + symmetric Dual-Arm IK
  if (!rig.weaponDetached) {
    if (pose.useCenterWeapon) {
      rig.attachWeaponToCenter();
      rig.centerWeaponPivot.position.set(
        lerpNum(rig.centerWeaponPivot.position.x, pose.centerX, damp),
        lerpNum(rig.centerWeaponPivot.position.y, pose.centerY, damp),
        lerpNum(rig.centerWeaponPivot.position.z, pose.centerZ, damp),
      );
      rig.centerWeaponPivot.rotation.set(
        lerpNum(rig.centerWeaponPivot.rotation.x, pose.centerRx, damp),
        lerpNum(rig.centerWeaponPivot.rotation.y, pose.centerRy, damp),
        lerpNum(rig.centerWeaponPivot.rotation.z, pose.centerRz, damp),
      );
      rig.warhammer.rotation.y = lerpNum(rig.warhammer.rotation.y, pose.centerSpinY, damp);
    } else if (rig.weaponInCenter) {
      rig.attachWeaponToHand();
    }
  }

  rt.twoHandBlend = lerpNum(rt.twoHandBlend, pose.useCenterWeapon && !rig.weaponDetached ? 1 : 0, damp);
  if (rt.twoHandBlend > 0.01 && !rig.weaponDetached) {
    rig.root.updateMatrixWorld(true);
    rig.leftGripAnchor.getWorldPosition(_leftGripPos);
    rig.rightGripAnchor.getWorldPosition(_rightGripPos);
    solveArmToGripIK(
      -1,
      rig.leftShoulder,
      rig.leftUpperArm,
      rig.leftForearm,
      _leftGripPos,
      rt.twoHandBlend,
    );
    solveArmToGripIK(
      1,
      rig.rightShoulder,
      rig.rightUpperArm,
      rig.rightForearm,
      _rightGripPos,
      rt.twoHandBlend,
    );
  }

  rig.leftThigh.rotation.x = lerpNum(rig.leftThigh.rotation.x, pose.lThighRx, damp);
  rig.leftShin.rotation.x = lerpNum(rig.leftShin.rotation.x, pose.lShinRx, damp);
  rig.rightThigh.rotation.x = lerpNum(rig.rightThigh.rotation.x, pose.rThighRx, damp);
  rig.rightShin.rotation.x = lerpNum(rig.rightShin.rotation.x, pose.rShinRx, damp);

  // Emissive material & light response
  mats.crimsonCore.emissiveIntensity = lerpNum(mats.crimsonCore.emissiveIntensity, pose.coreIntensity, damp);
  mats.crimsonEyes.emissiveIntensity = lerpNum(mats.crimsonEyes.emissiveIntensity, pose.eyeIntensity, damp);
  mats.crimsonVein.emissiveIntensity = lerpNum(mats.crimsonVein.emissiveIntensity, pose.veinIntensity, damp);
  rig.coreLight.intensity = mats.crimsonCore.emissiveIntensity * 1.45;
  rig.hammerLight.intensity = mats.crimsonCore.emissiveIntensity * 0.72;

  // Floating obsidian fragments hover/expand (drop to rest on death)
  const fragAlive = rt.current === "death" ? Math.max(0, 1 - p * 1.4) : 1;
  for (const f of rig.floatingFragments) {
    const hoverY = Math.sin(rt.totalTime * f.speed + f.phaseOffset) * 0.14 * fragAlive;
    const spread = 1 + pose.fragSpread;
    f.mesh.position.set(
      f.basePos.x * spread,
      f.basePos.y * fragAlive + hoverY + (1 - fragAlive) * 0.35,
      f.basePos.z * spread,
    );
    f.mesh.rotation.y += dt * 0.45 * fragAlive;
  }

  // Dropped hammer gravity during death
  if (rig.weaponDetached) {
    if (rig.warhammer.position.y > 0.55) {
      rig.weaponDropVelocity.y -= 14 * dt;
      rig.warhammer.position.addScaledVector(rig.weaponDropVelocity, dt);
      rig.warhammer.rotation.x = lerpNum(rig.warhammer.rotation.x, Math.PI * 0.5, dt * 4);
      rig.warhammer.rotation.z = lerpNum(rig.warhammer.rotation.z, 0.35, dt * 4);
    } else {
      rig.warhammer.position.y = 0.55;
    }
  }

  vfx.update(dt, mats.crimsonCore.emissiveIntensity * 0.35);

  if (!meta.loop && rt.elapsed >= meta.duration && rt.current !== "death") {
    onOneShotComplete();
  }
}