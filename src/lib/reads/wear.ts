// What years of handling do to a surface, drawn in the shader so covers stay
// sharp: rubbed edges, creases, scratches, fingerprints, fading and dents.
// Also the soft shadows. One shared grain texture feeds all of it.
import * as THREE from 'three';

/** Repeatable random numbers from a name, so an item always shows the same damage. */
export function dice(name: string) {
  let a = 2166136261; for (const c of name) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

let shared: THREE.DataTexture | null = null;
/** Tiling grain. r: clouds, g: fine grain, b: scratches, a: smudges. */
function grain() {
  if (shared) return shared;
  const N = 512, roll = dice('grain'), out = new Uint8Array(N * N * 4), ease = (t: number) => t * t * (3 - 2 * t);
  const clouds = (first: number, octaves: number) => {
    const sum = new Float32Array(N * N); let amp = 0.5;
    for (let o = 0, n = first; o < octaves; o++, n *= 2, amp /= 2) {
      const grid = Float32Array.from({ length: n * n }, roll), step = n / N;
      for (let y = 0; y < N; y++) { const fy = y * step, y0 = fy | 0, ky = ease(fy - y0), r0 = y0 * n, r1 = ((y0 + 1) % n) * n;
        for (let x = 0; x < N; x++) { const fx = x * step, x0 = fx | 0, x1 = (x0 + 1) % n, kx = ease(fx - x0), a = grid[r0 + x0], b = grid[r1 + x0]; sum[y * N + x] += amp * ((a + (grid[r0 + x1] - a) * kx) * (1 - ky) + (b + (grid[r1 + x1] - b) * kx) * ky); } }
    }
    return sum;
  };
  const r = clouds(5, 6), g = clouds(64, 3), a = clouds(9, 3), c = document.createElement('canvas'); c.width = c.height = N;
  const ctx = c.getContext('2d', { willReadFrequently: true })!; ctx.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const x = roll() * N, y = roll() * N, turn = roll() * Math.PI, long = 12 + roll() ** 3 * 230, bend = (roll() - 0.5) * 30; ctx.strokeStyle = `rgb(255 255 255 / ${0.15 + roll() ** 2 * 0.85})`; ctx.lineWidth = 0.5 + roll() * 0.9;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.quadraticCurveTo(x + ox + Math.cos(turn) * long / 2 + bend, y + oy + Math.sin(turn) * long / 2, x + ox + Math.cos(turn) * long, y + oy + Math.sin(turn) * long); ctx.stroke(); }
  }
  const lines = ctx.getImageData(0, 0, N, N).data, byte = (v: number) => Math.max(0, Math.min(255, v * 255));
  for (let i = 0; i < N * N; i++) { out[i * 4] = byte((r[i] - 0.5) * 1.7 + 0.5); out[i * 4 + 1] = byte((g[i] / 0.875 - 0.5) * 1.6 + 0.5); out[i * 4 + 2] = lines[i * 4 + 3]; out[i * 4 + 3] = byte((a[i] / 0.875 - 0.5) * 2.2 + 0.5); }
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return (shared = t);
}

export interface Wear {
  /** Width and height of the surface, in units of 100 mm. */
  size: [number, number]; seed: number; amount: number;
  /** Rubbed down to the board at edges and corners. */ chip?: number;
  scratch?: number; /** Bleached by the sun. */ fade?: number;
  /** Up to four upright creases, measured from the left edge. */ crease?: number[];
  /** What shows where the print is gone. */ under?: string;
  holo?: { value: number }; shift?: { value: number };
}

/** Adds wear to a standard or physical material. */
export function worn<M extends THREE.MeshStandardMaterial>(m: M, w: Wear): M {
  const none = { value: 0 }, [a = -1, b = -1, c = -1, d = -1] = w.crease ?? [];
  const uniforms = {
    uGrain: { value: grain() }, uSize: { value: new THREE.Vector2(...w.size) }, uSeed: { value: new THREE.Vector2(w.seed, (w.seed * 7.31) % 1) }, uWear: { value: w.amount }, uChip: { value: w.chip ?? 0 }, uScratch: { value: w.scratch ?? 0.4 }, uFade: { value: w.fade ?? 0 },
    uCrease: { value: new THREE.Vector4(a, b, c, d) }, uUnder: { value: new THREE.Color(w.under ?? '#d8d1c3') }, uHolo: w.holo ?? none, uShift: w.shift ?? none,
  };
  const d_ = m as { defines?: Record<string, string> }; d_.defines = { ...d_.defines, USE_UV: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vAt; uniform sampler2D uGrain; uniform vec2 uSize, uSeed; uniform vec4 uCrease; uniform vec3 uUnder; uniform float uWear, uChip, uScratch, uFade, uHolo, uShift;
        vec3 dent(vec3 n, vec3 p, float h, float f) { vec3 sx = dFdx(p), sy = dFdy(p), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1) * f; return normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 P = vUv * uSize, edge = max(min(P, uSize - P), 0.0);
        vec4 n1 = texture2D(uGrain, P * 0.85 + uSeed), n2 = texture2D(uGrain, P * 0.31 + uSeed.yx), n3 = texture2D(uGrain, P * 2.7 - uSeed);
        float near = min(edge.x, edge.y), corner = length(max(vec2(0.2) - edge, 0.0)) / 0.2, thin = min(1.0, min(uSize.x, uSize.y) / 0.5);
        float rub = uChip * uWear * (exp(-near / 0.007) * (0.35 + 0.75 * n2.r) + exp(-near / 0.04) * 0.24 * thin + corner * corner * 0.4 * thin);
        float chip = smoothstep(0.62, 0.8, rub + (n1.r - 0.5) * 0.85 + (n3.g - 0.5) * 0.5);
        float groove = 0.0;
        for (int i = 0; i < 4; i++) if (uCrease[i] > 0.0) {
          float q = abs(P.x - uCrease[i] + (n2.r - 0.5) * 0.035 + (n1.g - 0.5) * 0.004), reach = smoothstep(0.3, 0.55, texture2D(uGrain, vec2(float(i) * 0.37 + uSeed.x, P.y * 0.22 + uSeed.y)).r);
          groove += exp(-q * q / 0.00012) * reach; chip = max(chip, smoothstep(0.0065, 0.001, q) * smoothstep(0.42, 0.62, n1.g) * reach * uWear);
        }
        float scratch = n1.b * uScratch * uWear, smudge = smoothstep(0.42, 0.8, n2.a) * uWear;
        float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum) * 0.55 + vec3(0.36, 0.34, 0.29) * 0.55, uFade * uWear * (0.45 + 0.55 * n2.r));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0, 0.975, 0.92), uWear * 0.7);
        diffuseColor.rgb *= 1.0 - uWear * (0.26 * smoothstep(0.35, 0.8, n2.r) * exp(-near / 0.22) + 0.1 * smoothstep(0.6, 0.85, n3.r));
        diffuseColor.rgb = mix(diffuseColor.rgb, uUnder * (0.8 + 0.35 * n3.g), chip);
        diffuseColor.rgb = mix(diffuseColor.rgb, uUnder, scratch * 0.3);
        if (opacity < 1.0) diffuseColor.a = min(1.0, diffuseColor.a + scratch * 0.4 + smudge * 0.05);
        float relief = (n2.r - 0.5) * 0.011 * uWear + (n3.g - 0.5) * 0.0005 - groove * 0.0045 * uWear - chip * 0.0016 - scratch * 0.0007;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(mix(roughnessFactor + smudge * 0.12 + scratch * 0.25, 0.95, chip), 0.04, 1.0);')
      .replace('#include <clearcoat_normal_fragment_begin>', `vec3 smooth_ = normal; normal = dent(normal, -vViewPosition, relief, faceDirection);
        #include <clearcoat_normal_fragment_begin>
        #ifdef USE_CLEARCOAT
          clearcoatNormal = normalize(mix(smooth_, normal, 0.8));
        #endif`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= (1.0 - chip) * (1.0 - scratch * 0.5); material.clearcoatRoughness = clamp(material.clearcoatRoughness + smudge * 0.3 + scratch * 0.3 + n3.g * 0.05 * uWear, 0.03, 1.0);
        #endif`)
      .replace('#include <opaque_fragment>', `
        // light can't get in where it meets the shelf
        outgoingLight *= 1.0 - 0.5 * exp(-max(vAt.y, 0.0) / 0.13) * smoothstep(0.9, 0.2, vAt.z);
        float hb = vUv.x * 0.62 + vUv.y * 0.5 + uShift, band = exp(-pow((fract(hb) - 0.5) * 6.5, 2.0));
        outgoingLight += (0.5 + 0.5 * cos(6.2831853 * (hb * 2.2 + vec3(0.0, 0.33, 0.67)))) * band * uHolo * (1.0 - chip) * (1.0 - smudge * 0.6);
        #include <opaque_fragment>`);
  };
  return m;
}

/** Steel that has had things slid along it. `run` is how far the shelf has moved. */
export function brushed(m: THREE.MeshPhysicalMaterial, run: { value: number }) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uGrain = { value: grain() }; s.uniforms.uRun = run;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform sampler2D uGrain; uniform float uRun;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec2 G = vec2(vAt.x + uRun, vAt.z + vAt.y); vec4 hair = texture2D(uGrain, vec2(G.x * 0.05, G.y * 2.3)), mark = texture2D(uGrain, G * vec2(0.21, 0.55)), dust = texture2D(uGrain, G * 0.17);
        float flat_ = smoothstep(-0.03, -0.002, vAt.y); roughnessFactor = clamp(roughnessFactor + flat_ * ((hair.g - 0.5) * 0.22 + smoothstep(0.5, 0.85, dust.a) * 0.06 + mark.b * 0.25), 0.05, 1.0); diffuseColor.rgb *= 1.0 - flat_ * (0.07 - hair.g * 0.12 + mark.b * 0.1);`);
  };
  return m;
}

/** Shadows that are sharp where things touch and soften with distance. */
export function softShadows() {
  const c = THREE.ShaderChunk, key = 'shadowmap_pars_fragment'; if (c[key].includes('penumbra')) return;
  c[key] = c[key].replace('float getShadow(', `
    float penumbra( sampler2D map, vec2 size, vec4 at ) {
      float turn = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), sum = 0.0, hits = 0.0;
      for (int i = 0; i < 12; i++) { float r = sqrt((float(i) + 0.5) / 12.0), a = float(i) * 2.3999632 + turn, z = unpackRGBAToDepth(texture2D(map, at.xy + vec2(cos(a), sin(a)) * r * 20.0 / size)); if (z < at.z) { sum += z; hits += 1.0; } }
      if (hits < 0.5) return 1.0;
      float wide = clamp((at.z - sum / hits) * 520.0, 1.4, 26.0), lit = 0.0;
      for (int i = 0; i < 20; i++) { float r = sqrt((float(i) + 0.5) / 20.0), a = float(i) * 2.3999632 + turn; lit += texture2DCompare(map, at.xy + vec2(cos(a), sin(a)) * r * wide / size, at.z); }
      return lit / 20.0;
    }
    float getShadow(`).replace('#if defined( SHADOWMAP_TYPE_PCF )', '#if defined( SHADOWMAP_TYPE_PCF )\nreturn mix( 1.0, penumbra( shadowMap, shadowMapSize, shadowCoord ), shadowIntensity );');
}
