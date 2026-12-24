/**
 * Vertex shader for the instanced inscriptions.
 *
 * Every word is carried in by a bird or a star (uStars chooses). Before it
 * settles onto a petal it loiters with its flock / constellation, flies a
 * curved corridor, then folds its flight frame into the word's final petal
 * frame. Once landed it breathes, glints and may detach and drift back.
 */
export const wordVertexShader = /* glsl */ `
precision highp float;

uniform float uTime;
uniform float uAssemble;
uniform float uEmergeTime;
uniform float uDetachLive;
uniform float uStars;
uniform float uJeeps;

attribute vec3 aTargetCenter;
attribute vec3 aTargetRight;
attribute vec3 aTargetUp;
attribute vec3 aStartCenter;
attribute vec3 aControlA;
attribute vec3 aControlB;
attribute vec4 aFlight;     // phase / wing speed (or twinkle rate), size mult, loiter radius
attribute vec2 aScale;      // target word width, height
attribute vec4 aUvRect;     // atlas cell: x, y, w, h
attribute vec3 aColor;
attribute vec4 aMeta;       // emergeDelay, arrivalDelay, glow, phase
attribute vec4 aDetach;     // amplitude, cycle offset, cycle speed, twist
attribute vec4 aDriftDir;   // azimuth, elevation, shimmer speed, bank gain

varying vec2 vUv;
varying vec3 vWordColor;
varying vec3 vFlightColor;
varying float vWordAlpha;
varying float vFlightAlpha;
varying vec2 vQuad;
varying float vFlap;

float easeInOutCubic(float t) {
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5;
}

vec3 bezier(vec3 a, vec3 b, vec3 c, vec3 d, float t) {
  float u = 1.0 - t;
  return u * u * u * a + 3.0 * u * u * t * b + 3.0 * u * t * t * c + t * t * t * d;
}

void main() {
  float phase = aMeta.w * 6.2831853;

  // 1 ── flight: each word is a bird or a star. It circles its roost, then
  //      sweeps along a curved corridor and folds into its place on a petal.
  float flightDur = 0.58;
  float flyT = clamp((uAssemble - aMeta.y) / flightDur, 0.0, 1.0);
  float k = easeInOutCubic(flyT);

  vec3 p0 = aStartCenter;
  vec3 p1 = aControlA;
  vec3 p2 = aControlB;
  vec3 p3 = aTargetCenter;

  vec3 center = bezier(p0, p1, p2, p3, k);

  // Waiting flocks / constellations circle their roost.
  float loiterAmt = 1.0 - smoothstep(0.0, 0.11, flyT);
  if (aFlight.w > 0.0) {
    float la = uTime * 0.82 + phase;
    center += vec3(cos(la), 0.26 * sin(la * 1.7 + phase * 2.0), sin(la)) * (aFlight.w * loiterAmt);
  }

  // Stars float a little on their way in instead of cutting straight lines;
  // the offset vanishes at both ends so they still land exactly on their words.
  float starFloat = sin(3.14159265 * flyT) * uStars;
  center += vec3(
    sin(uTime * 0.85 + phase * 3.4),
    0.55 * sin(uTime * 0.65 + phase * 2.1),
    cos(uTime * 0.78 + phase * 2.7)
  ) * (0.075 * starFloat);

  // Flight heading from the curve's tangent; wing span is horizontal.
  float eT = 0.022;
  vec3 pPrev = bezier(p0, p1, p2, p3, max(0.0, k - eT));
  vec3 pNext = bezier(p0, p1, p2, p3, min(1.0, k + eT));
  vec3 forward = normalize(pNext - pPrev + vec3(0.0001, 0.0, 0.0));

  vec3 worldUp = vec3(0.0, 1.0, 0.0);
  vec3 wingSpan = cross(forward, worldUp);
  if (length(wingSpan) < 0.08) wingSpan = cross(forward, vec3(0.0, 0.0, 1.0));
  if (length(wingSpan) < 0.08) wingSpan = vec3(1.0, 0.0, 0.0);
  wingSpan = normalize(wingSpan);
  vec3 wingNormal = normalize(cross(wingSpan, forward));

  // Bank into turns: compare the tangent just behind and ahead of the bird.
  vec3 tanBefore = pPrev - bezier(p0, p1, p2, p3, max(0.0, k - 0.065));
  vec3 tanAfter = bezier(p0, p1, p2, p3, min(1.0, k + 0.065)) - pNext;
  float turn = cross(tanBefore, tanAfter).y / (length(tanBefore) * length(tanAfter) + 0.0001);
  float bank = clamp(turn * 2.8, -0.65, 0.65) + 0.14 * aDriftDir.w * sin(uTime * 1.35 + phase * 5.0);
  vec3 birdRight = normalize(wingSpan * cos(bank) - wingNormal * sin(bank));
  vec3 birdUp = forward;

  // Stars are billboards facing the camera, turning slowly in their own plane.
  // Pull the world-space billboard axes back through the model matrix
  // (inverse of each scaled, rotated column) so the quad billboards correctly
  // whatever the bloom's scale or tilt is.
  vec3 earlyWorld = (modelMatrix * vec4(center, 1.0)).xyz;
  vec3 camDir = normalize(cameraPosition - earlyWorld);
  vec3 starRightW = cross(worldUp, camDir);
  if (length(starRightW) < 0.08) starRightW = cross(vec3(0.0, 0.0, 1.0), camDir);
  starRightW = normalize(starRightW);
  vec3 starUpW = normalize(cross(camDir, starRightW));
  vec3 mc0 = modelMatrix[0].xyz / max(dot(modelMatrix[0].xyz, modelMatrix[0].xyz), 1e-6);
  vec3 mc1 = modelMatrix[1].xyz / max(dot(modelMatrix[1].xyz, modelMatrix[1].xyz), 1e-6);
  vec3 mc2 = modelMatrix[2].xyz / max(dot(modelMatrix[2].xyz, modelMatrix[2].xyz), 1e-6);
  vec3 starRight = normalize(vec3(dot(mc0, starRightW), dot(mc1, starRightW), dot(mc2, starRightW)));
  vec3 starUp = normalize(vec3(dot(mc0, starUpW), dot(mc1, starUpW), dot(mc2, starUpW)));
  float starSpin = phase * 0.55 + uTime * (0.2 + aFlight.x * 0.22);
  float starCos = cos(starSpin);
  float starSin = sin(starSpin);
  vec3 spinRight = starRight * starCos + starUp * starSin;
  vec3 spinUp = -starRight * starSin + starUp * starCos;

  // Jeeps ride as upright side-on billboards, nose pointing along their travel
  // and pitching a little as the route climbs or dips.
  vec3 worldForward = normalize(mat3(modelMatrix) * forward);
  float jeepFace = dot(worldForward, starRightW) < 0.0 ? -1.0 : 1.0;
  vec3 jeepRightW = starRightW * jeepFace;
  vec3 jeepRight = normalize(vec3(dot(mc0, jeepRightW), dot(mc1, jeepRightW), dot(mc2, jeepRightW)));
  jeepRight = normalize(jeepRight - starUp * dot(jeepRight, starUp));
  float jeepPitch = clamp(worldForward.y * 0.34, -0.24, 0.24)
    + 0.045 * sin(uTime * 6.5 + phase * 17.0);
  float jp = cos(jeepPitch);
  float js = sin(jeepPitch);
  vec3 jeepFlightRight = jeepRight * jp + starUp * js;
  vec3 jeepFlightUp = -jeepRight * js + starUp * jp;

  vec3 flightRight = normalize(mix(mix(birdRight, spinRight, uStars), jeepFlightRight, uJeeps));
  vec3 flightUp = normalize(mix(mix(birdUp, spinUp, uStars), jeepFlightUp, uJeeps));

  // Fold the flight frame and size into the final word frame as the carrier lands.
  float settle = smoothstep(0.76, 0.992, flyT);
  // Jeeps bounce gently on their suspension while they drive in.
  center += jeepFlightUp * (0.019 * sin(uTime * 8.2 + phase * 23.0) * (1.0 - settle) * uJeeps);
  vec3 targetRight = normalize(aTargetRight);
  vec3 targetUp = normalize(aTargetUp);
  vec3 right = normalize(mix(flightRight, targetRight, settle) + targetRight * 0.0001);
  vec3 up = mix(flightUp, targetUp, settle);
  up -= right * dot(up, right);
  up = normalize(up + targetUp * 0.0001);
  vec3 normal = normalize(cross(right, up));

  float assembled = smoothstep(0.93, 1.0, flyT);

  // Generous silhouettes: every bird or star reads clearly while it flies.
  float baseBird = clamp(max(aScale.y * 3.35, 0.17) * aFlight.z, 0.15, 0.305);
  vec2 birdFlightScale = vec2(baseBird * 2.1, baseBird * 1.42);
  float baseStar = clamp(max(aScale.y * 3.0, 0.14) * aFlight.z, 0.14, 0.255);
  vec2 starFlightScale = vec2(baseStar * 1.95);
  float baseJeep = clamp(max(aScale.y * 2.9, 0.17) * aFlight.z, 0.178, 0.315);
  vec2 jeepFlightScale = vec2(baseJeep * 2.75, baseJeep * 2.0);
  vec2 flightScale = mix(mix(birdFlightScale, starFlightScale, uStars), jeepFlightScale, uJeeps);
  vec2 size = mix(flightScale, aScale, settle);

  // 2 ── living surface: each word breathes a fraction of a millimetre
  float breathe = sin(uTime * 0.68 + phase + p3.y * 0.85 + p3.x * 0.4) * 0.0065 * assembled;
  center += normal * breathe;

  // 3 ── detach: lift gently off the petal, drift around the bloom, return
  float dcycle = fract(uTime * aDetach.z + aDetach.y);
  float outAmount = smoothstep(0.0, 0.24, dcycle) * (1.0 - smoothstep(0.66, 0.95, dcycle));
  outAmount *= uDetachLive * step(0.0001, aDetach.x);
  float ce = cos(aDriftDir.y);
  vec3 driftVec = vec3(sin(aDriftDir.x) * ce, sin(aDriftDir.y), cos(aDriftDir.x) * ce) * aDetach.x;
  center += driftVec * outAmount;
  center += outAmount * 0.13 * vec3(
    sin(uTime * 0.51 + phase * 1.7 + aDetach.y * 6.2831),
    0.5 * sin(uTime * 0.4 + phase * 2.1),
    cos(uTime * 0.47 + phase * 1.3 + aDetach.y * 6.2831)
  );

  float twist = 0.34 * outAmount * sin(uTime * 0.42 + phase * 2.0 + aDetach.y * 12.0)
    + aDetach.w * outAmount * sin(uTime * 0.3 + phase);
  float ct = cos(twist);
  float st = sin(twist);
  vec3 flatRight = right * ct + up * st;
  vec3 flatUp = -right * st + up * ct;
  float tilt = aDetach.w * 1.15 * outAmount * sin(uTime * 0.36 + phase * 1.3);
  right = flatRight;
  up = normalize(flatUp * cos(tilt) + normal * sin(tilt));
  right = normalize(right - up * dot(right, up));
  normal = normalize(cross(right, up));

  // 4 ── build the quad
  vec3 local = right * (position.x * size.x) + up * (position.y * size.y);
  vec3 transformed = center + local;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);

  // Atlas coordinates: texture is stored top-down with flipY = false.
  vUv = vec2(
    aUvRect.x + (position.x + 0.5) * aUvRect.z,
    aUvRect.y + (0.5 - position.y) * aUvRect.w
  );
  vQuad = position.xy * 2.0;

  // 5 ── light: emerge from darkness, shimmer, glint
  float vis = smoothstep(aMeta.x, aMeta.x + 0.5, uEmergeTime);

  vec3 worldCenter = (modelMatrix * vec4(center, 1.0)).xyz;
  vec3 worldNormal = normalize(mat3(modelMatrix) * normal);
  vec3 viewDir = normalize(cameraPosition - worldCenter);
  float facing = 0.8 + 0.22 * abs(dot(viewDir, worldNormal));

  float shimmer = sin(
    uTime * aDriftDir.z + phase * 3.7 + dot(p3, vec3(0.9, 0.55, 0.7)) * 1.25
  ) * 0.5 + 0.5;
  float slowWave = sin(uTime * 0.45 - p3.x * 0.7 + p3.y * 0.5 + phase * 0.6) * 0.5 + 0.5;
  float glint = pow(max(sin(uTime * aDriftDir.z * 1.7 + phase * 5.3), 0.0), 12.0);
  float glow = aMeta.z * (0.87 + 0.15 * shimmer + 0.08 * slowWave + 0.34 * glint) * facing;
  glow *= mix(0.88, 1.0, smoothstep(0.55, 1.0, flyT));
  glow *= 1.0 + 0.1 * outAmount;

  vWordColor = aColor * glow;
  vWordAlpha = vis * smoothstep(0.88, 0.985, flyT);

  // Birds carry the hue of the words they will become (rose, green or brown).
  float wingBeat = 0.64 + 0.36 * sin(uTime * 0.72 + phase * 4.0 + aFlight.x * 11.0);
  float flap = sin(uTime * aFlight.y + phase * 6.2831) * wingBeat;
  float birdLight = 1.5 + 0.3 * smoothstep(0.9, 1.6, aMeta.z) + 0.2 * shimmer;
  vec3 birdTint = mix(aColor, vec3(1.0, 0.94, 0.87), 0.2);

  // Stars twinkle in warm gold, blush and cool blue-white, with a hint of the
  // flower's own colour so they still feel like they belong to this bloom.
  float starTwinkle = 0.72 + 0.28 * sin(uTime * (1.1 + aFlight.x * 2.6) + phase * 6.2831 + aFlight.y * 0.35);
  float starFlare = pow(max(sin(uTime * (0.85 + aFlight.x * 1.4) + phase * 9.0), 0.0), 10.0);
  float starLight = 1.32 + 0.4 * starTwinkle + 0.62 * starFlare;
  vec3 starTint = mix(
    mix(vec3(1.0, 0.8, 0.48), vec3(1.0, 0.86, 0.9), smoothstep(0.12, 0.55, aFlight.x)),
    vec3(0.68, 0.8, 1.0),
    smoothstep(0.7, 0.98, aFlight.x) * 0.9
  );
  starTint = mix(starTint, aColor, 0.12);

  // Jeeps come in weathered olive, sand, slate and the odd cherry-red body.
  float jeepLight = 0.86 + 0.14 * sin(uTime * 6.2 + phase * 11.0) + 0.08 * shimmer;
  vec3 jeepTint = mix(vec3(0.3, 0.5, 0.2), vec3(0.78, 0.5, 0.18), smoothstep(0.08, 0.45, aFlight.x));
  jeepTint = mix(jeepTint, vec3(0.22, 0.38, 0.58), smoothstep(0.5, 0.8, aFlight.x) * 0.88);
  jeepTint = mix(jeepTint, vec3(0.72, 0.13, 0.1), smoothstep(0.82, 0.99, aFlight.x) * 0.92);
  jeepTint = mix(jeepTint, aColor, 0.06);

  float flightLight = mix(mix(birdLight, starLight, uStars), jeepLight, uJeeps);
  vec3 flightTint = mix(mix(birdTint, starTint, uStars), jeepTint, uJeeps);
  vFlightColor = flightTint * flightLight * (0.76 + 0.3 * facing);
  vFlightAlpha = vis * (1.0 - smoothstep(0.78, 0.93, flyT));
  vFlap = flap;
}
`;

export const wordFragmentShader = /* glsl */ `
precision highp float;

uniform sampler2D uAtlas;
uniform float uStars;
uniform float uJeeps;

varying vec2 vUv;
varying vec3 vWordColor;
varying vec3 vFlightColor;
varying float vWordAlpha;
varying float vFlightAlpha;
varying vec2 vQuad;
varying float vFlap;

float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

/** Procedural soaring bird silhouette in the quad's local [-1, 1] space. */
float sdBird(vec2 p, float flap) {
  vec2 q = vec2(abs(p.x), p.y);

  // Two wings: tapered curves rising and falling with the wing beat.
  float d = 1e5;
  vec2 prev = vec2(0.0, 0.03);
  float prevR = 0.165;
  for (int i = 1; i <= 5; i++) {
    float s = float(i) / 5.0;
    vec2 cur = vec2(0.93 * s, 0.03 + 0.09 * s + 0.33 * flap * pow(s, 1.25));
    float curR = mix(0.165, 0.022, pow(s, 0.7));
    d = min(d, sdTaper(q, prev, cur, prevR, curR));
    prev = cur;
    prevR = curR;
  }

  // Body, head and tail.
  vec2 bp = (q - vec2(0.0, -0.03)) / vec2(0.135, 0.36);
  d = min(d, (length(bp) - 1.0) * 0.135);
  d = min(d, length(q - vec2(0.0, 0.35)) - 0.095);
  d = min(d, sdTaper(q, vec2(0.0, -0.32), vec2(0.0, -0.5), 0.07, 0.02));
  return d;
}

/** Four-pointed star sparkle in the quad's local [-1, 1] space. */
float sdSparkle(vec2 p) {
  vec2 q = abs(p);
  float d = length(p) - 0.15;
  // Long cardinal rays.
  d = min(d, sdTaper(q, vec2(0.0), vec2(0.88, 0.0), 0.13, 0.008));
  d = min(d, sdTaper(q, vec2(0.0), vec2(0.0, 0.88), 0.13, 0.008));
  // Shorter diagonal rays soften the sparkle.
  d = min(d, sdTaper(q, vec2(0.0), vec2(0.39, 0.39), 0.07, 0.0));
  return d;
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

/** Boxy little jeep in side profile, wheels down, nose toward +x. */
float sdJeep(vec2 p) {
  // Body tub, flat hood and upright grille.
  float d = sdRoundBox(p - vec2(-0.02, -0.08), vec2(0.62, 0.145), 0.055);
  d = min(d, sdRoundBox(p - vec2(0.41, 0.095), vec2(0.25, 0.115), 0.045));
  d = min(d, sdRoundBox(p - vec2(0.675, 0.015), vec2(0.035, 0.15), 0.025));
  // Bumpers front and rear.
  d = min(d, sdRoundBox(p - vec2(0.73, -0.2), vec2(0.055, 0.03), 0.02));
  d = min(d, sdRoundBox(p - vec2(-0.71, -0.2), vec2(0.05, 0.03), 0.02));
  // Fenders over both wheels.
  d = min(d, sdRoundBox(p - vec2(0.44, -0.11), vec2(0.22, 0.07), 0.055));
  d = min(d, sdRoundBox(p - vec2(-0.4, -0.11), vec2(0.24, 0.07), 0.055));
  // Slanted windshield and open roll-bar frame.
  d = min(d, sdTaper(p, vec2(0.17, 0.16), vec2(0.055, 0.47), 0.036, 0.03));
  d = min(d, sdTaper(p, vec2(-0.36, 0.0), vec2(-0.36, 0.43), 0.032, 0.032));
  d = min(d, sdTaper(p, vec2(-0.36, 0.43), vec2(0.055, 0.44), 0.028, 0.028));
  // Spare wheel bolted to the tail.
  float spare = length(p - vec2(-0.69, 0.09));
  d = min(d, max(spare - 0.155, -(spare - 0.06)));
  d = min(d, spare - 0.032);
  // Two wheels with hollow rims and hub caps.
  vec2 wr = vec2(-0.4, -0.36);
  vec2 wf = vec2(0.44, -0.36);
  float wrD = length(p - wr);
  float wfD = length(p - wf);
  float wheels = min(wrD, wfD);
  d = min(d, max(wheels - 0.255, -(wheels - 0.088)));
  d = min(d, wheels - 0.042);
  return d;
}

void main() {
  // Single-channel alpha atlas (R8): the glyph coverage lives in the red channel.
  float glyph = texture2D(uAtlas, vUv).r;
  float wordA = glyph * vWordAlpha;

  float flightShape = 0.0;
  vec3 flightCol = vFlightColor;
  if (vFlightAlpha > 0.002) {
    if (uJeeps > 0.5) {
      float d = sdJeep(vQuad);
      flightShape = smoothstep(0.032, -0.032, d);
      // Warm headlamp at the grille and a tiny red tail lamp.
      float lamp = smoothstep(0.13, 0.02, length(vQuad - vec2(0.66, 0.1)));
      float tail = smoothstep(0.085, 0.015, length(vQuad - vec2(-0.62, -0.1)));
      flightCol += vec3(1.0, 0.86, 0.55) * lamp * 0.8 + vec3(1.0, 0.22, 0.12) * tail * 0.4;
    } else if (uStars > 0.5) {
      float d = sdSparkle(vQuad);
      float body = smoothstep(0.035, -0.035, d);
      // A soft halo around the sparkle so small stars still feel luminous.
      float halo = pow(max(1.0 - length(vQuad), 0.0), 2.4) * 0.22;
      flightShape = clamp(body + halo * (1.0 - body), 0.0, 1.0);
    } else {
      float d = sdBird(vQuad, vFlap);
      flightShape = smoothstep(0.04, -0.04, d);
    }
  }
  float flightA = flightShape * vFlightAlpha;

  float alpha = wordA + flightA;
  if (alpha < 0.035) discard;

  vec3 col = (vWordColor * wordA + flightCol * flightA) / max(alpha, 0.0001);
  // HDR linear output. Bloom and ACES tone mapping are applied by the composer.
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
}
`;

/**
 * Pollen motes floating between the inscriptions. They are purely additive
 * light; the flower itself is made exclusively from text.
 */
export const pollenVertexShader = /* glsl */ `
precision highp float;

uniform float uTime;
uniform float uReveal;
uniform float uPixelRatio;

attribute float aSize;
attribute float aPhase;
attribute float aSpeed;
attribute float aRadius;
attribute vec3 aColor;
attribute float aOpacity;

varying vec3 vColor;
varying float vAlpha;

void main() {
  float angle = aPhase * 6.2831853 + uTime * aSpeed * 0.16;
  float radius = aRadius * (1.0 + 0.06 * sin(uTime * 0.33 + aPhase * 9.0));
  vec3 p = position;
  p.x += cos(angle) * radius * 0.22 + sin(uTime * 0.21 + aPhase * 21.0) * 0.07;
  p.z += sin(angle) * radius * 0.22 + cos(uTime * 0.19 + aPhase * 17.0) * 0.07;
  p.y += sin(uTime * 0.27 + aPhase * 13.0) * 0.16 + mod(uTime * aSpeed * 0.035 + aPhase, 1.0) * 0.12;

  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float twinkle = 0.55 + 0.45 * sin(uTime * (0.8 + aSpeed * 0.6) + aPhase * 31.0);
  gl_PointSize = aSize * uPixelRatio * (10.0 / max(1.0, -mvPosition.z)) * (0.82 + 0.32 * twinkle);

  vColor = aColor;
  vAlpha = aOpacity * twinkle * uReveal;
}
`;

export const pollenFragmentShader = /* glsl */ `
precision highp float;

varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float core = smoothstep(0.5, 0.0, d);
  float hot = pow(core, 5.0);
  float alpha = (core * core * 0.5 + hot * 0.8) * vAlpha;
  gl_FragColor = vec4(vColor * (0.8 + hot * 1.9), alpha);
}
`;
