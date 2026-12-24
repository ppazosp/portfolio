// The PPP mark from the header as a small chrome sculpture: three rings, each
// tipped so its top arm comes forward, threaded on a needle that stands on a puck.
import * as THREE from 'three';
import { construction as C, offsets } from '../mark/final.mjs';

export const MARK = { w: 1.9, h: 1.75 };

export function chromeMark() {
  const { h, cOut, cIn, outerY, innerY, A, B } = C;
  const chrome = new THREE.MeshPhysicalMaterial({ color: '#eef0f3', metalness: 1, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.5, iridescenceIOR: 1.5, iridescenceThicknessRange: [180, 420], envMapIntensity: 1.25 });
  const add = (g: THREE.BufferGeometry, to: THREE.Object3D) => { const m = new THREE.Mesh(g, chrome); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const rings = new THREE.Group(), blade = new THREE.Shape(); blade.moveTo(0, h); blade.bezierCurveTo(cOut, outerY, cOut, -outerY, 0, -h); blade.bezierCurveTo(cIn, -innerY, cIn, innerY, 0, h);
  const ring = new THREE.ExtrudeGeometry(blade, { depth: 1.2, bevelEnabled: true, bevelThickness: 1.6, bevelSize: 1.1, bevelOffset: -1.1, bevelSegments: 5, curveSegments: 40 }).translate(0, 0, -0.6);
  for (const [x, y] of offsets) { const m = add(ring, rings); m.position.set(x, -y, 0); m.rotation.x = 0.5; }
  // the needle, fat in the middle and fine at both ends
  const a = new THREE.Vector3(A[0], -A[1], 0), b = new THREE.Vector3(B[0], -B[1], 0), long = a.distanceTo(b), side = Array.from({ length: 33 }, (_, i) => new THREE.Vector2(Math.max(0.02, 1.5 * Math.sin((i / 32) * Math.PI) ** 0.8), (i / 32 - 0.5) * long));
  const needle = add(new THREE.LatheGeometry(side, 24), rings); needle.position.copy(a).add(b).multiplyScalar(0.5); needle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize());
  const box = new THREE.Box3().setFromObject(rings), k = (MARK.h - 0.1) / (box.max.y - box.min.y); rings.scale.setScalar(k);
  const foot = a.y < b.y ? a : b; rings.position.set(-foot.x * k, 0.06 - box.min.y * k, 0);
  const group = new THREE.Group(), body = new THREE.Group(); body.add(rings); add(new THREE.CylinderGeometry(0.3, 0.32, 0.09, 64).translate(0, 0.045, 0), body);
  const all = new THREE.Box3().setFromObject(body); body.position.x = -(all.min.x + all.max.x) / 2; group.add(body);
  return { group, w: all.max.x - all.min.x };
}
