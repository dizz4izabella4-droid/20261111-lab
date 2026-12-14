// Analytic sky dome with Rayleigh/Mie scattering, sun disk, cirrus layer,
// high-altitude space darkening (6-15 km), and optional horizon cards / ridgeline (G14).

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}
`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uFogColor;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform vec2 uWind;
uniform float uTime;
uniform float uCamY;
uniform float uAltKm;
uniform float uCirrus;
varying vec3 vDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float hash31(vec3 p) {
  p = fract(p * vec3(443.897, 441.423, 437.195));
  p += dot(p, p.yzx + 19.19);
  return fract((p.x + p.y) * p.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 v = normalize(vDir);
  vec3 s = normalize(uSunDir);
  float mu = dot(v, s);

  // Altitude darkening toward space (6 km -> 15 km, for ocean climb in 70)
  float altK = smoothstep(6.0, 15.0, uAltKm);
  vec3 spaceCol = vec3(0.008, 0.016, 0.039); // #02040A

  // Rayleigh gradient
  float elev = max(v.y, 0.0);
  float hPow = pow(1.0 - elev, 3.0);
  vec3 sky = mix(uZenith, uHorizon, hPow);
  float spaceMix = altK * (1.0 - 0.6 * (1.0 - elev));
  sky = mix(sky, spaceCol, clamp(spaceMix, 0.0, 1.0));

  // Below horizon: exact match to stage fog colour
  float below = smoothstep(0.02, -0.02, v.y);
  vec3 horizonFog = mix(uFogColor, spaceCol, altK * 0.4);
  sky = mix(sky, horizonFog, below);

  // Mie halo + solar disk
  float aboveMask = smoothstep(-0.04, 0.02, v.y);
  float mie = min(4.0, 0.02 / pow(max(0.0001, 1.0001 - mu), 1.2));
  sky += uSunColor * mie * aboveMask * (1.0 - altK * 0.35);

  // cos(0.53 deg) = 0.9999572, cos(0.45 deg) = 0.9999692
  float disk = smoothstep(0.9999572, 0.9999692, mu) * 40.0;
  sky += uSunColor * disk * aboveMask;

  // Procedural cirrus layer on y = 9000 m
  if (v.y > 0.02 && uCirrus > 0.001 && altK < 0.99) {
    float t = (9000.0 - uCamY) / v.y;
    if (t > 0.0 && t < 160000.0) {
      vec2 cp = v.xz * t * 0.00008 + uWind * uTime * 0.0004;
      float n = fbm(cp * vec2(1.0, 1.8));
      float streak = smoothstep(0.46, 0.82, n);
      float cAlpha = 0.35 * smoothstep(0.02, 0.2, v.y) * (1.0 - altK) * uCirrus * streak;
      vec3 cCol = mix(vec3(0.92, 0.95, 1.0), uSunColor, clamp(pow(max(mu, 0.0), 4.0) * 0.65, 0.0, 1.0));
      sky = mix(sky, cCol, clamp(cAlpha, 0.0, 0.55));
    }
  }

  // High-altitude stars (fade in 6..15 km)
  if (altK > 0.01 && v.y > 0.0) {
    vec3 cell = floor(v * 380.0);
    float rnd = hash31(cell);
    if (rnd > 0.994) {
      vec3 ctr = normalize(cell + 0.5);
      float d = length(v - ctr) * 380.0;
      float star = smoothstep(0.35, 0.05, d) * (0.5 + 0.5 * fract(rnd * 97.3));
      sky += vec3(0.85, 0.92, 1.0) * star * altK * smoothstep(0.0, 0.25, v.y) * 1.8;
    }
  }

  // Dither to prevent 8-bit sky banding
  sky += (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(max(sky, vec3(0.0)), 1.0);
}
`;

const RIDGE_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vLocalDir;
void main() {
  vUv = uv;
  vLocalDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RIDGE_FRAG = /* glsl */ `
uniform vec3 uFogColor;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uSeed;
uniform float uRidgeAmp;
varying vec2 vUv;
varying vec3 vLocalDir;

float h1(float n) { return fract(sin(n * 127.1 + uSeed * 311.7) * 43758.5453); }
float n1(float x) {
  float i = floor(x);
  float f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(h1(i), h1(i + 1.0), f);
}
float ridge(float a) {
  float v = 0.0;
  v += 0.52 * (1.0 - abs(n1(a * 6.0) * 2.0 - 1.0));
  v += 0.28 * (1.0 - abs(n1(a * 13.0 + 7.3) * 2.0 - 1.0));
  v += 0.14 * (1.0 - abs(n1(a * 29.0 + 19.1) * 2.0 - 1.0));
  v += 0.06 * n1(a * 61.0 + 3.7);
  return v * uRidgeAmp;
}

void main() {
  float ang = vUv.x * 6.2831853;
  float h = 0.12 + ridge(ang);
  float alpha = smoothstep(h + 0.015, h - 0.015, vUv.y);
  if (alpha < 0.01) discard;
  float sunAmt = max(dot(normalize(vLocalDir), normalize(uSunDir)), 0.0);
  vec3 base = mix(uFogColor * 0.82, uFogColor, smoothstep(0.0, h, vUv.y));
  vec3 col = mix(base, uSunColor, pow(sunAmt, 6.0) * 0.28);
  gl_FragColor = vec4(col, alpha * 0.92);
}
`;

function toColor(THREE, v, fallback) {
  if (v && v.isColor) return v.clone();
  return new THREE.Color(v != null ? v : fallback);
}

function toDir(THREE, v) {
  if (v && v.isVector3) return v.clone().normalize();
  if (Array.isArray(v) && v.length >= 3) return new THREE.Vector3(v[0], v[1], v[2]).normalize();
  return new THREE.Vector3(0.55, 0.42, -0.72).normalize();
}

/**
 * Create analytic sky dome + optional horizon cards (or procedural ridgeline fallback).
 */
export function createSky(THREE, o = {}) {
  const far = o.far ?? 14000;
  const fogColor = o.fogU ? o.fogU.fogColor.value : toColor(THREE, o.fogColor ?? o.horizon, 0xC8DDEE);
  const sunColor = o.fogU ? o.fogU.sunColor.value : toColor(THREE, o.sunColor, 0xFDEFDA);
  const sunDir = o.fogU ? o.fogU.sunDir.value.clone() : toDir(THREE, o.sunDir);
  const wind = Array.isArray(o.wind) ? o.wind : [18, 6];

  const uniforms = {
    uZenith: { value: toColor(THREE, o.zenith, 0x1D4C72) },
    uHorizon: { value: toColor(THREE, o.horizon, 0xC8DDEE) },
    uFogColor: { value: fogColor },
    uSunColor: { value: sunColor },
    uSunDir: { value: sunDir },
    uWind: { value: new THREE.Vector2(wind[0], wind[1]) },
    uTime: { value: 0 },
    uCamY: { value: 0 },
    uAltKm: { value: 0 },
    uCirrus: { value: o.cirrus ?? 1.0 },
  };

  const geo = new THREE.SphereGeometry(far * 0.9, 32, 20);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  // Optional horizon ring: textured cards if provided, otherwise procedural ridgeline cylinder
  const horizonGroup = new THREE.Group();
  horizonGroup.renderOrder = -9;
  const disposables = [geo, mat];

  const cardTexList = Array.isArray(o.horizonCards) ? o.horizonCards.filter(Boolean) : [];
  const ringR = far * 0.8;
  const ringH = far * 0.16;

  if (cardTexList.length > 0) {
    const count = Math.max(8, Math.min(16, o.horizonCount ?? 12));
    const cardW = (2 * Math.PI * ringR) / count * 1.08;
    const qGeo = new THREE.PlaneGeometry(cardW, ringH);
    disposables.push(qGeo);
    const mats = cardTexList.map((tx) => {
      const m = new THREE.MeshBasicMaterial({
        map: tx,
        color: fogColor,
        transparent: true,
        depthWrite: false,
        fog: false,
      });
      disposables.push(m);
      return m;
    });
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const quad = new THREE.Mesh(qGeo, mats[i % mats.length]);
      quad.position.set(Math.sin(a) * ringR, ringH * 0.28, -Math.cos(a) * ringR);
      quad.rotation.y = -a;
      quad.renderOrder = -9;
      quad.frustumCulled = false;
      horizonGroup.add(quad);
    }
  } else if (o.horizon !== false && o.ridgeline !== false) {
    const rGeo = new THREE.CylinderGeometry(ringR, ringR, ringH, 64, 1, true);
    rGeo.translate(0, ringH * 0.22, 0);
    const rMat = new THREE.ShaderMaterial({
      uniforms: {
        uFogColor: { value: fogColor },
        uSunColor: { value: sunColor },
        uSunDir: { value: sunDir },
        uSeed: { value: o.ridgeSeed ?? 1.7 },
        uRidgeAmp: { value: o.ridgeAmp ?? 0.55 },
      },
      vertexShader: RIDGE_VERT,
      fragmentShader: RIDGE_FRAG,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    const rMesh = new THREE.Mesh(rGeo, rMat);
    rMesh.renderOrder = -9;
    rMesh.frustumCulled = false;
    horizonGroup.add(rMesh);
    disposables.push(rGeo, rMat);
  }

  mesh.add(horizonGroup);

  let curFar = far;

  return {
    mesh,
    horizonGroup,
    uniforms,
    update(dt, camPos, newSunDir) {
      uniforms.uTime.value += dt;
      if (camPos) {
        mesh.position.copy(camPos);
        uniforms.uCamY.value = camPos.y;
        // Keep horizon ring level near terrain horizon rather than lifting with camera
        horizonGroup.position.set(0, -camPos.y * 0.85, 0);
      }
      if (newSunDir) {
        sunDir.copy(newSunDir).normalize();
      }
    },
    setAltitudeKm(km) {
      uniforms.uAltKm.value = Math.max(0, km || 0);
    },
    setFar(nextFar) {
      if (!nextFar || nextFar === curFar) return;
      const s = nextFar / far;
      mesh.scale.setScalar(s);
      curFar = nextFar;
    },
    dispose() {
      for (let i = 0; i < disposables.length; i++) disposables[i].dispose();
    },
  };
}
