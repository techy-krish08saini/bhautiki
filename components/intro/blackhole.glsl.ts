/**
 * A black hole drawn by tracing light backwards from the camera.
 *
 * Units: the Schwarzschild radius R_s = 1 (the event horizon). Each pixel's
 * ray is stepped through space and bent towards the hole by
 *     d²r/dλ² = −(3/2) h² r̂ / r⁴,     h = |r × v|  (conserved)
 * which is the light path around a non-rotating mass (Schwarzschild metric,
 * written in flat-space form). Rays that fall inside r = 1 are captured
 * (black); rays that escape show the star field they finally point at, so
 * the stars appear bent and doubled around the hole. Where a ray crosses the
 * plane y = 0 between r = 2.6 and 12 it picks up light from the accretion
 * disk: hotter (whiter) inside, amber further out, and brighter on the side
 * moving towards the camera (relativistic beaming).
 */

export const vertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const fragment = /* glsl */ `
precision highp float;
#define MAX_STEPS 220

uniform float uTime;
uniform float uMass;
uniform float uDisk;
uniform float uHeat;
uniform float uDiskTime;
uniform float uStars;
uniform float uWarp;
uniform float uAspect;
uniform float uTanFov;
uniform int uSteps;
uniform vec3 uCamPos;
uniform mat3 uCamRot;
varying vec2 vUv;

// Palette
const vec3 DEEP = vec3(0.012, 0.020, 0.043);     // #03050B
const vec3 MIDNIGHT = vec3(0.031, 0.078, 0.149); // #081426
const vec3 COSMIC = vec3(0.227, 0.471, 0.659);   // #3A78A8
const vec3 NEBULA = vec3(0.447, 0.329, 0.651);   // #7254A6
const vec3 AMBER = vec3(0.847, 0.651, 0.416);    // #D8A66A
const vec3 SOFT = vec3(0.910, 0.929, 0.961);     // #E8EDF5

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

float fbm(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return s;
}

// Stars: three layers of cells in direction space, at most one star per cell.
vec3 stars(vec3 d) {
  vec3 col = vec3(0.0);
  for (int l = 0; l < 3; l++) {
    float fl = float(l);
    float sc = 90.0 + fl * 110.0;
    vec3 p = d * sc;
    vec3 id = floor(p);
    float h = hash(id + fl * 13.17);
    if (h > 0.955) {
      vec3 off = vec3(hash(id + 1.7), hash(id + 3.1), hash(id + 5.3)) - 0.5;
      float dd = length(fract(p) - 0.5 - off * 0.5);
      float b = (h - 0.955) / 0.045;
      float tw = 0.75 + 0.25 * sin(uTime * (1.0 + 4.0 * hash(id + 7.0)) + h * 40.0);
      float core = smoothstep(0.16 - 0.05 * fl, 0.0, dd);
      vec3 tint = mix(SOFT, mix(AMBER, COSMIC * 1.6, hash(id + 9.0)), 0.45 * hash(id + 4.0));
      col += tint * core * b * b * tw * (1.6 - 0.4 * fl);
    }
  }
  return col;
}

vec3 background(vec3 d) {
  vec3 col = DEEP;
  // A faint band of the galaxy, and nebula clouds in blue, purple and a touch of amber
  float band = exp(-pow(d.y * 2.4 + 0.35 * sin(d.x * 1.7 + d.z), 2.0));
  float n = fbm(d * 2.1 + vec3(0.0, 0.0, uTime * 0.004));
  float m = fbm(d * 4.3 + 7.0);
  vec3 neb = mix(COSMIC, NEBULA, smoothstep(0.35, 0.75, m));
  col += MIDNIGHT * 0.55 * band;
  col += neb * smoothstep(0.5, 0.98, n) * (0.05 + 0.13 * band);
  col += AMBER * 0.025 * smoothstep(0.66, 0.95, m) * band;
  col += stars(d) * (0.45 + 0.55 * band) * 1.3;
  return col * uStars;
}

vec4 disk(vec3 p, vec3 dir) {
  float r = length(p.xz);
  const float inner = 2.6;
  const float outer = 12.0;
  if (r < inner || r > outer) return vec4(0.0);
  float phi = atan(p.z, p.x);
  // Keplerian shear: inner rings turn faster (ω ∝ r^−3/2)
  float a = phi - uDiskTime * 2.4 / pow(r, 1.5);
  vec3 q = vec3(cos(a) * r, sin(a) * r, r * 0.35);
  float bands = fbm(q * 0.9) * 0.65 + fbm(vec3(r * 3.1, a * 0.6, 1.3)) * 0.35;
  float t = (r - inner) / (outer - inner);
  float temp = pow(1.0 - t, 1.7);
  vec3 c = mix(AMBER * vec3(0.55, 0.32, 0.18), AMBER, smoothstep(0.0, 0.45, temp));
  c = mix(c, SOFT * vec3(1.0, 0.96, 0.9), smoothstep(0.55, 1.0, temp));
  // The side turning towards us is brighter and bluer, the receding side dimmer
  vec3 v = vec3(-sin(phi), 0.0, cos(phi));
  float beta = 0.55 / sqrt(r);
  float dop = 1.0 / (1.0 - beta * dot(v, -normalize(dir)));
  float beam = pow(clamp(dop, 0.35, 2.2), 3.0);
  c = mix(c, c * vec3(0.85, 0.95, 1.15), smoothstep(1.0, 1.6, dop));
  float dens = smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.35, t) * (0.35 + 1.1 * bands);
  float lum = (0.7 + 3.2 * temp) * beam * dens * uHeat;
  return vec4(c * lum, clamp(dens * 0.95, 0.0, 1.0));
}

void main() {
  vec2 uv = vUv * 2.0 - 1.0;
  uv.x *= uAspect;
  // A gentle space-time ripple during the dive
  uv += uWarp * 0.012 * vec2(sin(uv.y * 9.0 + uTime * 3.0), cos(uv.x * 9.0 + uTime * 2.6));
  vec3 dir = normalize(uCamRot * vec3(uv * uTanFov, -1.0));
  vec3 pos = uCamPos;
  vec3 hv = cross(pos, dir);
  float h2 = dot(hv, hv);
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float glow = 0.0;
  bool captured = false;
  float rh = max(uMass, 0.0001);
  for (int i = 0; i < MAX_STEPS; i++) {
    if (i >= uSteps) break;
    float r = length(pos);
    float dt = clamp(0.055 * r, 0.02, 3.0);
    vec3 acc = -1.5 * h2 * pos / pow(r, 5.0) * uMass;
    vec3 prev = pos;
    dir += acc * dt; // not renormalised: the equation lets the step vector's length change
    pos += dir * dt;
    if (uDisk > 0.0 && prev.y * pos.y < 0.0) {
      vec3 p = mix(prev, pos, prev.y / (prev.y - pos.y));
      vec4 dk = disk(p, dir);
      dk.a *= uDisk;
      col += (1.0 - alpha) * dk.rgb * dk.a;
      alpha += (1.0 - alpha) * dk.a;
    }
    // Light skimming the photon sphere (r = 1.5) leaves a thin bright ring
    glow += exp(-pow((r - 1.5 * rh) * 3.0, 2.0)) * dt * 0.05 * uMass;
    if (r < rh) { captured = true; break; }
    if (alpha > 0.985) break;
    if (r > 80.0 && dot(pos, dir) > 0.0) break;
  }
  // The shadow stays black: only light that escapes carries the photon-ring glow
  if (!captured) {
    col += (1.0 - alpha) * background(normalize(dir));
    col += glow * mix(AMBER, SOFT, 0.5) * (0.6 + 0.6 * uHeat);
  }
  // The palette is already in display colours: a soft shoulder for the bright disk, and a vignette
  col = vec3(1.0) - exp(-col * 1.25);
  float vig = smoothstep(1.6, 0.3, length(vUv * 2.0 - 1.0));
  col *= 0.6 + 0.4 * vig;
  gl_FragColor = vec4(max(col, DEEP * 0.9), 1.0);
}
`;
