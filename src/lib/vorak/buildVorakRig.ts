import * as THREE from "three";
import { addBox, buildHead, buildWarhammer } from "./buildWeaponAndHead";
import type { VorakMaterials } from "./materials";

export interface FloatingFragment {
  mesh: THREE.Group;
  basePos: THREE.Vector3;
  phaseOffset: number;
  speed: number;
}

export interface VorakRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftUpperArm: THREE.Group;
  leftForearm: THREE.Group;
  leftHand: THREE.Group;
  rightUpperArm: THREE.Group;
  rightForearm: THREE.Group;
  rightHand: THREE.Group;
  weaponMount: THREE.Group;
  centerWeaponPivot: THREE.Group;
  warhammer: THREE.Group;
  rightGripAnchor: THREE.Object3D;
  leftGripAnchor: THREE.Object3D;
  pommelAnchor: THREE.Object3D;
  strikeFaceAnchor: THREE.Object3D;
  leftThigh: THREE.Group;
  leftShin: THREE.Group;
  leftFoot: THREE.Group;
  rightThigh: THREE.Group;
  rightShin: THREE.Group;
  rightFoot: THREE.Group;
  floatingFragments: FloatingFragment[];
  coreLight: THREE.PointLight;
  hammerLight: THREE.PointLight;
  weaponDetached: boolean;
  weaponInCenter: boolean;
  weaponDropVelocity: THREE.Vector3;
  attachWeaponToHand: () => void;
  attachWeaponToCenter: () => void;
  detachWeaponToRoot: () => void;
}

function buildArm(
  side: -1 | 1,
  mats: VorakMaterials,
): {
  shoulder: THREE.Group;
  upperArm: THREE.Group;
  forearm: THREE.Group;
  hand: THREE.Group;
} {
  const isRight = side === 1;
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 1.24, 1.5, 0);

  // Oversized asymmetrical shoulder guard (right is larger & more aggressive)
  const sScale = isRight ? 1.18 : 0.96;
  addBox(shoulder, 0.88 * sScale, 0.56 * sScale, 1.06 * sScale, mats.obsidian, side * 0.16, 0.2, 0);
  addBox(
    shoulder,
    0.96 * sScale,
    0.26 * sScale,
    1.14 * sScale,
    mats.gunmetal,
    side * 0.24,
    0.42 * sScale,
    0,
    0,
    0,
    -side * 0.16,
  );
  // Sharp rectangular upper armor layers
  addBox(
    shoulder,
    0.62 * sScale,
    0.34 * sScale,
    0.86 * sScale,
    mats.metallicGrey,
    side * 0.34,
    0.64 * sScale,
    0,
    0,
    0,
    -side * 0.28,
  );
  if (isRight) {
    // Extra aggressive outer blade-crest on dominant right shoulder
    addBox(shoulder, 0.26, 0.62, 0.72, mats.agedSilver, 0.64, 0.82, 0, 0, 0, -0.34);
    addBox(shoulder, 0.22, 0.42, 0.54, mats.obsidian, 0.56, 0.44, 0.38, 0.25, 0, -0.2);
  }
  // Crimson energy channel on shoulder guard
  addBox(shoulder, 0.78 * sScale, 0.06, 1.16 * sScale, mats.crimsonVein, side * 0.22, 0.28 * sScale, 0);

  // Upper Arm
  const upperArm = new THREE.Group();
  upperArm.position.set(side * 0.14, -0.1, 0);
  shoulder.add(upperArm);
  addBox(upperArm, 0.54, 0.88, 0.56, mats.charcoal, 0, -0.44, 0);
  addBox(upperArm, 0.6, 0.52, 0.62, mats.obsidian, side * 0.04, -0.42, 0);
  // Red joint accent at elbow
  addBox(upperArm, 0.58, 0.08, 0.58, mats.crimsonVein, 0, -0.86, 0);

  // Forearm & heavy layered gauntlet
  const forearm = new THREE.Group();
  forearm.position.set(0, -0.9, 0);
  upperArm.add(forearm);
  addBox(forearm, 0.62, 0.96, 0.64, mats.obsidian, 0, -0.48, 0);
  addBox(forearm, 0.68, 0.62, 0.7, mats.gunmetal, side * 0.04, -0.52, 0.02);
  addBox(forearm, 0.16, 0.72, 0.42, mats.metallicGrey, side * 0.36, -0.46, 0);
  addBox(forearm, 0.66, 0.06, 0.68, mats.crimsonVein, 0, -0.88, 0);

  // Hand with massive articulated fingers & dark metallic claws
  const hand = new THREE.Group();
  hand.position.set(0, -1.0, 0);
  forearm.add(hand);
  addBox(hand, 0.52, 0.36, 0.5, mats.gunmetal, 0, -0.16, 0);
  // Four articulated blocky clawed fingers
  for (let i = 0; i < 4; i++) {
    const zOff = -0.18 + i * 0.12;
    addBox(hand, 0.12, 0.24, 0.1, mats.obsidian, side * 0.14, -0.42, zOff, 0, 0, side * 0.25);
    addBox(hand, 0.08, 0.16, 0.07, mats.agedSilver, side * 0.06, -0.56, zOff, 0, 0, side * 0.55);
  }
  // Thumb with claw
  addBox(hand, 0.14, 0.22, 0.12, mats.obsidian, -side * 0.22, -0.34, 0.16, 0, 0, -side * 0.4);
  addBox(hand, 0.09, 0.14, 0.08, mats.agedSilver, -side * 0.16, -0.48, 0.2, 0, 0, -side * 0.15);

  return { shoulder, upperArm, forearm, hand };
}

function buildLeg(
  side: -1 | 1,
  mats: VorakMaterials,
): {
  thigh: THREE.Group;
  shin: THREE.Group;
  foot: THREE.Group;
} {
  const thigh = new THREE.Group();
  thigh.position.set(side * 0.58, -0.1, 0);
  addBox(thigh, 0.72, 1.0, 0.78, mats.obsidian, 0, -0.5, 0);
  addBox(thigh, 0.78, 0.58, 0.84, mats.gunmetal, side * 0.04, -0.38, 0);
  addBox(thigh, 0.06, 0.56, 0.86, mats.crimsonVein, side * 0.38, -0.46, 0);

  // Shin with thick angular knee guard
  const shin = new THREE.Group();
  shin.position.set(0, -0.98, 0);
  thigh.add(shin);
  addBox(shin, 0.68, 0.96, 0.72, mats.charcoal, 0, -0.48, 0);
  addBox(shin, 0.76, 0.68, 0.78, mats.obsidian, 0, -0.52, 0.03);
  // Angular knee guard
  addBox(shin, 0.56, 0.38, 0.28, mats.metallicGrey, 0, -0.06, 0.44, -0.15, 0, 0);
  addBox(shin, 0.38, 0.06, 0.1, mats.crimsonVein, 0, -0.06, 0.58);

  // Heavy blocky armored boot & wide foot
  const foot = new THREE.Group();
  foot.position.set(0, -0.96, 0.06);
  shin.add(foot);
  addBox(foot, 0.86, 0.38, 1.18, mats.obsidian, 0, -0.19, 0.14);
  addBox(foot, 0.92, 0.18, 1.24, mats.gunmetal, 0, -0.29, 0.14);
  addBox(foot, 0.62, 0.24, 0.36, mats.mutedIron, 0, -0.14, 0.62);
  addBox(foot, 0.88, 0.05, 0.3, mats.crimsonVein, 0, -0.2, 0.44);

  return { thigh, shin, foot };
}

export function buildVorakRig(mats: VorakMaterials): VorakRig {
  const root = new THREE.Group();

  // Pelvis sits at y = 2.42 so wide boots rest solidly on y = 0
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 2.42, 0);
  root.add(pelvis);
  addBox(pelvis, 1.72, 0.48, 1.06, mats.charcoal, 0, 0.12, 0);
  addBox(pelvis, 1.84, 0.22, 1.14, mats.gunmetal, 0, 0.26, 0);
  // Front obsidian tasset / belt plate
  addBox(pelvis, 0.68, 0.56, 0.18, mats.obsidian, 0, -0.08, 0.56);
  addBox(pelvis, 0.32, 0.18, 0.22, mats.agedSilver, 0, 0.24, 0.56);
  addBox(pelvis, 0.12, 0.34, 0.2, mats.crimsonVein, 0, -0.1, 0.58);

  // Torso (signature chest armor + armored backplate)
  const torso = new THREE.Group();
  torso.position.set(0, 0.36, 0);
  pelvis.add(torso);

  // Core torso mass
  addBox(torso, 1.86, 1.72, 1.12, mats.charcoal, 0, 0.86, 0);
  // Thick layered obsidian chest plates
  addBox(torso, 2.08, 1.24, 1.24, mats.obsidian, 0, 1.04, 0.04);
  // Large angular shoulder-to-chest armor plates
  addBox(torso, 0.96, 0.64, 0.38, mats.gunmetal, -0.62, 1.38, 0.56, 0.1, 0.14, 0.22);
  addBox(torso, 0.96, 0.64, 0.38, mats.gunmetal, 0.62, 1.38, 0.56, 0.1, -0.14, -0.22);
  // Lower abdominal segmented armor plates
  addBox(torso, 1.46, 0.34, 0.22, mats.obsidian, 0, 0.36, 0.56);
  addBox(torso, 1.26, 0.22, 0.24, mats.gunmetal, 0, 0.12, 0.54);

  // Signature Crimson Energy Core & metallic frame in center of chest
  addBox(torso, 0.66, 0.66, 0.18, mats.metallicGrey, 0, 1.04, 0.64);
  addBox(torso, 0.52, 0.52, 0.22, mats.obsidian, 0, 1.04, 0.66);
  addBox(torso, 0.38, 0.38, 0.25, mats.crimsonCore, 0, 1.04, 0.68);
  // Energy lines extending from core through armor segments
  addBox(torso, 1.64, 0.06, 0.08, mats.crimsonVein, 0, 1.04, 0.68);
  addBox(torso, 0.07, 0.66, 0.08, mats.crimsonVein, 0, 0.62, 0.66);
  addBox(torso, 0.66, 0.06, 0.08, mats.crimsonVein, -0.58, 1.34, 0.72, 0, 0.14, 0.26);
  addBox(torso, 0.66, 0.06, 0.08, mats.crimsonVein, 0.58, 1.34, 0.72, 0, -0.14, -0.26);

  const coreLight = new THREE.PointLight(0xff1e2c, 3.2, 7.5, 1.8);
  coreLight.position.set(0, 1.04, 0.95);
  torso.add(coreLight);

  // Back Design: large dark armored backplate + angular protruding armor structures
  addBox(torso, 1.66, 1.46, 0.34, mats.obsidian, 0, 1.02, -0.66);
  addBox(torso, 1.18, 0.86, 0.24, mats.gunmetal, 0, 1.16, -0.82);
  for (const side of [-1, 1] as const) {
    addBox(torso, 0.3, 0.78, 0.34, mats.metallicGrey, side * 0.56, 1.44, -0.88, -0.35, 0, -side * 0.22);
    addBox(torso, 0.22, 0.54, 0.26, mats.obsidian, side * 0.36, 0.72, -0.86, -0.25, 0, -side * 0.14);
  }
  addBox(torso, 0.12, 1.18, 0.1, mats.crimsonVein, 0, 1.06, -0.92);

  // Floating broken obsidian fragments near upper back with subtle red energy nodes
  const fragmentOffsets: [number, number, number, number, number, number][] = [
    [-1.08, 1.86, -1.06, 0.22, 0.44, 0.18],
    [1.12, 1.92, -1.02, 0.24, 0.48, 0.2],
    [-0.68, 2.24, -1.18, 0.18, 0.34, 0.16],
    [0.72, 2.18, -1.16, 0.2, 0.36, 0.16],
    [-1.28, 1.28, -0.94, 0.16, 0.3, 0.16],
    [1.26, 1.34, -0.92, 0.18, 0.32, 0.16],
  ];
  const floatingFragments: FloatingFragment[] = fragmentOffsets.map(
    ([x, y, z, w, h, d], idx) => {
      const fragGroup = new THREE.Group();
      fragGroup.position.set(x, y, z);
      addBox(fragGroup, w, h, d, mats.obsidian, 0, 0, 0, 0.2 * (idx % 2 ? 1 : -1), 0.3, 0.18);
      addBox(fragGroup, w * 0.42, h * 0.55, d * 0.42, mats.crimsonVein, 0, -h * 0.28, 0);
      torso.add(fragGroup);
      return {
        mesh: fragGroup,
        basePos: new THREE.Vector3(x, y, z),
        phaseOffset: idx * 1.05,
        speed: 1.2 + (idx % 3) * 0.25,
      };
    },
  );

  // Head
  const head = buildHead(mats);
  head.position.set(0, 1.76, 0.04);
  torso.add(head);

  // Arms & Shoulders
  const leftArm = buildArm(-1, mats);
  const rightArm = buildArm(1, mats);
  torso.add(leftArm.shoulder);
  torso.add(rightArm.shoulder);

  // Weapon mounted to right hand
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.34, 0.06);
  weaponMount.rotation.set(Math.PI * 0.48, 0, 0);
  rightArm.hand.add(weaponMount);

  // Central body-axis weapon pivot for symmetrical two-handed attacks (X = 0 flow)
  const centerWeaponPivot = new THREE.Group();
  centerWeaponPivot.position.set(0, 1.28, 1.28);
  torso.add(centerWeaponPivot);

  const warhammer = buildWarhammer(mats);
  weaponMount.add(warhammer);
  const rightGripAnchor = warhammer.getObjectByName("rightGripAnchor") ?? warhammer;
  const leftGripAnchor = warhammer.getObjectByName("leftGripAnchor") ?? warhammer;
  const pommelAnchor = warhammer.getObjectByName("pommelAnchor") ?? warhammer;
  const strikeFaceAnchor = warhammer.getObjectByName("strikeFaceAnchor") ?? warhammer;

  const hammerLight = new THREE.PointLight(0xff1a28, 1.6, 5.0, 2.0);
  hammerLight.position.set(0, 2.55, 0.72);
  warhammer.add(hammerLight);

  // Legs
  const leftLeg = buildLeg(-1, mats);
  const rightLeg = buildLeg(1, mats);
  pelvis.add(leftLeg.thigh);
  pelvis.add(rightLeg.thigh);

  const rig: VorakRig = {
    root,
    pelvis,
    torso,
    head,
    leftShoulder: leftArm.shoulder,
    rightShoulder: rightArm.shoulder,
    leftUpperArm: leftArm.upperArm,
    leftForearm: leftArm.forearm,
    leftHand: leftArm.hand,
    rightUpperArm: rightArm.upperArm,
    rightForearm: rightArm.forearm,
    rightHand: rightArm.hand,
    weaponMount,
    centerWeaponPivot,
    warhammer,
    rightGripAnchor,
    leftGripAnchor,
    pommelAnchor,
    strikeFaceAnchor,
    leftThigh: leftLeg.thigh,
    leftShin: leftLeg.shin,
    leftFoot: leftLeg.foot,
    rightThigh: rightLeg.thigh,
    rightShin: rightLeg.shin,
    rightFoot: rightLeg.foot,
    floatingFragments,
    coreLight,
    hammerLight,
    weaponDetached: false,
    weaponInCenter: false,
    weaponDropVelocity: new THREE.Vector3(),
    attachWeaponToHand() {
      rig.weaponDetached = false;
      rig.weaponInCenter = false;
      weaponMount.add(warhammer);
      warhammer.position.set(0, 0, 0);
      warhammer.rotation.set(0, 0, 0);
    },
    attachWeaponToCenter() {
      if (rig.weaponDetached) return;
      if (!rig.weaponInCenter) {
        rig.weaponInCenter = true;
        centerWeaponPivot.add(warhammer);
        warhammer.position.set(0, 0, 0);
        warhammer.rotation.set(0, 0, 0);
      }
    },
    detachWeaponToRoot() {
      if (rig.weaponDetached) return;
      rig.weaponDetached = true;
      rig.weaponInCenter = false;
      root.attach(warhammer);
      rig.weaponDropVelocity.set(1.1, 0.8, 0.9);
    },
  };

  return rig;
}