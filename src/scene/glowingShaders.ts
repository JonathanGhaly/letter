import * as THREE from 'three';
import {
  CAUSTIC,
  FILL_HEAD,
  GlowingPalette,
  HALF,
  INTRO_SECONDS,
  KIND_GLOW,
  LIGHT_DIR,
  PETAL_M,
  RAMPS,
  SMOKE_TIMES,
  TAU,
} from './constants';

const GLSL_NOISE_FBM = /* glsl */ `
  float vNoise(vec2 p, float seed) {
    vec2 i = floor(p);
    vec2 f = p - i;
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = fract(sin(dot(i + vec2(0.0, 0.0), vec2(127.1, 311.7)) + seed * 74.7) * 43758.5453);
    float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)) + seed * 74.7) * 43758.5453);
    float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)) + seed * 74.7) * 43758.5453);
    float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7)) + seed * 74.7) * 43758.5453);
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm3(vec2 p, float seed) {
    float total = 0.0;
    float amp = 0.5;
    float norm = 0.0;
    for (int k = 0; k < 3; k++) {
      total += amp * vNoise(p, seed + float(k));
      norm += amp;
      p = p * 2.03 + vec2(1.7, 9.2);
      amp *= 0.5;
    }
    return total / norm;
  }

  float fbm4(vec2 p, float seed) {
    float total = 0.0;
    float amp = 0.5;
    float norm = 0.0;
    for (int k = 0; k < 4; k++) {
      total += amp * vNoise(p, seed + float(k));
      norm += amp;
      p = p * 2.03 + vec2(1.7, 9.2);
      amp *= 0.5;
    }
    return total / norm;
  }

  float fbm5(vec2 p, float seed) {
    float total = 0.0;
    float amp = 0.5;
    float norm = 0.0;
    for (int k = 0; k < 5; k++) {
      total += amp * vNoise(p, seed + float(k));
      norm += amp;
      p = p * 2.03 + vec2(1.7, 9.2);
      amp *= 0.5;
    }
    return total / norm;
  }
`;

const GLSL_LILY_CURVE = /* glsl */ `
  float sample6(float u, float k0, float k1, float k2, float k3, float k4, float k5) {
    float x = clamp(u, 0.0, 1.0) * 5.0;
    if (x < 1.0) return mix(k0, k1, x);
    if (x < 2.0) return mix(k1, k2, x - 1.0);
    if (x < 3.0) return mix(k2, k3, x - 2.0);
    if (x < 4.0) return mix(k3, k4, x - 3.0);
    return mix(k4, k5, x - 4.0);
  }

  float evalLilyTheta(float u, float kind, float bloom) {
    float closed = sample6(u, 24.0, 14.0, 4.0, -4.0, -10.0, -15.0);
    float openP = sample6(u, 24.0, 44.0, 64.0, 84.0, 106.0, 132.0);
    float openS = sample6(u, 28.0, 50.0, 70.0, 92.0, 116.0, 142.0);
    float opened = mix(openP, openS, step(0.5, kind));
    return radians(closed + (opened - closed) * bloom);
  }

  vec3 evalLilyLocal(vec4 params, float kind, float bloom, float size) {
    float s = params.x;
    float acrossRaw = params.y;
    float lift = params.z;
    float phi = params.w;

    const int STEPS = 20;
    float ds = s / float(STEPS);
    float r = 0.05;
    float h = 0.0;
    for (int k = 0; k < STEPS; k++) {
      float u = (float(k) + 0.5) * ds;
      float th = evalLilyTheta(u, kind, bloom);
      r += sin(th) * ds;
      h += cos(th) * ds;
    }
    float thEnd = evalLilyTheta(s, kind, bloom);
    float radial = r - lift * cos(thEnd);
    float height = h + lift * sin(thEnd);
    float across = acrossRaw * (0.55 + 0.45 * bloom);
    float cp = cos(phi);
    float sp = sin(phi);
    return vec3(radial * cp - across * sp, height, radial * sp + across * cp) * size;
  }
`;

export function createSmokeMaterial(palette: GlowingPalette): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uSeconds: { value: 0.0 },
      uPhase: { value: 0.0 },
      uAspect: { value: 1.0 },
      uAuraTex: { value: null },
      uSmokeIntensity: { value: 1.0 },
      uHdrScale: { value: 1.0 },
      uCopper: {
        value: new THREE.Vector3(
          palette.smokeCopper[0] / 255,
          palette.smokeCopper[1] / 255,
          palette.smokeCopper[2] / 255,
        ),
      },
      uRose: {
        value: new THREE.Vector3(
          palette.smokeRose[0] / 255,
          palette.smokeRose[1] / 255,
          palette.smokeRose[2] / 255,
        ),
      },
      uCrest: {
        value: new THREE.Vector3(
          palette.smokeCrest[0] / 255,
          palette.smokeCrest[1] / 255,
          palette.smokeCrest[2] / 255,
        ),
      },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uSeconds;
      uniform float uPhase;
      uniform float uAspect;
      uniform sampler2D uAuraTex;
      uniform float uSmokeIntensity;
      uniform float uHdrScale;
      uniform vec3 uCopper;
      uniform vec3 uRose;
      uniform vec3 uCrest;

      varying vec2 vUv;

      ${GLSL_NOISE_FBM}

      void main() {
        if (uSmokeIntensity <= 0.001) {
          gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
          return;
        }

        // Map screen UV into portrait coordinate space (y in [0, 2*HALF] top-to-bottom, x centered at 0.5)
        float fullH = ${(HALF * 2.0).toFixed(6)};
        float y = (1.0 - vUv.y) * fullH;
        float xSpan = fullH * uAspect;
        float x = 0.5 + (vUv.x - 0.5) * xSpan;

        float w1 = fbm4(vec2(x * 1.6, y * 1.6), 21.0);
        float w2 = fbm4(vec2(x * 1.6 + 5.2, y * 1.6 + 1.3), 23.0);
        float n0 = fbm5(vec2(x * 1.8 + 1.4 * w1, y * 0.7 + 1.2 * w2), 25.0);
        float n1 = fbm4(vec2(x * 2.4 + 1.6 * w2, y * 0.55 - 0.8 * w1), 29.0);
        float q1 = fbm3(vec2(x * 2.0, y * 2.0), 31.0) - 0.5;
        float q2 = fbm3(vec2(x * 2.0 + 3.3, y * 2.0), 37.0) - 0.5;
        float r0 = fbm3(vec2(x * 3.0 + 2.0 * w2, y * 2.4), 45.0);
        float r1 = fbm3(vec2(x * 3.6, y * 3.0 + 2.0 * w1), 47.0);

        float density = smoothstep(0.18, 0.58, fbm4(vec2(x * 1.1 + 0.6 * w1, y * 0.8), 41.0));
        float auraSample = texture2D(uAuraTex, vUv).r;
        // Soft fallback radial aura around the central portrait column so widescreen edges stay ethereal
        float sideFade = smoothstep(1.35, 0.35, abs(x - 0.5));
        float aura = max(auraSample, 0.22 * sideFade * smoothstep(1.90, 0.65, y));
        float envelope = 1.8 * pow(max(aura, 0.0), 0.8) * smoothstep(1.95, 1.40, y)
                       + 0.40 * smoothstep(0.50, 0.0, y) * (0.45 + 0.55 * sideFade);

        float c = cos(uPhase);
        float s = sin(uPhase);
        float a = ${TAU.toFixed(6)} * 4.0 * n0 + 1.2 * (q1 * c + q2 * s) - uPhase;
        float b = ${TAU.toFixed(6)} * 12.0 * n1 + 0.8 * (q2 * c - q1 * s) - 2.0 * uPhase;
        float gateA = smoothstep(0.25, 0.95, 0.5 + 0.5 * cos(${TAU.toFixed(6)} * 2.0 * r0 + uPhase));
        float gateB = smoothstep(0.25, 0.95, 0.5 + 0.5 * cos(${TAU.toFixed(6)} * 2.0 * r1 - uPhase));

        float wave = 0.5 + 0.5 * cos(a);
        float veil = (0.5 + 0.5 * gateA) * smoothstep(0.50, 0.95, wave);
        float edge = (0.3 + 0.7 * gateA) * exp(-pow((wave - 0.55) / 0.07, 2.0));
        float cosB = 0.5 + 0.5 * cos(b);
        float wisp = (0.2 + 0.8 * veil) * gateB * pow(max(cosB, 0.0), 10.0);

        float strength = (430.0 / 255.0) * density * envelope * uSmokeIntensity
                       * (0.45 * veil + 0.90 * edge + 0.80 * wisp + 0.03);

        // Intro bottom-to-top smoke emergence
        float delay = ${SMOKE_TIMES[1].toFixed(3)} * clamp((fullH - y) / fullH, 0.0, 1.0);
        float introReveal = smoothstep(0.0, ${SMOKE_TIMES[2].toFixed(3)}, uSeconds - ${SMOKE_TIMES[0].toFixed(3)} - delay);
        strength *= introReveal;

        float tint = fbm3(vec2(x * 2.0 + 9.0, y * 2.0), 43.0);
        vec3 baseCol = mix(uCopper, uRose, smoothstep(0.35, 0.65, tint));
        vec3 crestDelta = uCrest - baseCol;
        vec3 rgbOut = (baseCol + crestDelta * min(0.8 * (edge + wisp), 0.6)) * strength;

        gl_FragColor = vec4(rgbOut * uHdrScale, 0.0);
      }
    `,
  });
}

export function createGlassLilyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uBloom: { value: 1.0 },
      uSize: { value: 0.52 },
      uFill: { value: 2.0 },
      uGlow: { value: 1.0 },
      uPhase: { value: 0.0 },
      uHdrScale: { value: 1.0 },
      uKindMode: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aPetalParams;
      attribute vec4 aPetalMeta;
      attribute vec3 color;

      uniform float uBloom;
      uniform float uSize;

      varying vec3 vColor;
      varying float vS;
      varying float vShimmer;

      ${GLSL_LILY_CURVE}

      void main() {
        vec3 localPos = evalLilyLocal(aPetalParams, aPetalMeta.x, uBloom, uSize);
        vColor = color;
        vS = aPetalParams.x;
        vShimmer = aPetalMeta.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(localPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uBloom;
      uniform float uFill;
      uniform float uGlow;
      uniform float uPhase;
      uniform float uHdrScale;
      uniform float uKindMode;

      varying vec3 vColor;
      varying float vS;
      varying float vShimmer;

      void main() {
        if (uFill <= 0.001) discard;

        float fillMask = 1.0;
        if (uFill < 1.6) {
          float front = smoothstep(vS, vS + 0.15, uFill);
          float pulse = ${FILL_HEAD.toFixed(2)} * exp(-pow((uFill - vS - 0.08) / 0.07, 2.0));
          fillMask = front + pulse;
          if (fillMask < 0.01) discard;
        }

        if (uKindMode > 0.5) {
          gl_FragColor = vec4(${((PETAL_M + 0.5) / 8.0).toFixed(4)}, 0.0, 0.0, 1.0);
          return;
        }

        float cWave = 0.5 + 0.5 * cos(${TAU.toFixed(6)} * 4.0 * vShimmer - uPhase);
        float caustic = 1.0 + ${CAUSTIC.toFixed(2)} * pow(max(cWave, 0.0), 10.0);
        float intensity = uGlow * (0.30 + 0.70 * uBloom * uBloom) * caustic * fillMask * 0.72;
        gl_FragColor = vec4(vColor * intensity * uHdrScale, 1.0);
      }
    `,
  });
}

export function createBudMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uFill: { value: 2.0 },
      uGlow: { value: 1.0 },
      uHdrScale: { value: 1.0 },
      uKindMode: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute float aS;
      varying vec3 vColor;
      varying float vS;
      void main() {
        vColor = color;
        vS = aS;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uFill;
      uniform float uGlow;
      uniform float uHdrScale;
      uniform float uKindMode;
      varying vec3 vColor;
      varying float vS;

      void main() {
        if (uFill <= 0.001) discard;
        float fillMask = 1.0;
        if (uFill < 1.5) {
          fillMask = smoothstep(vS, vS + 0.12, uFill)
                   + ${FILL_HEAD.toFixed(2)} * exp(-pow((uFill - vS - 0.06) / 0.06, 2.0));
          if (fillMask < 0.01) discard;
        }
        if (uKindMode > 0.5) {
          gl_FragColor = vec4(${((PETAL_M + 0.5) / 8.0).toFixed(4)}, 0.0, 0.0, 1.0);
          return;
        }
        gl_FragColor = vec4(vColor * uGlow * fillMask * 0.52 * uHdrScale, 1.0);
      }
    `,
  });
}

export function createGreeneryMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uSeconds: { value: 5.0 },
      uHdrScale: { value: 1.0 },
      uKindMode: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec3 aMeta; // x=u, y=start, z=length
      varying vec3 vColor;
      varying vec3 vMeta;
      void main() {
        vColor = color;
        vMeta = aMeta;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uSeconds;
      uniform float uHdrScale;
      uniform float uKindMode;
      varying vec3 vColor;
      varying vec3 vMeta;

      void main() {
        float mask = 1.0;
        if (uSeconds < ${INTRO_SECONDS.toFixed(2)}) {
          float front = (uSeconds - vMeta.y) / max(vMeta.z, 0.01) * 1.15;
          mask = smoothstep(vMeta.x, vMeta.x + 0.08, front)
               + ${(2.0 * FILL_HEAD).toFixed(2)} * exp(-pow((front - vMeta.x - 0.05) / 0.04, 2.0));
          if (mask < 0.01) discard;
        }
        if (uKindMode > 0.5) {
          gl_FragColor = vec4(${((2 + 0.5) / 8.0).toFixed(4)}, 0.0, 0.0, 1.0);
          return;
        }
        gl_FragColor = vec4(vColor * mask * 0.72 * uHdrScale, 1.0);
      }
    `,
  });
}

export function createFilamentMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uScale: { value: 0.5 },
      uStrength: { value: 1.0 },
      uHdrScale: { value: 1.0 },
      uKindMode: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      uniform float uScale;
      varying vec3 vColor;
      void main() {
        vColor = color;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position * uScale, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uStrength;
      uniform float uHdrScale;
      uniform float uKindMode;
      varying vec3 vColor;
      void main() {
        if (uStrength <= 0.01) discard;
        if (uKindMode > 0.5) {
          gl_FragColor = vec4(${((3 + 0.5) / 8.0).toFixed(4)}, 0.0, 0.0, 1.0);
          return;
        }
        gl_FragColor = vec4(vColor * uStrength * 0.58 * uHdrScale, 1.0);
      }
    `,
  });
}

export function createAntherMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: {
      uScale: { value: 0.5 },
      uFade: { value: 1.0 },
      uLightDir: { value: new THREE.Vector3(...LIGHT_DIR) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColDark;
      attribute vec3 aColBright;
      attribute float aKind;
      uniform float uScale;

      varying vec3 vWorldNormal;
      varying vec3 vColDark;
      varying vec3 vColBright;
      varying float vKind;

      void main() {
        vColDark = aColDark;
        vColBright = aColBright;
        vKind = aKind;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position * uScale, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uFade;
      uniform vec3 uLightDir;

      varying vec3 vWorldNormal;
      varying vec3 vColDark;
      varying vec3 vColBright;
      varying float vKind;

      void main() {
        if (uFade <= 0.01) discard;
        float ndl = clamp(dot(normalize(vWorldNormal), uLightDir), 0.0, 1.0);
        float shade = 0.25 + 0.75 * ndl;
        vec3 col = mix(vColDark, vColBright, shade);
        // Subtle warm lift so anthers pop cleanly against glowing rose petals
        col = min(col * 1.18, vec3(1.0));
        gl_FragColor = vec4(col, uFade * 0.90);
      }
    `,
  });
}

const SPARK_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uSparkColor;
  varying float vTwinkle;

  void main() {
    if (vTwinkle <= 0.05) discard;
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    float ax = abs(p.x);
    float ay = abs(p.y);
    // Crisp 4-point cross star matching Python _star() arm falloff
    float core = exp(-(ax * ax + ay * ay) * 14.0);
    float hArm = exp(-ay * 10.0) * max(1.0 - ax, 0.0) * 0.82;
    float vArm = exp(-ax * 10.0) * max(1.0 - ay, 0.0) * 0.82;
    float star = clamp(core + max(hArm, vArm), 0.0, 1.0);
    if (star < 0.04) discard;
    gl_FragColor = vec4(uSparkColor * star * vTwinkle, star * vTwinkle);
  }
`;

export function createPetalSparkleMaterial(palette: GlowingPalette): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uBloom: { value: 1.0 },
      uSize: { value: 0.52 },
      uSeconds: { value: 5.0 },
      uPhase: { value: 0.0 },
      uPixelRatio: { value: 1.0 },
      uSparkColor: {
        value: new THREE.Vector3(
          palette.spark[0] / 255,
          palette.spark[1] / 255,
          palette.spark[2] / 255,
        ),
      },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aPetalParams;
      attribute vec4 aSparkMeta; // x=kind, y=rate, z=offset, w=start

      uniform float uBloom;
      uniform float uSize;
      uniform float uSeconds;
      uniform float uPhase;
      uniform float uPixelRatio;

      varying float vTwinkle;

      ${GLSL_LILY_CURVE}

      void main() {
        float rate = aSparkMeta.y;
        float offset = aSparkMeta.z;
        float startT = aSparkMeta.w;
        float tw = smoothstep(0.60, 1.0, 0.5 + 0.5 * sin(rate * uPhase + offset));
        tw *= smoothstep(startT, startT + 0.30, uSeconds);
        vTwinkle = tw;

        if (tw <= 0.05) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          return;
        }

        vec3 localPos = evalLilyLocal(aPetalParams, aSparkMeta.x, uBloom, uSize);
        vec4 mvPos = modelViewMatrix * vec4(localPos, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = clamp((18.0 + 14.0 * tw) * uPixelRatio / max(-mvPos.z * 0.45, 0.5), 6.0, 28.0);
      }
    `,
    fragmentShader: SPARK_FRAGMENT,
  });
}

export function createGlitterMaterial(palette: GlowingPalette): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uSeconds: { value: 5.0 },
      uPhase: { value: 0.0 },
      uPixelRatio: { value: 1.0 },
      uSparkColor: {
        value: new THREE.Vector3(
          palette.spark[0] / 255,
          palette.spark[1] / 255,
          palette.spark[2] / 255,
        ),
      },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSparkMeta; // x=rate, y=offset, z=start

      uniform float uSeconds;
      uniform float uPhase;
      uniform float uPixelRatio;

      varying float vTwinkle;

      void main() {
        float rate = aSparkMeta.x;
        float offset = aSparkMeta.y;
        float startT = aSparkMeta.z;
        float tw = smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(rate * uPhase + offset));
        tw *= smoothstep(startT, startT + 0.30, uSeconds);
        vTwinkle = tw;

        if (tw <= 0.05) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          return;
        }

        vec3 drift = vec3(
          0.012 * sin(uPhase + offset),
          0.012 * cos(uPhase + 2.0 * offset),
          0.0
        );
        vec4 mvPos = modelViewMatrix * vec4(position + drift, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = clamp((16.0 + 13.0 * tw) * uPixelRatio / max(-mvPos.z * 0.45, 0.5), 5.0, 24.0);
      }
    `,
    fragmentShader: SPARK_FRAGMENT,
  });
}

export function createToneMapMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uHdrTex: { value: null },
      uKindTex: { value: null },
      uTexelSize: { value: new THREE.Vector2(1 / 1000, 1 / 1000) },
      uInvHdrScale: { value: 1.0 },
      uExposure: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uHdrTex;
      uniform sampler2D uKindTex;
      uniform vec2 uTexelSize;
      uniform float uInvHdrScale;
      uniform float uExposure;

      varying vec2 vUv;

      void main() {
        // Subtle 3x3 smoothing matching Python SMOOTHING = 0.6
        vec3 c0 = texture2D(uHdrTex, vUv).rgb;
        vec3 soft = c0
          + texture2D(uHdrTex, vUv + vec2(uTexelSize.x, 0.0)).rgb
          + texture2D(uHdrTex, vUv - vec2(uTexelSize.x, 0.0)).rgb
          + texture2D(uHdrTex, vUv + vec2(0.0, uTexelSize.y)).rgb
          + texture2D(uHdrTex, vUv - vec2(0.0, uTexelSize.y)).rgb
          + texture2D(uHdrTex, vUv + uTexelSize).rgb
          + texture2D(uHdrTex, vUv - uTexelSize).rgb
          + texture2D(uHdrTex, vUv + vec2(uTexelSize.x, -uTexelSize.y)).rgb
          + texture2D(uHdrTex, vUv + vec2(-uTexelSize.x, uTexelSize.y)).rgb;
        vec3 light = (c0 + 0.55 * (soft / 9.0 - c0)) * uInvHdrScale;

        // Exact Python filmic exponential tone() with WHITE_POINT=(520/255, 1800/255)
        float luma = dot(light, vec3(0.30, 0.59, 0.11));
        float shown = 1.0 - exp(-luma * uExposure);
        vec3 col = light * (shown / max(luma, 0.001));
        float whiteMix = 0.85 * smoothstep(520.0 / 255.0, 1800.0 / 255.0, luma);
        col = mix(col, vec3(shown), whiteMix);

        float kindVal = texture2D(uKindTex, vUv).r;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), kindVal);
      }
    `,
  });
}

export function createEmitExtractMaterial(palette: GlowingPalette): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTonedTex: { value: null },
      uSparkTex: { value: null },
      uNeonGlow: {
        value: new THREE.Vector3(
          palette.neonGlow[0] / 255,
          palette.neonGlow[1] / 255,
          palette.neonGlow[2] / 255,
        ),
      },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uTonedTex;
      uniform sampler2D uSparkTex;
      uniform vec3 uNeonGlow;
      varying vec2 vUv;

      void main() {
        vec4 toned = texture2D(uTonedTex, vUv);
        vec4 spark = texture2D(uSparkTex, vUv);
        vec3 col = max(toned.rgb, spark.rgb);
        float luma = dot(col, vec3(0.30, 0.59, 0.11));

        int kind = int(clamp(floor(toned.a * 8.0), 0.0, 7.0));
        if (spark.a > 0.25) kind = 6;

        float kGlow = ${KIND_GLOW[0].toFixed(2)};
        if (kind == 1) kGlow = ${KIND_GLOW[1].toFixed(2)};
        else if (kind == 2) kGlow = ${KIND_GLOW[2].toFixed(2)};
        else if (kind == 3) kGlow = ${KIND_GLOW[3].toFixed(2)};
        else if (kind == 4) kGlow = ${KIND_GLOW[4].toFixed(2)};
        else if (kind == 5) kGlow = ${KIND_GLOW[5].toFixed(2)};
        else if (kind == 6) kGlow = ${KIND_GLOW[6].toFixed(2)};
        else if (kind == 7) kGlow = ${KIND_GLOW[7].toFixed(2)};

        vec3 neon = mix(col, uNeonGlow * luma, 0.45);
        gl_FragColor = vec4(neon * kGlow, 1.0);
      }
    `,
  });
}

export function createSeparableBlurMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uInputTex: { value: null },
      uDirection: { value: new THREE.Vector2(1, 0) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uInputTex;
      uniform vec2 uDirection;
      varying vec2 vUv;

      void main() {
        // 9-tap wide Gaussian kernel for silky multi-scale neon halo
        vec3 sum = texture2D(uInputTex, vUv).rgb * 0.204164;
        sum += (texture2D(uInputTex, vUv + uDirection * 1.407333).rgb +
                texture2D(uInputTex, vUv - uDirection * 1.407333).rgb) * 0.304005;
        sum += (texture2D(uInputTex, vUv + uDirection * 3.294215).rgb +
                texture2D(uInputTex, vUv - uDirection * 3.294215).rgb) * 0.093913;
        gl_FragColor = vec4(sum, 1.0);
      }
    `,
  });
}

export interface AsciiGlowCompositePass {
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  material: THREE.ShaderMaterial;
  cellAspect: number;
  rebuildAtlas: () => void;
  setPalette: (palette: GlowingPalette) => void;
  dispose: () => void;
}

export function createAsciiGlowCompositePass(palette: GlowingPalette): AsciiGlowCompositePass {
  const charSet = new Set<string>([' ']);
  for (const ramp of RAMPS) {
    for (const ch of ramp) charSet.add(ch);
  }
  const chars = Array.from(charSet).sort();

  // Build 8x8 Ramp LUT DataTexture: row = kind (0..7), col = slot (0..7), R=glyphIdx, G=rampLen
  const lutData = new Uint8Array(8 * 8 * 4);
  for (let k = 0; k < RAMPS.length; k++) {
    const r = RAMPS[k];
    for (let c = 0; c < 8; c++) {
      const idx = (k * 8 + c) * 4;
      const ch = r[Math.min(c, r.length - 1)];
      lutData[idx] = chars.indexOf(ch);
      lutData[idx + 1] = r.length;
      lutData[idx + 2] = 0;
      lutData[idx + 3] = 255;
    }
  }
  const rampLut = new THREE.DataTexture(lutData, 8, 8, THREE.RGBAFormat);
  rampLut.minFilter = THREE.NearestFilter;
  rampLut.magFilter = THREE.NearestFilter;
  rampLut.generateMipmaps = false;
  rampLut.needsUpdate = true;

  const cellW = 40;
  const cellH = 62;
  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = cellW * chars.length;
  atlasCanvas.height = cellH;

  const paintAtlas = () => {
    const ctx = atlasCanvas.getContext('2d')!;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, atlasCanvas.width, atlasCanvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 48px "JetBrains Mono", Consolas, "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], i * cellW + cellW * 0.5, cellH * 0.53);
    }
  };
  paintAtlas();

  const glyphAtlas = new THREE.CanvasTexture(atlasCanvas);
  glyphAtlas.minFilter = THREE.LinearFilter;
  glyphAtlas.magFilter = THREE.LinearFilter;
  glyphAtlas.generateMipmaps = false;
  glyphAtlas.needsUpdate = true;

  const blankIdx = chars.indexOf(' ');

  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTonedTex: { value: null },
      uSparkTex: { value: null },
      uGlowTight: { value: null },
      uGlowMed: { value: null },
      uGlowWide: { value: null },
      uGlyphAtlas: { value: glyphAtlas },
      uRampLut: { value: rampLut },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uCellSize: { value: new THREE.Vector2(5, 8) },
      uCharCount: { value: chars.length },
      uBlankIdx: { value: blankIdx },
      uCellFill: { value: 0.45 },
      uBrightness: { value: 1.1 },
      uGlowIntensity: { value: 1.0 },
      uRenderMode: { value: 0 }, // 0=glass-ascii, 1=terminal, 2=luminous-3d
      uBgColor: {
        value: new THREE.Vector3(
          palette.background[0] / 255,
          palette.background[1] / 255,
          palette.background[2] / 255,
        ),
      },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform sampler2D uTonedTex;
      uniform sampler2D uSparkTex;
      uniform sampler2D uGlowTight;
      uniform sampler2D uGlowMed;
      uniform sampler2D uGlowWide;
      uniform sampler2D uGlyphAtlas;
      uniform sampler2D uRampLut;

      uniform vec2 uResolution;
      uniform vec2 uCellSize;
      uniform float uCharCount;
      uniform float uBlankIdx;
      uniform float uCellFill;
      uniform float uBrightness;
      uniform float uGlowIntensity;
      uniform int uRenderMode;
      uniform vec3 uBgColor;

      varying vec2 vUv;

      void main() {
        vec3 glow = (
          0.40 * texture2D(uGlowTight, vUv).rgb +
          0.36 * texture2D(uGlowMed, vUv).rgb +
          0.24 * texture2D(uGlowWide, vUv).rgb
        ) * uGlowIntensity;

        vec3 baseGlow = clamp(uBgColor + glow, 0.0, 1.0);

        // Mode 2: Smooth Luminous Glass 3D
        if (uRenderMode == 2) {
          vec3 toned = texture2D(uTonedTex, vUv).rgb;
          vec3 spark = texture2D(uSparkTex, vUv).rgb;
          vec3 sceneCol = clamp(max(toned, spark) * uBrightness, 0.0, 1.0);
          gl_FragColor = vec4(max(baseGlow, sceneCol), 1.0);
          return;
        }

        // Modes 0 (Glass ASCII) & 1 (Pure Terminal Glyphs)
        vec2 fragCoord = vUv * uResolution;
        vec2 cellIdx = floor(fragCoord / uCellSize);
        vec2 subUv = fract(fragCoord / uCellSize);
        vec2 cellUv = (cellIdx + 0.5) * uCellSize / uResolution;

        vec4 tonedSample = texture2D(uTonedTex, cellUv);
        vec4 sparkSample = texture2D(uSparkTex, cellUv);

        vec3 cellCol = clamp(max(tonedSample.rgb, sparkSample.rgb) * uBrightness, 0.0, 1.0);
        float light = dot(cellCol, vec3(0.30, 0.59, 0.11));

        if (light < 7.0 / 255.0) {
          gl_FragColor = vec4(uRenderMode == 1 ? uBgColor + glow * 0.25 : baseGlow, 1.0);
          return;
        }

        float kind = clamp(floor(tonedSample.a * 8.0), 0.0, 7.0);
        if (sparkSample.a > 0.25) kind = 6.0;

        vec4 meta = texture2D(uRampLut, vec2(0.5 / 8.0, (kind + 0.5) / 8.0));
        float rampLen = max(floor(meta.g * 255.0 + 0.5), 1.0);
        float slot = floor(clamp(light, 0.0, 0.999) * rampLen);

        vec4 entry = texture2D(uRampLut, vec2((slot + 0.5) / 8.0, (kind + 0.5) / 8.0));
        float glyphIdx = floor(entry.r * 255.0 + 0.5);

        float fill = (glyphIdx == uBlankIdx) ? 0.0 : (uRenderMode == 1 ? 0.06 : uCellFill);
        vec2 atlasUv = vec2((glyphIdx + subUv.x) / uCharCount, subUv.y);
        float ink = texture2D(uGlyphAtlas, atlasUv).r;
        float glyphShade = fill + (1.0 - fill) * ink;

        vec3 glyphRgb = cellCol * (uRenderMode == 1 ? 1.24 : 1.0) * glyphShade;
        vec3 bgLayer = (uRenderMode == 1) ? clamp(uBgColor + glow * 0.28, 0.0, 1.0) : baseGlow;

        // Exact BLEND_RGB_MAX composition over neon-pink glow halo
        gl_FragColor = vec4(max(bgLayer, clamp(glyphRgb, 0.0, 1.0)), 1.0);
      }
    `,
  });

  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quadMesh = new THREE.Mesh(quadGeo, material);
  const scene = new THREE.Scene();
  scene.add(quadMesh);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  return {
    scene,
    camera,
    material,
    cellAspect: cellW / cellH,
    rebuildAtlas() {
      paintAtlas();
      glyphAtlas.needsUpdate = true;
    },
    setPalette(p: GlowingPalette) {
      material.uniforms.uBgColor.value.set(
        p.background[0] / 255,
        p.background[1] / 255,
        p.background[2] / 255,
      );
    },
    dispose() {
      quadGeo.dispose();
      material.dispose();
      glyphAtlas.dispose();
      rampLut.dispose();
    },
  };
}
