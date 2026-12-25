// What an item does to the light on the shelf around it. Everything that
// stands there is a box, so this is worked out, not sampled from a shadow map:
// it has no grain and it always starts exactly where the item touches the steel.
//  - the room: how much of the sky the box hides, seen from each point of the
//    shelf (Inigo Quilez, "Box occlusion"). Darkest in the crease, long and faint.
//  - the lamp: how much of a lamp as wide as a softbox it covers, so the edge is
//    sharp at the foot and softens with distance (what PCSS estimates).
import * as THREE from 'three';

/** How dark each of the two can get. Shared by every item; set with the theme. */
export const depth = { uRoom: { value: 1 }, uLamp: { value: 0.3 } };

const vertexShader = 'varying vec3 vAt; varying float vAlong; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vAlong = uv.x; gl_Position = projectionMatrix * viewMatrix * at; }';
const fragmentShader = `
  varying vec3 vAt; varying float vAlong;
  uniform vec2 uMid, uTurn, uHalf, uTall; // the box: middle, cos and sin of its turn, half its thickness and width, its bottom and top
  uniform vec3 uSun; uniform float uRoom, uLamp, uFront;

  // one edge of a face, as an arc on the sky, and how much it counts for a level surface
  float arc(vec3 a, vec3 b) { vec3 n = cross(a, b); return acos(clamp(dot(a, b), -1.0, 1.0)) * n.y / max(length(n), 1e-5); }
  float face(vec3 a, vec3 b, vec3 c, vec3 d) { a = normalize(a); b = normalize(b); c = normalize(c); d = normalize(d); return abs(arc(a, b) + arc(b, c) + arc(c, d) + arc(d, a)) / 6.2831853; }
  float room(vec2 p) {
    p = abs(p); vec2 lo = -uHalf - p, hi = uHalf - p; float y0 = uTall.x, y1 = uTall.y, sum = 0.0; // the box from here, mirrored so only two sides can face us
    if (hi.x < 0.0) sum += face(vec3(hi.x, y0, lo.y), vec3(hi.x, y0, hi.y), vec3(hi.x, y1, hi.y), vec3(hi.x, y1, lo.y));
    if (hi.y < 0.0) sum += face(vec3(lo.x, y0, hi.y), vec3(hi.x, y0, hi.y), vec3(hi.x, y1, hi.y), vec3(lo.x, y1, hi.y));
    if (y0 > 0.001) sum += face(vec3(lo.x, y0, lo.y), vec3(hi.x, y0, lo.y), vec3(hi.x, y0, hi.y), vec3(lo.x, y0, hi.y));
    else if (hi.x > 0.0 && hi.y > 0.0) sum = 0.5;
    return clamp(sum, 0.0, 1.0);
  }

  const vec2 WIDE = vec2(0.19, 0.15); // half the lamp, across and up, in radians
  float part(float x) { x = clamp(x * 0.5 + 0.5, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
  float side(vec2 c, vec2 sun, float from) { float a = atan(sun.x * c.y - sun.y * c.x, dot(sun, c)) - from; return a - 6.2831853 * floor(a / 6.2831853 + 0.5); }
  float lamp(vec2 p) {
    // across: the slice of the horizon the box fills, measured from the lamp
    vec2 sun = vec2(uSun.x * uTurn.x - uSun.z * uTurn.y, uSun.x * uTurn.y + uSun.z * uTurn.x); bool under = all(lessThan(abs(p), uHalf));
    float mid = under ? 0.0 : side(-p, sun, 0.0), a = side(vec2(-uHalf.x, -uHalf.y) - p, sun, mid), b = side(vec2(uHalf.x, -uHalf.y) - p, sun, mid), c = side(vec2(-uHalf.x, uHalf.y) - p, sun, mid), d = side(uHalf - p, sun, mid);
    float from = mid + min(min(a, b), min(c, d)), to = mid + max(max(a, b), max(c, d)), across = under ? 1.0 : part(to / WIDE.x) - part(from / WIDE.x); if (across <= 0.0) return 0.0;
    // up: how high it reaches where the light would come through it
    float to_ = under ? 0.0 : clamp(0.0, from + 0.001, to - 0.001); vec2 dir = vec2(sun.x * cos(to_) - sun.y * sin(to_), sun.x * sin(to_) + sun.y * cos(to_));
    dir += vec2(equal(dir, vec2(0.0))) * 1e-5; vec2 t0 = (-uHalf - p) / dir, t1 = (uHalf - p) / dir, lo = min(t0, t1), hi = max(t0, t1); float near = max(max(lo.x, lo.y), 0.0), far = max(min(hi.x, hi.y), near);
    return across * clamp(part((atan(uTall.y, near) - uSun.y) / WIDE.y) - part((atan(uTall.x, far) - uSun.y) / WIDE.y), 0.0, 1.0);
  }

  void main() {
    vec2 d = vAt.xz - uMid, p = vec2(d.x * uTurn.x - d.y * uTurn.y, d.x * uTurn.y + d.y * uTurn.x);
    // a wall hides half the sky at its foot, so that is the most there is; polished steel shows it close by and hardly further out
    float dark = 1.0 - (1.0 - uRoom * pow(min(1.0, room(p) * 2.0), 1.7)) * (1.0 - uLamp * lamp(p));
    gl_FragColor = vec4(0.0, 0.0, 0.0, dark * smoothstep(0.0, 0.12, min(vAlong, 1.0 - vAlong)) * smoothstep(0.0, 0.07, uFront - vAt.z));
  }`;

/** The shade under one item, on a shelf from z = -deep to z = front. `round` is how far in from its ends it first touches the shelf. */
export function shade({ w, h, t, round = 0 }: { w: number; h: number; t: number; round?: number }, light: THREE.Vector3, deep: number, front: number) {
  const flat = Math.hypot(light.x, light.z), long = w + h * 1.6 + 0.6, uniforms = { ...depth, uMid: { value: new THREE.Vector2() }, uTurn: { value: new THREE.Vector2(1, 0) }, uHalf: { value: new THREE.Vector2(t / 2, w / 2 - round) }, uTall: { value: new THREE.Vector2(0, h) }, uSun: { value: new THREE.Vector3(light.x / flat, Math.atan2(light.y, flat), light.z / flat) }, uFront: { value: front } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(long * 2, deep + front).rotateX(-Math.PI / 2).translate(0, 0, (front - deep) / 2), new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false }));
  mesh.renderOrder = 1; mesh.position.y = 0.004; mesh.raycast = () => {};
  /** Follows its item: where the middle of the box is, and how far it has turned. */
  const follow = (mid: THREE.Vector3, turn: number) => { mesh.position.x = mid.x; uniforms.uMid.value.set(mid.x, mid.z); uniforms.uTurn.value.set(Math.cos(turn), Math.sin(turn)); const y = Math.max(0, mid.y - h / 2); uniforms.uTall.value.set(y, y + h); };
  return { mesh, follow };
}
