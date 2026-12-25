// What makes a material read as the real thing: gloss that is never perfectly
// even, light that can't get in where things touch, steel with a grain, and
// shadows that soften with distance. All of it is drawn here, none is a photo.
import * as THREE from 'three';
import type { Worn } from './wear';

/** Repeatable random numbers from a name, so an item always shows the same damage. */
export function dice(name: string) {
  let a = 2166136261; for (const c of name) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

let shared: THREE.DataTexture | null = null;
/** Tiling noise. r: broad and smooth, for gloss. g: long hairlines, for brushed steel. */
function noise() {
  if (shared) return shared;
  const N = 512, roll = dice('surface'), out = new Uint8Array(N * N * 4), ease = (t: number) => t * t * (3 - 2 * t), byte = (v: number) => Math.max(0, Math.min(255, v * 255));
  const field = (nx: number, ny: number) => { const grid = Float32Array.from({ length: nx * ny }, roll); return (x: number, y: number) => { const fx = (x / N) * nx, fy = (y / N) * ny, x0 = fx | 0, y0 = fy | 0, x1 = (x0 + 1) % nx, y1 = (y0 + 1) % ny, kx = ease(fx - x0), ky = ease(fy - y0), a = grid[y0 * nx + x0], b = grid[y1 * nx + x0]; return (a + (grid[y0 * nx + x1] - a) * kx) * (1 - ky) + (b + (grid[y1 * nx + x1] - b) * kx) * ky; }; };
  const c1 = field(4, 4), c2 = field(9, 9), c3 = field(20, 20), h1 = field(5, 512), h2 = field(11, 256), h3 = field(3, 90);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; out[i] = byte(c1(x, y) * 0.55 + c2(x, y) * 0.3 + c3(x, y) * 0.15); out[i + 1] = byte(h1(x, y) * 0.5 + h2(x, y) * 0.3 + h3(x, y) * 0.2); out[i + 3] = 255; }
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true;
  return (shared = t);
}

const place = (s: { vertexShader: string }) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;'); };

/** Settles a material into the room, with its marks of use. `size` is the surface in units of 100 mm, `under` what shows where the print is gone. */
export function real<M extends THREE.MeshStandardMaterial>(m: M, size: [number, number], seed: number, worn?: Worn, under = '#efebe2'): M {
  const uniforms = { uNoise: { value: noise() }, uSize: { value: new THREE.Vector2(...size) }, uSeed: { value: new THREE.Vector2(seed, (seed * 7.31) % 1) }, uWorn: { value: worn?.mask ?? null }, uUnder: { value: new THREE.Color(under) } }, d = m as { defines?: Record<string, string> }; d.defines = { ...d.defines, USE_UV: '', ...(worn && { WORN: '' }) }; if (worn?.relief) { m.bumpMap = worn.relief; m.bumpScale = 0.009; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms); place(s);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform sampler2D uNoise; uniform vec2 uSize, uSeed; uniform sampler2D uWorn; uniform vec3 uUnder;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 used = vec3(0.0);
        #ifdef WORN
          used = texture2D(uWorn, vUv).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, uUnder, min(0.92, used.r)); diffuseColor.rgb += used.b * 0.05;
        #endif`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat sheen_ = texture2D(uNoise, vUv * uSize * 0.4 + uSeed).r - 0.5; roughnessFactor = clamp(roughnessFactor + sheen_ * 0.08 + used.g * 0.16 + used.b * 0.14 + used.r * 0.25, 0.04, 1.0);')
      .replace('#include <clearcoat_normal_fragment_begin>', `#include <clearcoat_normal_fragment_begin>
        #if defined(USE_CLEARCOAT) && defined(USE_BUMPMAP)
          clearcoatNormal = normal;
        #endif`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoatRoughness = clamp(material.clearcoatRoughness + sheen_ * 0.08 + used.g * 0.3 + used.b * 0.2, 0.03, 1.0); material.clearcoat *= 1.0 - min(1.0, used.r);
        #endif`)
      // light can't get in where it meets the shelf
      .replace('#include <opaque_fragment>', 'outgoingLight *= 1.0 - 0.45 * exp(-max(vAt.y, 0.0) / 0.09) * smoothstep(0.9, 0.2, vAt.z);\n#include <opaque_fragment>');
  };
  return m;
}

/** Steel brushed along its length. `run` is how far the shelf has moved. */
export function brushed(m: THREE.MeshPhysicalMaterial, run: { value: number }) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uNoise = { value: noise() }; s.uniforms.uRun = run; place(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform sampler2D uNoise; uniform float uRun;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec2 G = vec2(vAt.x + uRun, vAt.z + vAt.y * 1.7); float hair = texture2D(uNoise, G * vec2(0.09, 0.8)).g * 0.6 + texture2D(uNoise, G * vec2(0.23, 2.1) + 0.37).g * 0.4 - 0.5;
        roughnessFactor = clamp(roughnessFactor + hair * 0.16, 0.05, 1.0); diffuseColor.rgb *= 1.0 + hair * 0.12;`);
  };
  return m;
}

/** What one item throws on another: sharp where they are close, softer with distance (PCSS). It has to look for what is in the way as far out as it will blur, or the shadow stops short with a hard edge. */
export function softShadows() {
  const c = THREE.ShaderChunk, key = 'shadowmap_pars_fragment'; if (c[key].includes('penumbra')) return;
  c[key] = c[key].replace('float getShadow(', `
    float penumbra( sampler2D map, vec2 size, vec4 at ) {
      // the depth of this same surface at each sample, so a wide search never takes it for something in the way
      vec3 dx = dFdx(at.xyz), dy = dFdy(at.xyz); float area = dx.x * dy.y - dx.y * dy.x; vec2 lean = abs(area) < 1e-12 ? vec2(0.0) : vec2(dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z) / area; lean = clamp(lean / size, -0.002, 0.002);
      float turn = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), sum = 0.0, hits = 0.0;
      for (int i = 0; i < 16; i++) { float r = sqrt((float(i) + 0.5) / 16.0), a = float(i) * 2.3999632 + turn; vec2 o = vec2(cos(a), sin(a)) * r * 44.0; float z = unpackRGBAToDepth(texture2D(map, at.xy + o / size)); if (z < at.z + dot(o, lean) - 0.0004) { sum += z - dot(o, lean); hits += 1.0; } }
      if (hits < 0.5) return 1.0;
      float wide = clamp((at.z - sum / hits) * 900.0, 1.6, 44.0), lit = 0.0;
      for (int i = 0; i < 32; i++) { float r = sqrt((float(i) + 0.5) / 32.0), a = float(i) * 2.3999632 + turn; vec2 o = vec2(cos(a), sin(a)) * r * wide; lit += texture2DCompare(map, at.xy + o / size, at.z + dot(o, lean)); }
      return lit / 32.0;
    }
    float getShadow(`).replace('#if defined( SHADOWMAP_TYPE_PCF )', '#if defined( SHADOWMAP_TYPE_PCF )\nreturn mix( 1.0, penumbra( shadowMap, shadowMapSize, shadowCoord ), shadowIntensity );');
}
