import { maximumBursts } from "./celebration-scene";

export const celebrationQuadVertex = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

export const celebrationSkyFragment = `
precision highp float;
varying vec2 vUv;
uniform vec2 uResolution;
uniform float uTime;
uniform vec4 uBursts[${maximumBursts}];
uniform vec3 uTints[${maximumBursts}];
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  float aspect = uResolution.y / uResolution.x;
  vec2 p = vec2(vUv.x, vUv.y * aspect);
  vec3 color = mix(vec3(0.026, 0.026, 0.040), vec3(0.008, 0.009, 0.018), vUv.y);
  float smoke = noise(p * 3.0 + vec2(uTime * 0.05, 0.0)) * 0.6
    + noise(p * 7.0 - vec2(0.0, uTime * 0.06)) * 0.4;
  for (int i = 0; i < ${maximumBursts}; i++) {
    vec4 burst = uBursts[i];
    float age = uTime - burst.z;
    if (age > 0.0 && burst.w > 0.0) {
      float distanceToBurst = length(p - vec2(burst.x, burst.y * aspect)) / burst.w;
      float flash = exp(-age * 7.0) * 0.9 * exp(-distanceToBurst * distanceToBurst * 9.0);
      float haze = smoothstep(0.0, 0.5, age) * exp(-age * 0.9) * 0.17
        * exp(-distanceToBurst * distanceToBurst * 4.0) * smoke;
      color += mix(uTints[i], vec3(1.0), 0.45) * (flash + haze);
    }
  }
  color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(color, 1.0);
}
`;

export const celebrationSparkVertex = `
precision highp float;
attribute vec4 aSpark;
attribute vec2 aSeed;
uniform vec2 uResolution;
uniform vec4 uBurst;
uniform float uTime;
uniform float uTrail;
uniform float uSpark;
uniform float uScale;
varying float vHeat;
varying float vLight;
void main() {
  float lag = aSpark.w;
  float age = uTime - uBurst.z;
  float life = 2.1 + aSeed.x * 0.6;
  float moment = age * (1.0 - lag * uTrail);
  float travel = (1.0 - exp(-2.3 * max(moment, 0.0))) * 0.5 * uBurst.w;
  vec3 position = aSpark.xyz * travel;
  float drift = max(moment, 0.0);
  position.y -= 0.045 * drift * drift;
  float crumble = lag * (0.004 + 0.008 * min(age, 1.5));
  position.x += (aSeed.y - 0.5) * crumble * 2.0;
  position.y += (fract(aSeed.y * 17.3) - 0.5) * crumble * 2.0 - lag * lag * age * 0.012;
  float depth = 1.0 / (1.35 - position.z);
  vec2 screen = vec2(uBurst.x, uBurst.y * uResolution.y / uResolution.x)
    + position.xy * depth * 1.35;
  screen.y *= uResolution.x / uResolution.y;
  gl_Position = vec4(screen * 2.0 - 1.0, 0.0, 1.0);
  float twinkle = 0.55 + 0.45 * sin(uTime * (22.0 + aSeed.y * 30.0) + aSeed.y * 40.0);
  float fade = 1.0 - smoothstep(life * 0.5, life, age);
  float tail = pow(1.0 - lag, 0.9) * mix(1.0, 0.55, smoothstep(0.5, 1.8, age));
  float alive = step(0.0, moment) * step(0.0, age) * fade;
  vHeat = pow(1.0 - lag, 7.0) * (1.0 - smoothstep(0.8, 2.0, age) * 0.5);
  vLight = alive * mix(tail * twinkle * 0.8, 1.0, step(lag, 0.09));
  float grain = mix(0.45 + aSeed.y * 0.8, 1.35, vHeat);
  gl_PointSize = max(1.0, uScale * uSpark * grain * (6.5 - 2.5 * lag) * depth);
  if (alive <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const celebrationSparkFragment = `
precision highp float;
uniform vec3 uTint;
varying float vHeat;
varying float vLight;
void main() {
  float radius = length(gl_PointCoord - 0.5) * 2.0;
  if (radius > 1.0) discard;
  float core = exp(-radius * radius * 14.0);
  float halo = pow(1.0 - radius, 2.5) * 0.35;
  vec3 color = uTint * (halo + core * 0.9) + vec3(1.0, 0.96, 0.9) * core * (0.25 + vHeat);
  gl_FragColor = vec4(color * vLight, 1.0);
}
`;

export const celebrationMedalFragment = `
precision highp float;
varying vec2 vUv;
uniform vec2 uResolution;
uniform float uTime;
uniform float uStill;
uniform float uPlacing;
uniform vec3 uMetal;
uniform vec4 uBursts[${maximumBursts}];
uniform vec3 uTints[${maximumBursts}];
const float PI = 3.14159265;
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
mat2 turn(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}
float segment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
float arc(vec2 p, float middle, float aperture, float radius) {
  p = turn(middle - PI * 0.5) * p;
  p.x = abs(p.x);
  vec2 edge = vec2(sin(aperture), cos(aperture));
  return edge.y * p.x > edge.x * p.y ? length(p - edge * radius) : abs(length(p) - radius);
}
float numeral(vec2 p) {
  if (uPlacing < 1.5) {
    return min(segment(p, vec2(0.02, -0.3), vec2(0.02, 0.3)),
      min(segment(p, vec2(0.02, 0.3), vec2(-0.13, 0.19)),
        segment(p, vec2(-0.13, -0.3), vec2(0.17, -0.3))));
  }
  if (uPlacing < 2.5) {
    return min(arc(p - vec2(0.0, 0.14), 1.0908, 1.789, 0.17),
      min(segment(p, vec2(0.13, 0.031), vec2(-0.17, -0.3)),
        segment(p, vec2(-0.17, -0.3), vec2(0.19, -0.3))));
  }
  return min(arc(p - vec2(-0.01, 0.155), 0.5236, 2.094, 0.145),
    arc(p - vec2(-0.01, -0.145), -0.5236, 2.094, 0.165));
}
float leaf(vec2 p, float size) {
  p.x = abs(p.x);
  float width = size * 0.42;
  float t = clamp(p.y / size, -1.0, 1.0);
  return max(p.x - width * (1.0 - t * t), abs(p.y) - size);
}
float laurel(vec2 p) {
  float radius = length(p);
  float angle = atan(p.x, -p.y);
  float side = abs(angle);
  float cellSize = 0.27;
  float cell = clamp(floor(side / cellSize), 1.0, 9.0);
  float middle = (cell + 0.5) * cellSize;
  vec2 local = vec2((side - middle) * radius, radius - 0.665);
  float outer = leaf(turn(0.95) * (local - vec2(0.0, 0.043)), 0.095);
  float inner = leaf(turn(-0.95) * (local + vec2(0.0, 0.043)), 0.095);
  float stem = abs(radius - 0.665) - 0.007;
  stem = max(stem, side - 2.62);
  return min(stem, min(outer, inner));
}
float relief(vec2 p) {
  float radius = length(p);
  float rim = smoothstep(0.80, 0.845, radius) * 0.055;
  float bead = 0.0;
  float beadAngle = atan(p.y, p.x) * 72.0 / (2.0 * PI);
  vec2 beadLocal = vec2((fract(beadAngle) - 0.5) * 2.0 * PI * 0.785 / 72.0, radius - 0.785);
  bead = sqrt(max(0.0, 0.00055 - dot(beadLocal, beadLocal))) * 1.1;
  float number = (1.0 - smoothstep(0.052, 0.094, numeral(p / 1.18) * 1.18)) * 0.062;
  float wreath = (1.0 - smoothstep(-0.034, 0.004, laurel(p))) * 0.036;
  return rim + bead + max(number, wreath);
}
vec3 studio(vec3 ray) {
  float horizon = smoothstep(-0.35, 0.65, ray.y);
  vec3 light = mix(vec3(0.15, 0.13, 0.12), vec3(0.46, 0.47, 0.52), horizon);
  float key = smoothstep(0.50, 0.72, ray.y) * (1.0 - smoothstep(0.55, 0.85, abs(ray.x + 0.25)));
  float strip = smoothstep(0.12, 0.02, abs(ray.x - 0.62 + ray.y * 0.12)) * smoothstep(-0.7, 0.1, ray.y);
  float fill = smoothstep(0.34, 0.0, abs(ray.x + 0.78)) * smoothstep(-0.9, 0.2, ray.y);
  light += vec3(1.0, 0.95, 0.88) * key * 2.7;
  light += vec3(0.95, 0.97, 1.0) * strip * 2.1;
  light += vec3(0.7, 0.8, 1.0) * fill * 0.55;
  float glare = pow(max(0.0, dot(ray, normalize(vec3(-0.35, 0.55, 0.76)))), 5.0);
  light += vec3(1.0, 0.94, 0.85) * glare * 0.95;
  return light;
}
vec3 fireworkLight(vec3 ray) {
  vec3 light = vec3(0.0);
  for (int i = 0; i < ${maximumBursts}; i++) {
    float age = uTime - uBursts[i].z;
    if (age > 0.0 && uBursts[i].w > 0.0) {
      vec3 toward = normalize(vec3((uBursts[i].xy - 0.5) * 2.4, 0.55));
      light += uTints[i] * pow(max(0.0, dot(ray, toward)), 6.0) * exp(-age * 2.2) * 2.2;
    }
  }
  return light;
}
vec3 tone(vec3 color) {
  return clamp((color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14), 0.0, 1.0);
}
float slab(vec3 p, float radius, float depth) {
  vec2 d = vec2(length(p.xy) - radius, abs(p.z) - depth);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - 0.035;
}
float loopRing(vec3 p) {
  p.y -= 1.10;
  return length(vec2(length(p.xy) - 0.115, p.z)) - 0.032;
}
float medal(vec3 p) {
  return min(slab(p, 0.965, 0.05), loopRing(p));
}
vec4 ribbon(vec2 p) {
  if (p.y < 1.10) return vec4(0.0);
  vec4 result = vec4(0.0);
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    float height = p.y - 1.12;
    float center = side * (height * 0.36 + sin(height * 1.6 + uTime * 1.1 + side) * 0.02 * height);
    float halfWidth = 0.31 * (1.0 - 0.55 * exp(-height * 5.0));
    float across = (p.x - center) / halfWidth;
    float edge = 1.0 - smoothstep(0.97, 1.0, abs(across));
    if (edge > 0.0) {
      float band = abs(across);
      vec3 cloth = mix(vec3(0.012, 0.055, 0.21), vec3(0.72, 0.74, 0.78), smoothstep(0.50, 0.52, band) * (1.0 - smoothstep(0.68, 0.70, band)));
      cloth = mix(cloth, uMetal * 0.55, smoothstep(0.84, 0.86, band));
      float fold = sin(across * 2.4 + side * 0.7 + height * 0.9 + sin(uTime * 0.9 + height * 1.4) * 0.35);
      float sheen = 0.34 + 0.46 * smoothstep(-0.9, 1.0, fold) + 0.30 * pow(max(0.0, fold), 10.0);
      float pinch = mix(0.45, 1.0, smoothstep(0.0, 0.38, height));
      float weave = 0.93 + 0.07 * sin(across * 150.0) * sin(height * 210.0);
      float shadow = i == 0 ? mix(0.42, 1.0, smoothstep(0.10, 0.85, height)) : 1.0;
      vec3 color = tone(cloth * sheen * pinch * weave * shadow * 1.7);
      result = vec4(mix(result.rgb, color, edge), max(result.a, edge));
    }
  }
  return result;
}
void main() {
  float unit = min(uResolution.x * 0.29, uResolution.y * 0.19);
  float entry = uStill > 0.5 ? 1.0 : clamp(uTime / 1.15, 0.0, 1.0);
  float settle = uStill > 0.5 ? 0.0 : exp(-uTime * 2.6) * cos(uTime * 7.5);
  vec2 center = vec2(uResolution.x * 0.5, uResolution.y * 0.60 + settle * unit * 4.2 * (1.0 - entry * 0.35));
  vec2 p = (gl_FragCoord.xy - center) / unit;
  float swing = uStill > 0.5 ? 0.0 : sin(uTime * 2.1) * 0.10 * exp(-uTime * 0.28);
  vec2 pivot = vec2(0.0, 4.6);
  p = turn(-swing) * (p - pivot) + pivot;
  vec4 result = ribbon(p);
  if (abs(p.x) < 1.25 && p.y > -1.2 && p.y < 1.4) {
    float spin = uStill > 0.5 ? -0.24 : sin(uTime * 1.25) * 0.40 + (1.0 - pow(entry, 0.5)) * 9.0;
    mat2 yaw = turn(spin);
    mat2 pitch = turn(0.07);
    vec3 origin = vec3(p * 0.72, 4.0);
    vec3 direction = normalize(vec3(p * 0.28 / 4.0, -1.0));
    origin.yz = pitch * origin.yz;
    direction.yz = pitch * direction.yz;
    origin.xz = yaw * origin.xz;
    direction.xz = yaw * direction.xz;
    float distanceAlong = 2.4;
    float closest = 1.0;
    float gap = 1.0;
    float nearest = distanceAlong;
    for (int i = 0; i < 56; i++) {
      gap = medal(origin + direction * distanceAlong);
      if (gap < closest) {
        closest = gap;
        nearest = distanceAlong;
      }
      if (gap < 0.0012 || distanceAlong > 5.6) break;
      distanceAlong += gap * 0.92;
    }
    float coverage = 1.0 - smoothstep(0.0, 1.8 / unit, closest);
    if (coverage > 0.0) {
      vec3 q = origin + direction * nearest;
      vec2 e = vec2(0.002, 0.0);
      vec3 normal = normalize(vec3(
        medal(q + e.xyy) - medal(q - e.xyy),
        medal(q + e.yxy) - medal(q - e.yxy),
        medal(q + e.yyx) - medal(q - e.yyx)));
      float occlusion = 1.0;
      float sparkle = 0.0;
      if (abs(normal.z) > 0.8 && length(q.xy) < 0.98) {
        float facing = sign(normal.z);
        vec2 face = vec2(q.x * facing, q.y);
        float step = 0.0055;
        float here = relief(face);
        float slopeX = (relief(face + vec2(step, 0.0)) - relief(face - vec2(step, 0.0))) / (2.0 * step);
        float slopeY = (relief(face + vec2(0.0, step)) - relief(face - vec2(0.0, step))) / (2.0 * step);
        float field = 1.0 - smoothstep(0.0, 0.02, here);
        vec2 grain = vec2(hash(floor(face * 210.0)), hash(floor(face * 210.0) + 7.0)) - 0.5;
        vec2 slope = vec2(slopeX, slopeY) * 1.05 + grain * 0.16 * field;
        normal = normalize(vec3((normal.x * facing - slope.x) * facing, normal.y - slope.y, normal.z));
        occlusion = mix(0.60, 1.0, smoothstep(0.0, 0.05, here));
        sparkle = field;
      } else {
        float groove = sin(atan(q.y, q.x) * 240.0);
        occlusion = q.y > 1.0 ? 0.9 : 0.75 + 0.25 * groove;
      }
      vec3 reflected = reflect(direction, normal);
      reflected.xz = reflected.xz * yaw;
      reflected.yz = reflected.yz * pitch;
      vec3 view = -direction;
      float fresnel = pow(1.0 - max(0.0, dot(normal, view)), 5.0);
      vec3 tint = mix(uMetal, vec3(1.0), fresnel);
      vec3 sharp = studio(reflected);
      vec3 soft = (studio(normalize(reflected + vec3(0.25, 0.1, 0.0)))
        + studio(normalize(reflected - vec3(0.25, 0.1, 0.0)))
        + studio(normalize(reflected + vec3(0.0, 0.3, 0.1)))) / 3.0;
      vec3 light = mix(sharp, soft, 0.35 + 0.4 * sparkle) + fireworkLight(reflected);
      vec3 color = tone(light * tint * occlusion * 1.2);
      color = pow(color, vec3(0.82));
      result = vec4(mix(result.rgb, color, coverage), max(result.a, coverage));
    }
  }
  float appear = uStill > 0.5 ? 1.0 : smoothstep(0.0, 0.12, uTime);
  gl_FragColor = vec4(result.rgb * result.a * appear, result.a * appear);
}
`;
