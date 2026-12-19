import * as THREE from 'three';
import {
  ANTHER_LENGTH,
  ANTHER_M,
  ANTHER_RADIUS,
  BUD_AXIS,
  BUD_BASE,
  BUD_LENGTH,
  BUD_RADIUS,
  BUD_TWIST_DEG,
  FIBERS,
  FIBER_ROOT,
  FIBER_TARGETS,
  FIBER_TIMES,
  FIBER_WIDTH,
  FILAMENT_M,
  FILAMENT_REACH,
  FILAMENT_SPREAD,
  GLITTER,
  GLITTER_SPREAD,
  GREEN_M,
  GlowingPalette,
  LEAVES,
  LEAF_FOLD,
  LEAF_TIMES,
  LILIES,
  LilySpec,
  PETAL_CUP,
  PETAL_M,
  PETAL_RUFFLE,
  PETAL_WIDTH,
  PISTIL_M,
  PISTIL_REACH,
  SEED,
  SEPAL_WIDTH,
  SPARKLES,
  SPARKLE_TIMES,
  STEMS,
  STEM_DEPTH,
  STEM_TIMES,
  STIGMA_M,
  TAU,
} from './constants';
import {
  Mat3Rows,
  SeededRng,
  Vec3,
  applyFrame,
  bezier3,
  cross3,
  fbm,
  flowerFrame,
  mixRgb,
  normalize3,
  scaleRgb,
  smoothstep,
  spike,
  sub3,
  worldCoord,
} from './math';

export interface LilyGeometryBundle {
  spec: LilySpec;
  center: THREE.Vector3;
  frameMat3: THREE.Matrix3;
  offset: number;
  nodAxis: THREE.Vector3;
  petalGeo: THREE.BufferGeometry;
  filamentGeo: THREE.BufferGeometry;
  antherGeo: THREE.BufferGeometry;
  petalSparkleGeo: THREE.BufferGeometry;
}

export interface BudGeometryBundle {
  base: THREE.Vector3;
  offset: number;
  nodAxis: THREE.Vector3;
  geometry: THREE.BufferGeometry;
}

export interface GlowingSceneGeometry {
  pivot: THREE.Vector3;
  lilies: LilyGeometryBundle[];
  bud: BudGeometryBundle;
  greeneryGeo: THREE.BufferGeometry;
  glitterGeo: THREE.BufferGeometry;
  dispose: () => void;
}

function petalColorHdr(s: number, v: number, palette: GlowingPalette): [number, number, number] {
  const a = Math.abs(v);
  const deep =
    Math.exp(-Math.pow((a - 0.45) / 0.26, 2)) *
    smoothstep(0.12, 0.45, s) *
    smoothstep(1.0, 0.65, s);
  let col = mixRgb(palette.petalPink, palette.petalDeep, 0.75 * deep);
  const midrib = Math.exp(-Math.pow(v / 0.07, 2)) * smoothstep(0.95, 0.3, s);
  const throat = smoothstep(0.3, 0.04, s);
  const rim = Math.max(smoothstep(0.93, 1.0, a), smoothstep(0.96, 1.0, s));
  const signV = v > 0 ? 1 : v < 0 ? -1 : 0;
  const vein =
    spike(0.5 + 0.5 * Math.cos(Math.PI * 7 * v + 2.5 * s * signV), 12) *
    smoothstep(0.08, 0.3, s) *
    smoothstep(0.98, 0.7, s);

  col = mixRgb(col, palette.petalMidrib, Math.max(0.6 * midrib, 0.7 * vein));
  col = mixRgb(col, palette.petalThroat, throat);
  col = mixRgb(col, palette.petalRim, rim);

  // Calibrated translucent glass radiance matching Python's additive sheet stacking
  const light =
    0.53 * (0.75 + 0.5 * smoothstep(0.2, 0.9, a)) +
    1.0 * rim +
    0.5 * midrib +
    0.3 * throat +
    0.45 * vein;
  return [(col[0] / 255) * light, (col[1] / 255) * light, (col[2] / 255) * light];
}

function buildTubeArrays(
  path: readonly Vec3[],
  radii: readonly number[],
  around: number,
  colorHdr: readonly [number, number, number],
  uValues: readonly number[],
  start: number,
  length: number,
  posOut: number[],
  nrmOut: number[],
  colOut: number[],
  metaOut: number[],
  idxOut: number[],
): void {
  const n = path.length;
  const baseVert = posOut.length / 3;

  for (let i = 0; i < n; i++) {
    const prev = path[Math.max(0, i - 1)];
    const next = path[Math.min(n - 1, i + 1)];
    const tangent = normalize3(sub3(next, prev));
    const ref: Vec3 = Math.abs(tangent[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    const side = normalize3(cross3(tangent, ref));
    const up = cross3(tangent, side);
    const r = radii[i];
    const u = uValues[i];

    for (let j = 0; j < around; j++) {
      const a = (TAU * j) / around;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = ca * side[0] + sa * up[0];
      const ny = ca * side[1] + sa * up[1];
      const nz = ca * side[2] + sa * up[2];
      posOut.push(path[i][0] + r * nx, path[i][1] + r * ny, path[i][2] + r * nz);
      nrmOut.push(nx, ny, nz);
      colOut.push(colorHdr[0], colorHdr[1], colorHdr[2]);
      metaOut.push(u, start, length);
    }
  }

  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < around; j++) {
      const jNext = (j + 1) % around;
      const i00 = baseVert + i * around + j;
      const i01 = baseVert + i * around + jNext;
      const i10 = baseVert + (i + 1) * around + j;
      const i11 = baseVert + (i + 1) * around + jNext;
      idxOut.push(i00, i10, i01, i01, i10, i11);
    }
  }
}

function buildSingleLily(
  spec: LilySpec,
  lilyIndex: number,
  palette: GlowingPalette,
  rng: SeededRng,
): LilyGeometryBundle {
  const centerArr = worldCoord(spec.x, spec.y, spec.z);
  const center = new THREE.Vector3(centerArr[0], centerArr[1], centerArr[2]);
  const f: Mat3Rows = flowerFrame(spec.axis, (spec.spinDeg * Math.PI) / 180);
  const frameMat3 = new THREE.Matrix3();
  frameMat3.set(
    f[0][0], f[1][0], f[2][0],
    f[0][1], f[1][1], f[2][1],
    f[0][2], f[1][2], f[2][2],
  );

  const offset = rng.uniform(0, TAU);
  const nodAxis = new THREE.Vector3(Math.cos(offset), 0, Math.sin(offset));

  // 1. Six glass petals (3 wider inner petals + 3 narrower outer sepals)
  const ns = 64;
  const nv = 24;
  const dummyPos: number[] = [];
  const petalParams: number[] = []; // (s, across, lift, phi)
  const petalMeta: number[] = []; // (kind, shimmer, v, 0)
  const colors: number[] = [];
  const indices: number[] = [];

  // Also store candidate petal vertices to pin sparkles onto!
  const sparkCandidates: Array<{
    s: number;
    across: number;
    lift: number;
    phi: number;
    kind: number;
  }> = [];

  let vCount = 0;
  for (let k = 0; k < 6; k++) {
    const kind = k % 2;
    const width = kind === 1 ? SEPAL_WIDTH : PETAL_WIDTH;
    const wavePhase = rng.uniform(0, TAU);
    const phi = (TAU * k) / 6 + rng.uniform(-0.06, 0.06);
    const base = vCount;

    for (let i = 0; i < ns; i++) {
      const s = i / (ns - 1);
      const shape = Math.pow(Math.max(Math.sin(Math.PI * Math.pow(0.07 + 0.93 * s, 0.95)), 0), 0.8);

      for (let j = 0; j < nv; j++) {
        const v = -1 + (2 * j) / (nv - 1);
        const signV = v > 0 ? 1 : v < 0 ? -1 : 0;
        const wave = 17 * s + wavePhase + 1.2 * signV;
        let lift =
          (PETAL_CUP * v * v - 0.055 * Math.exp(-Math.pow(v / 0.16, 2))) *
          shape *
          (width / 0.29);
        lift += PETAL_RUFFLE * Math.sin(wave) * Math.pow(Math.abs(v), 2.5) * shape;
        const across = v * shape * width;
        const shimmer = fbm(s * 5.0 + 3.1 * k, v * 2.2 + 7.0 * k, 3, 50 + k);
        const col = petalColorHdr(s, v, palette);

        dummyPos.push(0, 0, 0);
        petalParams.push(s, across, lift, phi);
        petalMeta.push(kind, shimmer, v, 0);
        colors.push(col[0], col[1], col[2]);

        if (s > 0.12 && s < 0.98) {
          sparkCandidates.push({ s, across, lift, phi, kind });
        }
        vCount++;
      }
    }

    for (let i = 0; i < ns - 1; i++) {
      for (let j = 0; j < nv - 1; j++) {
        const i00 = base + i * nv + j;
        const i01 = base + i * nv + (j + 1);
        const i10 = base + (i + 1) * nv + j;
        const i11 = base + (i + 1) * nv + (j + 1);
        indices.push(i00, i10, i01, i01, i10, i11);
      }
    }
  }

  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.Float32BufferAttribute(dummyPos, 3));
  petalGeo.setAttribute('aPetalParams', new THREE.Float32BufferAttribute(petalParams, 4));
  petalGeo.setAttribute('aPetalMeta', new THREE.Float32BufferAttribute(petalMeta, 4));
  petalGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  petalGeo.setIndex(indices);
  petalGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2.5);

  // 2. Petal-anchored sparkles (300 total split across lilies just like Python)
  const sparkCount = lilyIndex === 0 ? SPARKLES : Math.round(SPARKLES * 0.55);
  const spPos = new Float32Array(sparkCount * 3);
  const spParams = new Float32Array(sparkCount * 4);
  const spMeta = new Float32Array(sparkCount * 4); // (kind, rate, offset, start)

  for (let i = 0; i < sparkCount; i++) {
    const pick = sparkCandidates[rng.int(0, sparkCandidates.length)];
    spPos[i * 3] = 0;
    spPos[i * 3 + 1] = 0;
    spPos[i * 3 + 2] = 0;
    spParams[i * 4] = pick.s;
    spParams[i * 4 + 1] = pick.across;
    spParams[i * 4 + 2] = pick.lift;
    spParams[i * 4 + 3] = pick.phi;
    spMeta[i * 4] = pick.kind;
    spMeta[i * 4 + 1] = rng.int(1, 4);
    spMeta[i * 4 + 2] = rng.uniform(0, TAU);
    spMeta[i * 4 + 3] = rng.uniform(SPARKLE_TIMES[0], SPARKLE_TIMES[1]);
  }

  const petalSparkleGeo = new THREE.BufferGeometry();
  petalSparkleGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  petalSparkleGeo.setAttribute('aPetalParams', new THREE.BufferAttribute(spParams, 4));
  petalSparkleGeo.setAttribute('aSparkMeta', new THREE.BufferAttribute(spMeta, 4));
  petalSparkleGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2.5);

  // 3. Glowing Filaments + Central Pistil (additive) AND Solid-shaded Anthers + 3-Lobed Stigma
  // Convert stamenAxis into lily local frame matching Python `normalize(self.frame @ stamen_axis)`
  const sa = spec.stamenAxis;
  const up = normalize3([
    f[0][0] * sa[0] + f[0][1] * sa[1] + f[0][2] * sa[2],
    f[1][0] * sa[0] + f[1][1] * sa[1] + f[1][2] * sa[2],
    f[2][0] * sa[0] + f[2][1] * sa[1] + f[2][2] * sa[2],
  ]);
  const side = normalize3(cross3(up, [0, 0, 1]));
  const ahead = cross3(up, side);

  const filPos: number[] = [];
  const filNrm: number[] = [];
  const filCol: number[] = [];
  const filMeta: number[] = [];
  const filIdx: number[] = [];

  const antPos: number[] = [];
  const antNrm: number[] = [];
  const antColDark: number[] = [];
  const antColBright: number[] = [];
  const antKind: number[] = [];
  const antIdx: number[] = [];

  const [antherDark, antherBright] = palette.antherColors[spec.antherVariant];

  for (let k = 0; k < 7; k++) {
    const isPistil = k === 6;
    const angle = (TAU * (k + 0.5)) / 6 + rng.uniform(-0.15, 0.15);
    const ca = Math.cos(angle);
    const sa2 = Math.sin(angle);
    const out: Vec3 = [
      ca * side[0] + sa2 * ahead[0],
      ca * side[1] + sa2 * ahead[1],
      ca * side[2] + sa2 * ahead[2],
    ];
    const reach = isPistil ? PISTIL_REACH : FILAMENT_REACH * rng.uniform(0.92, 1.05);
    const spread = isPistil ? 0.1 : FILAMENT_SPREAD * rng.uniform(0.85, 1.1);

    const path = bezier3(
      [
        [up[0] * 0.05, up[1] * 0.05, up[2] * 0.05],
        [
          up[0] * reach * 0.4 + out[0] * 0.17 * spread,
          up[1] * reach * 0.4 + out[1] * 0.17 * spread,
          up[2] * reach * 0.4 + out[2] * 0.17 * spread,
        ],
        [
          up[0] * reach * 0.8 + out[0] * 0.38 * spread,
          up[1] * reach * 0.8 + out[1] * 0.38 * spread,
          up[2] * reach * 0.8 + out[2] * 0.38 * spread,
        ],
        [
          up[0] * reach + out[0] * spread,
          up[1] * reach + out[1] * spread,
          up[2] * reach + out[2] * spread,
        ],
      ],
      28,
    );

    const radii = path.map((_, idx) => {
      const t = idx / (path.length - 1);
      return isPistil ? 0.014 + 0.006 * t : 0.011 - 0.003 * t;
    });
    const uVals = path.map((_, idx) => idx / (path.length - 1));
    const baseRgb = isPistil ? palette.pistil : palette.filament;
    const hdrCol: [number, number, number] = [
      (baseRgb[0] / 255) * 1.15,
      (baseRgb[1] / 255) * 1.15,
      (baseRgb[2] / 255) * 1.15,
    ];
    buildTubeArrays(path, radii, 8, hdrCol, uVals, 0, 1, filPos, filNrm, filCol, filMeta, filIdx);

    const tip = path[path.length - 1];
    if (isPistil) {
      // Sculpted 3-lobed stigma
      const lat = 10;
      const lon = 18;
      const baseV = antPos.length / 3;
      for (let i = 0; i < lat; i++) {
        const theta = (Math.PI * (i + 0.5)) / lat;
        const st = Math.sin(theta);
        const ct = Math.cos(theta);
        for (let j = 0; j < lon; j++) {
          const ph = (TAU * j) / lon;
          const bx = st * Math.cos(ph);
          const by = ct;
          const bz = st * Math.sin(ph);
          const lobes = 1.0 + 0.22 * Math.cos(3 * Math.atan2(bz, bx));
          antPos.push(
            tip[0] + bx * 0.044 * lobes,
            tip[1] + by * 0.03 * lobes,
            tip[2] + bz * 0.044 * lobes,
          );
          antNrm.push(bx, by, bz);
          antColDark.push(
            (palette.stigma[0] / 255) * 0.55,
            (palette.stigma[1] / 255) * 0.55,
            (palette.stigma[2] / 255) * 0.55,
          );
          antColBright.push(palette.stigma[0] / 255, palette.stigma[1] / 255, palette.stigma[2] / 255);
          antKind.push(STIGMA_M);
        }
      }
      for (let i = 0; i < lat - 1; i++) {
        for (let j = 0; j < lon; j++) {
          const jNext = (j + 1) % lon;
          const i00 = baseV + i * lon + j;
          const i01 = baseV + i * lon + jNext;
          const i10 = baseV + (i + 1) * lon + j;
          const i11 = baseV + (i + 1) * lon + jNext;
          antIdx.push(i00, i10, i01, i01, i10, i11);
        }
      }
    } else {
      // Sculpted curved anther bar
      const tang = normalize3(sub3(path[path.length - 1], path[path.length - 5]));
      const segs = 14;
      const around = 10;
      const barPath: Vec3[] = [];
      const barRadii: number[] = [];
      for (let m = 0; m < segs; m++) {
        const along = -1 + (2 * m) / (segs - 1);
        barPath.push([
          tip[0] + 0.5 * ANTHER_LENGTH * along * tang[0] + 0.015 * along * along * out[0],
          tip[1] + 0.5 * ANTHER_LENGTH * along * tang[1] + 0.015 * along * along * out[1],
          tip[2] + 0.5 * ANTHER_LENGTH * along * tang[2] + 0.015 * along * along * out[2],
        ]);
        barRadii.push(ANTHER_RADIUS * 1.15 * Math.sqrt(Math.max(1.15 - along * along, 0.05)));
      }
      const baseV = antPos.length / 3;
      for (let i = 0; i < segs; i++) {
        const prev = barPath[Math.max(0, i - 1)];
        const next = barPath[Math.min(segs - 1, i + 1)];
        const tDir = normalize3(sub3(next, prev));
        const ref: Vec3 = Math.abs(tDir[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
        const sDir = normalize3(cross3(tDir, ref));
        const uDir = cross3(tDir, sDir);
        const r = barRadii[i];
        for (let j = 0; j < around; j++) {
          const a = (TAU * j) / around;
          const nx = Math.cos(a) * sDir[0] + Math.sin(a) * uDir[0];
          const ny = Math.cos(a) * sDir[1] + Math.sin(a) * uDir[1];
          const nz = Math.cos(a) * sDir[2] + Math.sin(a) * uDir[2];
          antPos.push(barPath[i][0] + r * nx, barPath[i][1] + r * ny, barPath[i][2] + r * nz);
          antNrm.push(nx, ny, nz);
          antColDark.push(antherDark[0] / 255, antherDark[1] / 255, antherDark[2] / 255);
          antColBright.push(antherBright[0] / 255, antherBright[1] / 255, antherBright[2] / 255);
          antKind.push(ANTHER_M);
        }
      }
      for (let i = 0; i < segs - 1; i++) {
        for (let j = 0; j < around; j++) {
          const jNext = (j + 1) % around;
          const i00 = baseV + i * around + j;
          const i01 = baseV + i * around + jNext;
          const i10 = baseV + (i + 1) * around + j;
          const i11 = baseV + (i + 1) * around + jNext;
          antIdx.push(i00, i10, i01, i01, i10, i11);
        }
      }
    }
  }

  const filamentGeo = new THREE.BufferGeometry();
  filamentGeo.setAttribute('position', new THREE.Float32BufferAttribute(filPos, 3));
  filamentGeo.setAttribute('normal', new THREE.Float32BufferAttribute(filNrm, 3));
  filamentGeo.setAttribute('color', new THREE.Float32BufferAttribute(filCol, 3));
  filamentGeo.setAttribute('aMeta', new THREE.Float32BufferAttribute(filMeta, 3));
  filamentGeo.setIndex(filIdx);

  const antherGeo = new THREE.BufferGeometry();
  antherGeo.setAttribute('position', new THREE.Float32BufferAttribute(antPos, 3));
  antherGeo.setAttribute('normal', new THREE.Float32BufferAttribute(antNrm, 3));
  antherGeo.setAttribute('aColDark', new THREE.Float32BufferAttribute(antColDark, 3));
  antherGeo.setAttribute('aColBright', new THREE.Float32BufferAttribute(antColBright, 3));
  antherGeo.setAttribute('aKind', new THREE.Float32BufferAttribute(antKind, 1));
  antherGeo.setIndex(antIdx);

  return {
    spec,
    center,
    frameMat3,
    offset,
    nodAxis,
    petalGeo,
    filamentGeo,
    antherGeo,
    petalSparkleGeo,
  };
}

function buildBud(palette: GlowingPalette, rng: SeededRng): BudGeometryBundle {
  const baseArr = worldCoord(BUD_BASE[0], BUD_BASE[1], BUD_BASE[2]);
  const base = new THREE.Vector3(baseArr[0], baseArr[1], baseArr[2]);
  const frame = flowerFrame(BUD_AXIS, 0.0);
  const offset = rng.uniform(0, TAU);
  const nodAxis = new THREE.Vector3(Math.cos(offset), 0, Math.sin(offset));

  const rows = 54;
  const cols = 48;
  const pos: number[] = [];
  const col: number[] = [];
  const sAttr: number[] = [];
  const idx: number[] = [];

  const twistRad = (BUD_TWIST_DEG * Math.PI) / 180;

  for (let i = 0; i < rows; i++) {
    const s = i / (rows - 1);
    const sinBase = Math.pow(Math.max(Math.sin(Math.PI * Math.pow(s, 1.6)), 0), 0.7);
    for (let j = 0; j < cols; j++) {
      const a = (TAU * j) / cols;
      const twist = a + twistRad * s;
      const lobes = 1.0 + 0.08 * Math.cos(3 * twist);
      const r = BUD_RADIUS * Math.max(sinBase * lobes, 0.14 * (1 - s));
      const local: Vec3 = [r * Math.cos(a), s * BUD_LENGTH, r * Math.sin(a)];
      const rotated = applyFrame(local, frame);

      const seam = Math.exp(-(1 + Math.cos(3 * twist)) / 0.05);
      let c = mixRgb(palette.budDeep, palette.budPink, smoothstep(0.25, 0.85, s));
      c = mixRgb(c, palette.petalRim, Math.max(seam, smoothstep(0.88, 1.0, s)));
      c = mixRgb(c, palette.stem, smoothstep(0.14, 0.03, s));
      const light = 0.62 * (1 + 1.4 * seam + 0.8 * smoothstep(0.86, 1.0, s));

      pos.push(rotated[0], rotated[1], rotated[2]);
      col.push((c[0] / 255) * light, (c[1] / 255) * light, (c[2] / 255) * light);
      sAttr.push(s);
    }
  }

  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < cols; j++) {
      const jNext = (j + 1) % cols;
      const i00 = i * cols + j;
      const i01 = i * cols + jNext;
      const i10 = (i + 1) * cols + j;
      const i11 = (i + 1) * cols + jNext;
      idx.push(i00, i10, i01, i01, i10, i11);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.setAttribute('aS', new THREE.Float32BufferAttribute(sAttr, 1));
  geometry.setIndex(idx);

  return { base, offset, nodAxis, geometry };
}

function buildGreenery(palette: GlowingPalette, rng: SeededRng): THREE.BufferGeometry {
  const pos: number[] = [];
  const nrm: number[] = [];
  const col: number[] = [];
  const meta: number[] = []; // (u, start, length)
  const idx: number[] = [];

  // 1. Three curved translucent stems
  const stemColor: [number, number, number] = [
    (palette.stem[0] / 255) * 0.42,
    (palette.stem[1] / 255) * 0.42,
    (palette.stem[2] / 255) * 0.42,
  ];
  for (const st of STEMS) {
    const pts = st.points.map(([x, y]) => worldCoord(x, y, STEM_DEPTH)) as [
      Vec3,
      Vec3,
      Vec3,
      Vec3,
    ];
    const path = bezier3(pts, 72);
    const radii = path.map(() => st.radius);
    const uVals = path.map((_, i) => 1 - i / (path.length - 1)); // grows bottom-up
    buildTubeArrays(
      path,
      radii,
      10,
      stemColor,
      uVals,
      STEM_TIMES[0],
      STEM_TIMES[1] - STEM_TIMES[0],
      pos,
      nrm,
      col,
      meta,
      idx,
    );
  }

  // 2. Four twisted folded leaves with glowing rims & midribs
  for (const lf of LEAVES) {
    const n = 56;
    const m = 11;
    const pts = lf.points.map(([x, y]) => worldCoord(x, y, lf.depth)) as [
      Vec3,
      Vec3,
      Vec3,
      Vec3,
    ];
    const path = bezier3(pts, n);
    const baseVert = pos.length / 3;
    const twistRad = (lf.twistDeg * Math.PI) / 180;

    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      const prev = path[Math.max(0, i - 1)];
      const next = path[Math.min(n - 1, i + 1)];
      const tang = normalize3(sub3(next, prev));
      const side0 = normalize3(cross3(tang, [0, 0, 1]));
      const norm0 = cross3(tang, side0);
      const turn = twistRad * s;
      const ct = Math.cos(turn);
      const st = Math.sin(turn);
      const side: Vec3 = [
        ct * side0[0] + st * norm0[0],
        ct * side0[1] + st * norm0[1],
        ct * side0[2] + st * norm0[2],
      ];
      const norm: Vec3 = [
        ct * norm0[0] - st * side0[0],
        ct * norm0[1] - st * side0[1],
        ct * norm0[2] - st * side0[2],
      ];
      const halfW = lf.width * Math.pow(Math.max(Math.sin(Math.PI * Math.pow(s, 0.8)), 0), 0.7);

      for (let j = 0; j < m; j++) {
        const v = -1 + (2 * j) / (m - 1);
        const across = v * halfW;
        const fold = LEAF_FOLD * Math.abs(across);
        pos.push(
          path[i][0] + across * side[0] + fold * norm[0],
          path[i][1] + across * side[1] + fold * norm[1],
          path[i][2] + across * side[2] + fold * norm[2],
        );
        nrm.push(norm[0], norm[1], norm[2]);

        const rim = smoothstep(0.7, 1.0, Math.abs(v));
        const mid = Math.exp(-Math.pow(v / 0.12, 2));
        const c = mixRgb(palette.leaf, palette.leafRim, rim);
        const light = 0.55 * (1 + 1.6 * rim + 0.6 * mid);
        col.push((c[0] / 255) * light, (c[1] / 255) * light, (c[2] / 255) * light);
        meta.push(s, LEAF_TIMES[0], LEAF_TIMES[1] - LEAF_TIMES[0]);
      }
    }

    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < m - 1; j++) {
        const i00 = baseVert + i * m + j;
        const i01 = baseVert + i * m + (j + 1);
        const i10 = baseVert + (i + 1) * m + j;
        const i11 = baseVert + (i + 1) * m + (j + 1);
        idx.push(i00, i10, i01, i01, i10, i11);
      }
    }
  }

  // 3. 120 glowing botanical energy fibers fanning from root
  const fiberChances = [0.35, 0.3, 0.2, 0.15];
  for (let fIdx = 0; fIdx < FIBERS; fIdx++) {
    const segs = 46;
    const baseTarget = FIBER_TARGETS[fIdx % FIBER_TARGETS.length];
    const target: [number, number] = [
      baseTarget[0] + rng.normal(0, 0.035),
      baseTarget[1] + rng.normal(0, 0.035),
    ];
    const root: [number, number] = [FIBER_ROOT[0] + rng.normal(0, 0.018), FIBER_ROOT[1]];
    const lift: [number, number] = [rng.normal(0, 0.05), -rng.uniform(0.25, 0.5)];
    const bend: [number, number] = [rng.normal(0, 0.1), rng.uniform(0.08, 0.3)];
    const depth = rng.uniform(-0.06, 0.06);

    const path = bezier3(
      [
        worldCoord(root[0], root[1], depth),
        worldCoord(root[0] + lift[0], root[1] + lift[1], depth),
        worldCoord(target[0] + bend[0], target[1] + bend[1], depth),
        worldCoord(target[0], target[1], depth),
      ],
      segs,
    );

    const waveAmp = rng.uniform(0.008, 0.035);
    const waveFreq = rng.uniform(1.0, 2.6);
    const wavePhase = rng.uniform(0, TAU);
    const baseStrength = 0.52 * Math.pow(rng.uniform(0.15, 1.0), 1.6);
    const fColRgb = palette.fiberColors[rng.choiceWeighted(fiberChances)];
    const fStart = rng.uniform(FIBER_TIMES[0][0], FIBER_TIMES[0][1]);
    const fLen = rng.uniform(FIBER_TIMES[1][0], FIBER_TIMES[1][1]);

    // Apply sinusoidal wave offset perpendicular to XY tangent
    const waved: Vec3[] = new Array(segs);
    for (let i = 0; i < segs; i++) {
      const u = i / (segs - 1);
      const prev = path[Math.max(0, i - 1)];
      const next = path[Math.min(segs - 1, i + 1)];
      const tang = normalize3(sub3(next, prev));
      const ax = -tang[1];
      const ay = tang[0];
      const w = waveAmp * Math.sin(TAU * waveFreq * u + wavePhase) * Math.sin(Math.PI * u);
      waved[i] = [path[i][0] + ax * w, path[i][1] + ay * w, path[i][2]];
    }

    // Build delicate ribbon strip (2 vertices per segment)
    const baseVert = pos.length / 3;
    const halfW = FIBER_WIDTH * 0.55;
    for (let i = 0; i < segs; i++) {
      const u = i / (segs - 1);
      const prev = waved[Math.max(0, i - 1)];
      const next = waved[Math.min(segs - 1, i + 1)];
      const tang = normalize3(sub3(next, prev));
      const ax = -tang[1] * halfW;
      const ay = tang[0] * halfW;
      const strength = baseStrength * smoothstep(1.0, 0.75, u) * smoothstep(0.0, 0.1, u);
      const r = (fColRgb[0] / 255) * strength;
      const g = (fColRgb[1] / 255) * strength;
      const b = (fColRgb[2] / 255) * strength;

      pos.push(waved[i][0] - ax, waved[i][1] - ay, waved[i][2]);
      pos.push(waved[i][0] + ax, waved[i][1] + ay, waved[i][2]);
      nrm.push(0, 0, 1, 0, 0, 1);
      col.push(r, g, b, r, g, b);
      meta.push(u, fStart, fLen, u, fStart, fLen);
    }

    for (let i = 0; i < segs - 1; i++) {
      const i00 = baseVert + i * 2;
      const i01 = baseVert + i * 2 + 1;
      const i10 = baseVert + (i + 1) * 2;
      const i11 = baseVert + (i + 1) * 2 + 1;
      idx.push(i00, i10, i01, i01, i10, i11);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aMeta', new THREE.Float32BufferAttribute(meta, 3));
  geo.setIndex(idx);
  return geo;
}

function buildAmbientGlitter(
  homes: readonly THREE.Vector3[],
  seed = SEED + 7,
): THREE.BufferGeometry {
  const rng = new SeededRng(seed);
  const pos = new Float32Array(GLITTER * 3);
  const meta = new Float32Array(GLITTER * 3); // (rate, offset, start)

  for (let i = 0; i < GLITTER; i++) {
    const h = homes[rng.int(0, homes.length)];
    pos[i * 3] = h.x + rng.normal(0, GLITTER_SPREAD) * 1.0;
    pos[i * 3 + 1] = h.y + rng.normal(0, GLITTER_SPREAD) * 1.2;
    pos[i * 3 + 2] = h.z + rng.normal(0, GLITTER_SPREAD) * 0.3;
    meta[i * 3] = rng.int(1, 4);
    meta[i * 3 + 1] = rng.uniform(0, TAU);
    meta[i * 3 + 2] = rng.uniform(SPARKLE_TIMES[0], SPARKLE_TIMES[1]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSparkMeta', new THREE.BufferAttribute(meta, 3));
  return geo;
}

export function buildGlowingSceneGeometry(palette: GlowingPalette): GlowingSceneGeometry {
  const rng = new SeededRng(SEED);
  const pivotArr = worldCoord(FIBER_ROOT[0], FIBER_ROOT[1], 0);
  const pivot = new THREE.Vector3(pivotArr[0], pivotArr[1], pivotArr[2]);

  const lilies = LILIES.map((spec, idx) => buildSingleLily(spec, idx, palette, rng));
  const bud = buildBud(palette, rng);
  const greeneryGeo = buildGreenery(palette, rng);
  const glitterGeo = buildAmbientGlitter([...lilies.map((l) => l.center), bud.base], SEED + 7);

  // Silence unused import lint cleanly
  void PETAL_M;
  void GREEN_M;
  void FILAMENT_M;
  void PISTIL_M;
  void scaleRgb;

  return {
    pivot,
    lilies,
    bud,
    greeneryGeo,
    glitterGeo,
    dispose() {
      for (const l of lilies) {
        l.petalGeo.dispose();
        l.filamentGeo.dispose();
        l.antherGeo.dispose();
        l.petalSparkleGeo.dispose();
      }
      bud.geometry.dispose();
      greeneryGeo.dispose();
      glitterGeo.dispose();
    },
  };
}
