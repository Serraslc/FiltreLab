/** Sahnenin gölgelendiricileri. Renkler doğrudan ekran değerleridir. */

/** Metin bölgeleri: hiçbir çizim, görünen bir yazının üstünden geçmez. */
const CLEAR = /* glsl */ `
uniform vec4 uRect[6];
uniform float uRectK[6];
uniform vec2 uRes;
float clearAt(vec2 frag, float feather){
  float a = 1.;
  for (int i = 0; i < 6; i++) {
    vec2 c = uRect[i].xy, h = uRect[i].zw;
    float d = length(max(abs(frag - c) - h, 0.));
    a *= 1. - uRectK[i] * (1. - smoothstep(0., feather * uRes.x, d));
  }
  return a;
}`;

export const SLIP_VS = /* glsl */ `
attribute vec4 iPos; attribute vec4 iQuat; attribute vec4 iTint; attribute vec3 iInfo;
uniform vec2 uCells;
varying vec2 vUv; varying vec2 vLocal; varying vec3 vN; varying vec3 vW; varying vec4 vTint; varying vec2 vInfo;
vec3 turn(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main(){
  // Kâğıt hafifçe kıvrıktır
  vec3 p = vec3(position.x, position.y * .6, (position.x * position.x - .08) * .42);
  vec3 n = normalize(vec3(-.84 * position.x, 0., 1.));
  vec3 w = turn(iQuat, p * iPos.w) + iPos.xyz;
  vN = turn(iQuat, n);
  vW = w;
  vLocal = position.xy;
  float cell = iInfo.z;
  vUv = (vec2(mod(cell, uCells.x), uCells.y - 1. - floor(cell / uCells.x)) + position.xy + .5) / uCells;
  vTint = iTint; vInfo = iInfo.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;

export const SLIP_FS = /* glsl */ `
precision highp float;
uniform sampler2D uMap; uniform vec3 uLight; uniform vec3 uLightC; uniform float uReach; uniform float uFog; uniform vec3 uBg; uniform vec2 uCells;
varying vec2 vUv; varying vec2 vLocal; varying vec3 vN; varying vec3 vW; varying vec4 vTint; varying vec2 vInfo;
void main(){
  vec2 uv = vUv;
  // Arka yüzde yazı ters görünmesin
  if (!gl_FrontFacing) uv.x -= 2. * vLocal.x / uCells.x;
  vec3 paper = texture2D(uMap, uv).rgb;
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW), L = uLight - vW;
  if (dot(N, V) < 0.) N = -N;
  float d2 = dot(L, L); L = normalize(L);
  float face = dot(N, L);
  float lit = max(face, 0.) + .38 * max(-face, 0.) + .22;
  float att = uReach * uReach / (uReach * uReach + d2);
  float glint = pow(max(dot(N, normalize(L + V)), 0.), 26.) * att;
  float key = max(dot(N, normalize(vec3(-.45, .62, .64))), 0.);
  vec3 sky = vec3(.235, .24, .255) * (.75 + .25 * N.y) + vec3(.47, .47, .465) * key * key;
  vec3 c = paper * (sky + uLightC * lit * att * 1.35) * vInfo.x * vTint.rgb + uLightC * glint * .35;
  // Ayrılan not: içi boşalır, çerçevesi kalır
  vec2 e = abs(vLocal) * 2.;
  float px = max(fwidth(vLocal.x), fwidth(vLocal.y)) * 2.;
  float edge = max(smoothstep(.955 - px, .955, e.x), smoothstep(.925 - px, .925, e.y));
  float hollow = vInfo.y;
  c = mix(c, vec3(.92, .63, .42) * (.55 + att * .8), hollow * .92);
  float a = vTint.a * mix(1., max(edge * .9, .1), hollow);
  float dist = distance(cameraPosition, vW);
  float fog = 1. - exp(-pow(dist / uFog, 2.2));
  c = mix(c, uBg + uLightC * vec3(.05, .042, .035), fog);
  a *= 1. - smoothstep(uFog * 1.35, uFog * 1.9, dist);
  if (a < .01) discard;
  gl_FragColor = vec4(min(c, vec3(1.)), a);
}`;

export const SKY_VS = /* glsl */ `
void main(){ gl_Position = vec4(position.xy, 1., 1.); }`;
export const SKY_FS = /* glsl */ `
precision highp float;
uniform vec3 uBg; uniform vec3 uLightC; uniform vec2 uGlow; uniform vec2 uRes; uniform float uGlowK; uniform float uFlat;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 q = (gl_FragCoord.xy - uGlow) / uRes.y;
  q.y *= uFlat;
  float d = length(q);
  float core = exp(-d * d * 7.) * .2, wide = exp(-d * 2.3) * .1;
  // Uzaklaştıkça ışık sarıdan sıcak griye döner; koyu zemin zeytine kaçmaz
  vec3 c = uBg + (uLightC * vec3(1., .82, .62) * core + mix(uLightC, vec3(.9, .82, .76), .62) * wide) * uGlowK;
  gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - .5) / 200., 1.);
}`;

export const SUN_VS = /* glsl */ `
varying vec2 vP;
void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const SUN_FS = /* glsl */ `
precision highp float;
uniform sampler2D uMap; uniform float uA; uniform float uT; uniform float uRing;
varying vec2 vP;
${CLEAR}
void main(){
  float r = length(vP), aa = fwidth(r);
  vec2 uv = vec2(.655, .488) + vP * vec2(.262, .419);
  vec3 c = texture2D(uMap, uv).rgb;
  c *= 1.04 - .22 * smoothstep(.55, 1., r);
  float disc = 1. - smoothstep(1. - aa, 1., r);
  vec4 o = vec4(c * disc, disc) * (1. - uRing);
  // İki ince halka; biri yavaşça dışa yayılır
  float ring = 1. - smoothstep(0., aa * 1.5, abs(r - 1.16));
  float ph = fract(uT * .22);
  float wave = (1. - smoothstep(0., aa * 1.3, abs(r - (1.16 + ph * .5)))) * (1. - ph) * (1. - ph) * .55;
  o += uRing * vec4(vec3(.957, .957, .945), 1.) * max(ring * .85, wave) * (1. - disc) * clearAt(gl_FragCoord.xy, 46.);
  if (o.a * uA < .02) discard;
  gl_FragColor = o * uA;
}`;

export const THREAD_VS = /* glsl */ `
attribute vec3 aNext; attribute float aSide; attribute float aS;
uniform vec2 uRes2; uniform float uWidth;
varying float vS; varying float vSide; varying vec3 vW;
void main(){
  vec4 a = projectionMatrix * viewMatrix * vec4(position, 1.);
  vec4 b = projectionMatrix * viewMatrix * vec4(aNext, 1.);
  vec2 d = (b.xy / max(b.w, .05) - a.xy / max(a.w, .05)) * uRes2;
  d = length(d) > 1e-4 ? normalize(d) : vec2(1., 0.);
  a.xy += vec2(-d.y, d.x) * aSide * uWidth / uRes2 * a.w * 2.;
  vS = aS; vSide = aSide; vW = position;
  gl_Position = a;
}`;
export const THREAD_FS = /* glsl */ `
precision highp float;
uniform vec3 uC; uniform float uT; uniform float uA; uniform float uDraw; uniform float uFog;
varying float vS; varying float vSide; varying vec3 vW;
${CLEAR}
void main(){
  if (vS > uDraw) discard;
  float edge = 1. - smoothstep(.55, 1., abs(vSide));
  float beat = exp(-pow((fract(uT * .16) * 1.3 - .15 - vS) * 15., 2.));
  float fade = 1. - smoothstep(uFog * .8, uFog * 1.7, distance(cameraPosition, vW));
  vec3 c = mix(vec3(.957, .957, .945), uC, .55) + uC * beat;
  float a = edge * uA * (.72 + .5 * beat) * fade * clearAt(gl_FragCoord.xy, 14.);
  gl_FragColor = vec4(min(c, vec3(1.)) * a, a);
}`;

export const NET_FS = /* glsl */ `
precision highp float;
uniform float uA; uniform vec3 uC; uniform float uT;
varying vec2 vP;
${CLEAR}
float line(float x, float w){ float f = abs(fract(x - .5) - .5) / fwidth(x); return 1. - smoothstep(w - .5, w + .5, f); }
void main(){
  float r = length(vP), aa = fwidth(r);
  if (r > 1.03) discard;
  float inside = 1. - smoothstep(.985, 1., r);
  float mesh = max(line(vP.x * 15., .6), line(vP.y * 15., .6)) * inside;
  float sweep = exp(-pow((fract(uT * .16) * 1.4 - .1 - r) * 9., 2.));
  float rim = 1. - smoothstep(aa, aa * 2.4, abs(r - .99));
  float a = (mesh * (.24 + .5 * sweep) + inside * (.05 + .10 * sweep)) + rim;
  a *= uA * clearAt(gl_FragCoord.xy, 46.);
  gl_FragColor = vec4(mix(uC, vec3(.957, .957, .945), rim) * a, a * .9);
}`;

export const PLANE_FS = /* glsl */ `
precision highp float;
uniform float uA; uniform vec3 uC;
varying vec2 vP;
${CLEAR}
void main(){
  float a = (1. - smoothstep(.3, 1., abs(vP.x))) * (1. - smoothstep(.2, 1., abs(vP.y))) * .15 * uA * clearAt(gl_FragCoord.xy, 46.);
  gl_FragColor = vec4(uC * a, a * .5);
}`;

export const BOX_VS = /* glsl */ `
attribute vec4 iPos; attribute vec3 iInfo;
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec2 vInfo;
void main(){
  float c = cos(iInfo.x), s = sin(iInfo.x);
  vec3 p = position * iPos.w; p.xz = mat2(c, -s, s, c) * p.xz;
  vec3 n = normal; n.xz = mat2(c, -s, s, c) * n.xz;
  vW = p + iPos.xyz; vN = n; vUv = uv; vInfo = iInfo.yz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
export const BOX_FS = /* glsl */ `
precision highp float;
uniform sampler2D uMap; uniform vec3 uLight; uniform vec3 uLightC; uniform vec3 uBg;
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec2 vInfo;
${CLEAR}
void main(){
  vec3 L = normalize(vec3(-.35, .85, .42));
  float lit = .34 + .62 * max(dot(vN, L), 0.);
  vec3 c = texture2D(uMap, vUv).rgb * lit;
  // Geri dönen koli sahnenin ışığını taşır
  c = mix(c * .86, c * .75 + uLightC * .34, vInfo.x);
  float a = vInfo.y * clearAt(gl_FragCoord.xy, 46.);
  gl_FragColor = vec4(c, a);
}`;

export const DUST_VS = /* glsl */ `
attribute vec4 aD; uniform float uT; uniform float uPx; uniform vec3 uEye;
varying float vA;
void main(){
  // Toz, kamerayla birlikte sarmalanan bir küp içinde süzülür
  vec3 p = aD.xyz * 60. + vec3(sin(uT * .11 + aD.w * 40.), uT * .12, cos(uT * .09 + aD.w * 20.));
  p = mod(p - uEye + 30., 60.) - 30. + uEye;
  vec4 c = projectionMatrix * viewMatrix * vec4(p, 1.);
  gl_Position = c;
  gl_PointSize = clamp((.05 + aD.w * .06) * uPx / max(c.w, .1), 1., 5.);
  vA = (.35 + .65 * sin(uT * (.5 + aD.w) + aD.w * 60.) * .5 + .3) * smoothstep(1., 4., c.w) * (1. - smoothstep(20., 32., c.w));
}`;
export const DUST_FS = /* glsl */ `
precision highp float; uniform vec3 uC; varying float vA;
${CLEAR}
void main(){
  float r = length(gl_PointCoord - .5) * 2.;
  float a = max(vA, 0.) * (1. - smoothstep(.2, 1., r)) * .55 * clearAt(gl_FragCoord.xy, 46.);
  gl_FragColor = vec4(mix(uC, vec3(1.), .4) * a, 0.);
}`;
