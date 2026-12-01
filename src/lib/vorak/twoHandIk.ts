import * as THREE from "three";

const _targetLocal = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _bendAxis = new THREE.Vector3();
const _elbowDir = new THREE.Vector3();
const _upperDir = new THREE.Vector3();
const _xAxis = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _rotMat = new THREE.Matrix4();
const _ikQuat = new THREE.Quaternion();
const _fkQuat = new THREE.Quaternion();

/**
 * Analytic 2-bone IK for Vorak's left arm so the left hand locks directly onto
 * the lower grip of the two-handed Abyssal Warhammer during two-handed attacks.
 *
 * Rest pose conventions:
 * - upperArm points along -Y (length L1 = 0.90)
 * - forearm points along -Y (length L2 = 1.34 to palm grip)
 * - negative forearm.rotation.x bends the forearm forward (+Z in upperArm space)
 */
export function solveLeftArmTwoHandIK(
  leftShoulder: THREE.Object3D,
  leftUpperArm: THREE.Object3D,
  leftForearm: THREE.Object3D,
  targetWorldPos: THREE.Vector3,
  weight: number,
): void {
  if (weight <= 0.001) return;

  const L1 = 0.9;
  const L2 = 1.34;

  leftShoulder.updateMatrixWorld(true);
  _targetLocal.copy(targetWorldPos);
  leftShoulder.worldToLocal(_targetLocal);
  _targetLocal.sub(leftUpperArm.position);

  const rawDist = _targetLocal.length();
  if (rawDist < 0.001) return;

  const minDist = Math.abs(L1 - L2) + 0.05;
  const maxDist = L1 + L2 - 0.02;
  const d = Math.max(minDist, Math.min(maxDist, rawDist));

  _dir.copy(_targetLocal).divideScalar(rawDist);

  // Law of cosines for shoulder angle (alpha) and interior elbow angle (beta)
  const cosAlpha = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  const cosBeta = Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)));
  const alpha = Math.acos(cosAlpha);
  const bendAngle = Math.PI - Math.acos(cosBeta); // 0 = straight, >0 = bent

  // Pole vector biases the elbow slightly outward-left and back/down
  _pole.set(-0.92, -0.25, -0.28).normalize();
  // Project pole perpendicular to target direction
  _elbowDir.copy(_pole).addScaledVector(_dir, -_pole.dot(_dir));
  if (_elbowDir.lengthSq() < 1e-4) {
    _elbowDir.set(-1, 0, 0);
  } else {
    _elbowDir.normalize();
  }

  // Upper-arm direction from shoulder to elbow
  _upperDir
    .copy(_dir)
    .multiplyScalar(Math.cos(alpha))
    .addScaledVector(_elbowDir, Math.sin(alpha))
    .normalize();

  // Build upperArm orthonormal basis where:
  // -Y = upperDir (arm bone direction)
  // +Z = direction forearm bends toward (opposite of elbowDir, orthogonalized to -Y)
  // +X = Y cross Z (hinge axis so negative rotation.x bends forearm toward +Z)
  _yAxis.copy(_upperDir).negate();
  _zAxis.copy(_dir).addScaledVector(_upperDir, -_dir.dot(_upperDir));
  if (_zAxis.lengthSq() < 1e-4) {
    _zAxis.copy(_elbowDir).negate();
  } else {
    _zAxis.normalize();
  }
  _xAxis.crossVectors(_yAxis, _zAxis).normalize();
  _zAxis.crossVectors(_xAxis, _yAxis).normalize();

  // Ensure _bendAxis sanity (unused variable avoided)
  _bendAxis.copy(_xAxis);
  _rotMat.makeBasis(_bendAxis, _yAxis, _zAxis);
  _ikQuat.setFromRotationMatrix(_rotMat);

  _fkQuat.copy(leftUpperArm.quaternion);
  leftUpperArm.quaternion.copy(_fkQuat).slerp(_ikQuat, Math.max(0, Math.min(1, weight)));

  const fkForeX = leftForearm.rotation.x;
  const ikForeX = -bendAngle;
  leftForearm.rotation.x = fkForeX + (ikForeX - fkForeX) * Math.max(0, Math.min(1, weight));
}