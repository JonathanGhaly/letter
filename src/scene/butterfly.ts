import * as THREE from 'three';
import { PETAL_M, TAU } from './constants';
import { smoothstep } from './math';

export interface ButterflyHandle {
  group: THREE.Group;
  trailPoints: THREE.Points;
  update: (
    seconds: number,
    phase: number,
    bloomOverride: number | null,
    pixelRatio: number,
  ) => void;
  setHdrScale: (hdrScale: number) => void;
  setKindMode: (isKind: boolean) => void;
  dispose: () => void;
}

/**
 * Builds a smooth sculpted forewing or hindwing mesh with UV metadata
 * (u = normalized span from hinge 0..1, v = normalized chord 0..1).
 */
function buildWingHalfGeometry(side: -1 | 1): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const parts: number[] = []; // 0 = forewing, 1 = hindwing
  const sides: number[] = [];
  const indices: number[] = [];

  const appendShape = (
    part: 0 | 1,
    rows: number,
    cols: number,
    evalPoint: (u: number, v: number) => [number, number, number],
  ) => {
    const baseVertex = positions.length / 3;
    for (let r = 0; r <= rows; r++) {
      const u = r / rows;
      for (let c = 0; c <= cols; c++) {
        const v = c / cols;
        const [x, y, z] = evalPoint(u, v);
        positions.push(x * side, y, z);
        normals.push(0, 0, 1);
        uvs.push(u, v);
        parts.push(part);
        sides.push(side);
      }
    }
    const stride = cols + 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = baseVertex + r * stride + c;
        const b = a + 1;
        const d = a + stride;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }
  };

  // Forewing: dramatic sweeping Blue Morpho teardrop rising toward upper outer apex
  appendShape(0, 18, 14, (u, v) => {
    const span = 0.012 + Math.pow(u, 0.92) * 0.215;
    // Leading edge sweeps gracefully forward-upward
    const yLead = 0.02 + Math.sin(u * Math.PI * 0.68) * 0.145 + u * 0.04;
    // Trailing edge curves softly inward toward the waist
    const yTrail = -0.022 + Math.pow(u, 1.35) * 0.055 - Math.sin(u * Math.PI) * 0.048;
    // Rounded wingtip taper at outer edge
    const tipPinch = Math.pow(1.0 - Math.pow(u, 3.8), 0.38);
    const yMid = (yLead + yTrail) * 0.5;
    const halfH = Math.max(0.002, (yLead - yTrail) * 0.5 * tipPinch);
    const y = yMid + (v - 0.5) * 2.0 * halfH;
    // Subtle organic camber so wings catch light softly
    const z = Math.sin(u * Math.PI) * 0.012 + Math.sin(v * Math.PI) * 0.006;
    return [span, y, z];
  });

  // Hindwing: rounded scalloped lower wing hugging the forewing
  appendShape(1, 16, 12, (u, v) => {
    const span = 0.01 + Math.pow(u, 0.95) * 0.155;
    const yLead = -0.008 + Math.sin(u * Math.PI * 0.78) * 0.022;
    const yTrail = -0.068 - Math.sin(u * Math.PI * 0.85) * 0.118;
    const scallop = 1.0 + 0.035 * Math.sin(v * Math.PI * 5.0) * smoothstep(0.55, 1.0, u);
    const tipPinch = Math.pow(1.0 - Math.pow(u, 2.9), 0.42);
    const yMid = (yLead + yTrail) * 0.5;
    const halfH = Math.max(0.002, (yLead - yTrail) * 0.5 * tipPinch * scallop);
    const y = yMid + (v - 0.5) * 2.0 * halfH;
    const z = -0.004 + Math.sin(u * Math.PI) * 0.008 + Math.sin(v * Math.PI) * 0.004;
    return [span, y, z];
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(parts, 1));
  geo.setAttribute('aSide', new THREE.Float32BufferAttribute(sides, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildBodyAndAntennaeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Slender sculpted body (thorax + abdomen)
  const bodyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.055, 0.01),
    new THREE.Vector3(0, 0.015, 0.014),
    new THREE.Vector3(0, -0.035, 0.01),
    new THREE.Vector3(0, -0.105, -0.002),
  ]);
  parts.push(new THREE.TubeGeometry(bodyCurve, 12, 0.011, 8, false));

  // Delicate curled antennae on left & right
  for (const s of [-1, 1]) {
    const antCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.006, 0.055, 0.012),
      new THREE.Vector3(s * 0.028, 0.095, 0.024),
      new THREE.Vector3(s * 0.054, 0.132, 0.026),
      new THREE.Vector3(s * 0.068, 0.145, 0.018),
    ]);
    parts.push(new THREE.TubeGeometry(antCurve, 10, 0.0028, 6, false));

    const club = new THREE.SphereGeometry(0.0052, 8, 8);
    club.translate(s * 0.068, 0.145, 0.018);
    parts.push(club);
  }

  // Merge geometries cleanly
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of parts) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const idx = new Uint16Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of parts) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      pos[(vOffset + i) * 3] = p.getX(i);
      pos[(vOffset + i) * 3 + 1] = p.getY(i);
      pos[(vOffset + i) * 3 + 2] = p.getZ(i);
      uv[(vOffset + i) * 2] = 0.0;
      uv[(vOffset + i) * 2 + 1] = 0.5;
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) {
        idx[iOffset + i] = g.index.getX(i) + vOffset;
      }
      iOffset += g.index.count;
    } else {
      for (let i = 0; i < p.count; i++) {
        idx[iOffset + i] = vOffset + i;
      }
      iOffset += p.count;
    }
    vOffset += p.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  return merged;
}

function buildTrailGeometry(count = 44): THREE.BufferGeometry {
  const positions = new Float32Array(count * 3);
  const meta = new Float32Array(count * 3); // x=offset, y=phaseShift, z=size
  for (let i = 0; i < count; i++) {
    const t = i / count;
    positions[i * 3] = 0;
    positions[i * 3 + 1] = 0;
    positions[i * 3 + 2] = 0;
    meta[i * 3] = t;
    meta[i * 3 + 1] = (i * 2.39996) % TAU;
    meta[i * 3 + 2] = 0.5 + 0.5 * Math.sin(i * 1.73);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 3));
  return geo;
}

function evalFlightPosition(t: number, out: THREE.Vector3): THREE.Vector3 {
  // Smooth figure-8 hovering arc directly above the upper blooming lily (center ~ (0.03, 0.30, 0))
  const w = t * 0.58;
  const x = 0.03 + 0.24 * Math.sin(w) + 0.05 * Math.sin(w * 2.1 + 0.7);
  const y = 0.56 + 0.085 * Math.sin(w * 2.0 + 0.35) + 0.025 * Math.cos(t * 2.3);
  const z = 0.24 + 0.14 * Math.cos(w) - 0.03 * Math.sin(w * 3.0);
  return out.set(x, y, z);
}

export function createButterfly(): ButterflyHandle {
  const group = new THREE.Group();
  group.frustumCulled = false;

  const wingGeo = buildWingHalfGeometry(1);
  const leftWingGeo = buildWingHalfGeometry(-1);
  const bodyGeo = buildBodyAndAntennaeGeometry();
  const trailGeo = buildTrailGeometry(44);

  const wingMat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uFlap: { value: 0.4 },
      uTime: { value: 0.0 },
      uFade: { value: 1.0 },
      uHdrScale: { value: 1.0 },
      uKindMode: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aPart;
      attribute float aSide;

      uniform float uFlap;
      uniform float uTime;

      varying vec2 vUv;
      varying float vPart;
      varying float vSide;
      varying float vFlex;

      void main() {
        vUv = uv;
        vPart = aPart;
        vSide = aSide;

        // Slight hindwing phase lag and outer wingtip aero flex for lifelike flight
        float partLag = aPart * 0.16;
        float flapAngle = uFlap - partLag * sin(uTime * 8.0);
        float flex = uv.x * uv.x * 0.24 * sin(uTime * 8.0 - 0.55);
        vFlex = flex;

        float angle = (flapAngle + flex) * aSide;
        float c = cos(angle);
        float s = sin(angle);

        vec3 p = position;
        float rx = p.x * c - p.z * s;
        float rz = p.x * s + p.z * c;
        p.x = rx;
        p.z = rz;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform float uFade;
      uniform float uHdrScale;
      uniform float uKindMode;

      varying vec2 vUv;
      varying float vPart;
      varying float vSide;
      varying float vFlex;

      void main() {
        if (uFade <= 0.01) discard;

        if (uKindMode > 0.5) {
          gl_FragColor = vec4(${((PETAL_M + 0.5) / 8.0).toFixed(4)}, 0.0, 0.0, 1.0);
          return;
        }

        float u = vUv.x; // 0 hinge -> 1 outer edge
        float v = vUv.y; // 0 trailing -> 1 leading

        // Iridescent Blue Morpho jewel gradient with warm rose-pearl edge shimmer
        vec3 deepIndigo = vec3(0.11, 0.22, 0.68);
        vec3 morphoBlue = vec3(0.18, 0.66, 1.05);
        vec3 electricCyan = vec3(0.55, 0.94, 1.15);
        vec3 pearlRose = vec3(1.08, 0.72, 0.96);

        float iridescence = 0.5 + 0.5 * sin(u * 6.5 - v * 3.0 + uTime * 2.4 + vFlex * 4.0);
        vec3 wingCol = mix(morphoBlue, electricCyan, smoothstep(0.1, 0.75, u) * iridescence);
        wingCol = mix(wingCol, deepIndigo, smoothstep(0.0, 0.22, 1.0 - u) * 0.45);
        // Subtle rose-lilac reflection tying the butterfly to the glowing pink lilies
        wingCol = mix(wingCol, pearlRose, 0.28 * smoothstep(0.45, 0.95, u) * (0.4 + 0.6 * sin(uTime * 1.9 + v * 4.0)));

        // Organic radial veins radiating out from the thorax hinge
        float veinFreq = mix(7.5, 6.0, vPart);
        float veinWave = abs(sin((v - 0.5) * 3.14159 * veinFreq + u * 1.6));
        float veinMask = pow(1.0 - veinWave, 10.0) * smoothstep(0.06, 0.2, u) * smoothstep(0.98, 0.68, u);
        wingCol = mix(wingCol, vec3(0.92, 0.98, 1.15), veinMask * 0.55);

        // Luminous velvety border rim
        float edgeDist = min(min(v, 1.0 - v), 1.0 - u);
        float borderBand = smoothstep(0.12, 0.0, edgeDist);
        float outerRim = smoothstep(0.04, 0.0, edgeDist);

        // Delicate pearl marginal spots dotted along the outer wing margin
        float spotU = smoothstep(0.76, 0.92, u) * smoothstep(1.0, 0.9, u);
        float spotV = pow(max(0.0, sin(v * 3.14159 * 6.0)), 14.0);
        float marginalSpots = spotU * spotV;

        wingCol = mix(wingCol, vec3(0.16, 0.14, 0.36), borderBand * 0.52);
        wingCol += vec3(0.75, 0.94, 1.18) * outerRim * 0.62;
        wingCol += vec3(1.15, 1.02, 1.12) * marginalSpots * 1.35;

        // Soft glowing wing hinge core
        float coreGlow = exp(-u * 6.0) * 0.65;
        wingCol += vec3(0.65, 0.9, 1.15) * coreGlow;

        float alpha = smoothstep(0.0, 0.04, u) * (0.72 + 0.28 * outerRim + marginalSpots * 0.5);
        gl_FragColor = vec4(wingCol * alpha * uFade * 0.92 * uHdrScale, 1.0);
      }
    `,
  });

  const bodyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uFade: { value: 1.0 },
      uHdrScale: { value: 1.0 },
      uKindMode: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uFade;
      uniform float uHdrScale;
      uniform float uKindMode;
      void main() {
        if (uFade <= 0.01) discard;
        if (uKindMode > 0.5) {
          gl_FragColor = vec4(${((PETAL_M + 0.5) / 8.0).toFixed(4)}, 0.0, 0.0, 1.0);
          return;
        }
        gl_FragColor = vec4(vec3(0.78, 0.9, 1.08) * 0.95 * uFade * uHdrScale, 1.0);
      }
    `,
  });

  const rightWingMesh = new THREE.Mesh(wingGeo, wingMat);
  const leftWingMesh = new THREE.Mesh(leftWingGeo, wingMat);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  rightWingMesh.frustumCulled = false;
  leftWingMesh.frustumCulled = false;
  bodyMesh.frustumCulled = false;
  group.add(rightWingMesh, leftWingMesh, bodyMesh);

  // Delicate luminous fairy-dust wing trail following the flight path
  const trailMat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0.0 },
      uFade: { value: 1.0 },
      uPixelRatio: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMeta; // x=age 0..1, y=phaseShift, z=size
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTwinkle;
      varying float vAge;

      void main() {
        float age = aMeta.x;
        float tw = 0.45 + 0.55 * sin(uTime * 4.5 + aMeta.y);
        vTwinkle = tw * (1.0 - age);
        vAge = age;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = clamp((5.5 + 9.0 * aMeta.z * (1.0 - age * 0.6)) * uPixelRatio / max(-mvPos.z * 0.35, 0.6), 2.5, 16.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uFade;
      varying float vTwinkle;
      varying float vAge;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 4.5);
        vec3 col = mix(vec3(0.58, 0.92, 1.15), vec3(1.0, 0.72, 0.92), vAge);
        gl_FragColor = vec4(col * core * vTwinkle * uFade * 0.85, core * vTwinkle * uFade);
      }
    `,
  });

  const trailPoints = new THREE.Points(trailGeo, trailMat);
  trailPoints.frustumCulled = false;

  const curPos = new THREE.Vector3();
  const nextPos = new THREE.Vector3();
  const tmpTrail = new THREE.Vector3();
  const vel = new THREE.Vector3();

  const update = (
    seconds: number,
    _phase: number,
    bloomOverride: number | null,
    pixelRatio: number,
  ) => {
    const fade =
      bloomOverride !== null ? 1.0 : smoothstep(1.5, 3.3, seconds);

    // Organic wing-flap cadence: gentle lively beats alternating with brief serene glides
    const glideEnvelope = 0.55 + 0.45 * Math.sin(seconds * 1.15);
    const flapWave = Math.sin(seconds * (7.2 + 1.6 * glideEnvelope));
    const flapAngle = 0.25 + flapWave * (0.42 + 0.38 * glideEnvelope);

    evalFlightPosition(seconds, curPos);
    evalFlightPosition(seconds + 0.08, nextPos);
    vel.subVectors(nextPos, curPos);

    group.position.copy(curPos);
    // Gentle 3D orientation facing toward the viewer with subtle banking into flight curves
    group.rotation.set(
      0.52 + 0.14 * Math.sin(seconds * 1.7),
      0.28 * Math.sin(seconds * 0.58) + Math.atan2(vel.x, 0.18) * 0.38,
      -vel.x * 1.6,
    );
    group.scale.setScalar(0.84 + 0.1 * Math.sin(seconds * 0.9));

    wingMat.uniforms.uFlap.value = flapAngle;
    wingMat.uniforms.uTime.value = seconds;
    wingMat.uniforms.uFade.value = fade;
    bodyMat.uniforms.uFade.value = fade;
    trailMat.uniforms.uTime.value = seconds;
    trailMat.uniforms.uFade.value = fade;
    trailMat.uniforms.uPixelRatio.value = pixelRatio;

    // Update trailing wing-dust sparkle coordinates softly behind flight path
    const posAttr = trailGeo.attributes.position as THREE.BufferAttribute;
    const metaAttr = trailGeo.attributes.aMeta as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const age = metaAttr.getX(i);
      const shift = metaAttr.getY(i);
      const pastT = seconds - age * 2.6;
      evalFlightPosition(pastT, tmpTrail);
      posAttr.setXYZ(
        i,
        tmpTrail.x + Math.sin(shift + seconds * 0.9) * 0.045 * age,
        tmpTrail.y - age * 0.065 + Math.cos(shift * 1.3 + seconds * 0.7) * 0.025 * age,
        tmpTrail.z + Math.cos(shift + seconds * 0.8) * 0.03 * age,
      );
    }
    posAttr.needsUpdate = true;
  };

  const setHdrScale = (hdrScale: number) => {
    wingMat.uniforms.uHdrScale.value = hdrScale;
    bodyMat.uniforms.uHdrScale.value = hdrScale;
  };

  const setKindMode = (isKind: boolean) => {
    const val = isKind ? 1.0 : 0.0;
    wingMat.uniforms.uKindMode.value = val;
    bodyMat.uniforms.uKindMode.value = val;
    const blend = isKind ? THREE.NoBlending : THREE.AdditiveBlending;
    wingMat.blending = blend;
    bodyMat.blending = blend;
  };

  const dispose = () => {
    wingGeo.dispose();
    leftWingGeo.dispose();
    bodyGeo.dispose();
    trailGeo.dispose();
    wingMat.dispose();
    bodyMat.dispose();
    trailMat.dispose();
  };

  return {
    group,
    trailPoints,
    update,
    setHdrScale,
    setKindMode,
    dispose,
  };
}
