export const organismVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

export const organismFragment = /* glsl */ `
precision highp float;

uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform float uEnergy;
uniform float uHold;
uniform float uRipple;
uniform float uRippleAge;
uniform vec2 uRipplePos;
uniform float uSpeed;
uniform float uSeed;
uniform float uWarp;
uniform float uChrome;
uniform float uZoom;
uniform vec2 uCam;
uniform float uReduced;
uniform vec3 uTint;
uniform float uFlow;
uniform float uTextmode;
uniform float uInvert;

varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.55;
  mat2 r = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = r * p * 2.03 + vec2(11.3, 7.9);
    a *= 0.52;
  }
  return v;
}

vec2 seedOffset(float seed) {
  return vec2(sin(seed * 17.0), cos(seed * 23.0)) * 3.0;
}

float terrain(vec2 p) {
  float t = mix(uTime * uFlow, 8.0, uReduced);
  vec2 seedOff = seedOffset(uSeed);

  // cursor dent is measured in RAW screen space, before the field rotates
  // and flows. measuring after the rotation made the dent orbit away from
  // the cursor as time passed (ang grows unbounded) — the disconnect bug.
  vec2 delta = p - uMouse;
  float md = length(delta);
  vec2 dir = delta / max(md, 0.0008);
  float dent = uEnergy * exp(-md * md * 4.6);
  float pool = uHold * exp(-md * md * 1.35);
  float rd = length(p - uRipplePos);
  float ring = sin(rd * 16.0 - uRippleAge * 11.0) * exp(-rd * 2.1) * uRipple;
  vec2 perp = vec2(-dir.y, dir.x);
  p += dir * (dent * 0.2 + pool * 0.34);
  p += perp * pool * 0.38;
  p += dir * ring * 0.1;

  float ang = t * 0.028;
  mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  p = rot * p;

  vec2 flow = vec2(
    fbm(p * 0.62 + vec2(t * 0.055, -t * 0.031)),
    fbm(p * 0.62 + vec2(-t * 0.027, t * 0.048) + 4.2)
  );
  p += (flow - 0.5) * 0.34;

  vec2 q = vec2(
    fbm(p + seedOff + vec2(0.0, t * 0.04)),
    fbm(p + seedOff + vec2(5.2, 1.3) - t * 0.033)
  );
  vec2 r = vec2(
    fbm(p + uWarp * 2.4 * q + vec2(1.7, 9.2) + 0.55 * t * 0.04),
    fbm(p + uWarp * 2.4 * q + vec2(8.3, 2.8) - 0.46 * t * 0.04)
  );
  float membrane = fbm(p * 1.15 + uWarp * 2.8 * r);

  vec2 c = vec2(-0.745, 0.186) + seedOff * 0.018 + 0.22 * (q - 0.5) + p * 0.18;
  vec2 z = p * 0.42;
  float trap = 10.0;
  float esc = 0.0;
  for (int i = 0; i < 24; i++) {
    z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
    trap = min(trap, abs(z.x) + abs(z.y) * 0.6);
    if (dot(z, z) > 16.0) {
      esc = float(i) / 24.0;
      break;
    }
    esc = 1.0;
  }

  float ridges = pow(1.0 - clamp(trap, 0.0, 1.0), 1.7);
  float h = 0.22 + membrane * 0.62 + ridges * 0.7 + (1.0 - esc) * 0.12;
  h -= dent * 0.2 + pool * 0.22;
  h += ring * 0.2;
  h *= 1.0 - uHold * 0.1;
  return h;
}

vec3 studioEnv(vec3 d) {
  vec3 col = vec3(0.045, 0.048, 0.054);
  col += vec3(1.18) * smoothstep(0.42, 0.94, d.y);
  col += vec3(0.92) * pow(max(0.0, 1.0 - abs(d.y - 0.30) * 7.5), 3.4);
  col += vec3(0.48) * pow(max(0.0, 1.0 - abs(d.x + 0.18) * 4.2), 5.0) * step(0.05, d.y);
  float horizon = 1.0 - smoothstep(0.0, 0.055, abs(d.y + 0.015));
  col *= 1.0 - 0.9 * horizon;
  col += vec3(0.14, 0.09, 0.22) * pow(max(0.0, -d.y - 0.05), 2.2);
  return col;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  if (uTextmode > 0.001) {
    float px = mix(1.0, 7.0, uTextmode);
    frag = floor(frag / px) * px + px * 0.5;
  }
  vec2 uv = (frag * 2.0 - uRes) / min(uRes.x, uRes.y);
  float zoom = max(uZoom, 0.001);
  vec2 p = uv * 1.35 / zoom + uCam;
  float h = terrain(p);
  float e = 0.012 / zoom;
  float hx = terrain(p + vec2(e, 0.0));
  float hy = terrain(p + vec2(0.0, e));
  vec3 n = normalize(vec3(-(hx - h) / e * 0.19, -(hy - h) / e * 0.19, 1.0));
  vec3 view = vec3(0.0, 0.0, 1.0);
  float ndv = max(dot(n, view), 0.0);
  float fres = pow(1.0 - ndv, 2.35);
  vec3 chrome = studioEnv(reflect(-view, n));
  chrome *= 0.42 + 0.95 * fres;
  chrome *= uTint;

  float ridge = smoothstep(0.28, 0.92, h);
  float crevice = clamp(1.0 - h * 1.2, 0.0, 1.0) * smoothstep(0.02, 0.38, h);
  vec3 flesh = mix(vec3(0.09, 0.095, 0.105), vec3(0.28, 0.29, 0.31), h);
  flesh += vec3(0.09, 0.06, 0.13) * uTint * crevice * 1.6;

  float holdPool = uHold * exp(-dot(p - uMouse, p - uMouse) * 1.35);
  float chromeAmt = clamp(uChrome * (0.46 + 0.62 * ridge) + fres * 0.48 + holdPool * 0.28 + uHold * 0.06, 0.0, 1.0);
  vec3 col = mix(flesh, chrome, chromeAmt);
  col *= 0.62 + 0.58 * smoothstep(0.08, 0.78, h);
  col += chrome * ridge * 0.16;

  float md = length(p - uMouse);
  float droplets = step(0.82, hash(floor((p - uMouse) * 28.0) + floor(uTime * 9.0)));
  droplets *= smoothstep(0.28, 0.04, md) * smoothstep(0.42, 1.1, uSpeed + uEnergy * 0.2);
  col += chrome * droplets * 0.28;

  // textmode: low-res pixelation + posterized color, no glyph grid
  if (uTextmode > 0.001) {
    float levels = mix(64.0, 5.0, uTextmode);
    col = floor(col * levels + 0.5) / levels;
    col *= 0.92 + 0.16 * hash(floor(gl_FragCoord.xy / 7.0) + floor(uTime * 8.0));
  }

  col += (hash(gl_FragCoord.xy + fract(uTime) * 80.0) - 0.5) * 0.035;
  col *= 1.0 - 0.28 * dot(uv, uv) * 0.35;
  col = mix(col, vec3(1.0) - col, uInvert);
  gl_FragColor = vec4(pow(max(col, 0.0), vec3(0.92)), 1.0);
}
`
