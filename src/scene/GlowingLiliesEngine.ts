import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  BREATH,
  BUD_TIMES,
  GLOW_BREATH,
  HudTelemetry,
  INTRO_SECONDS,
  LOOP_SECONDS,
  NOD_DEG,
  PALETTES,
  PaletteId,
  ROLL_DEG,
  SWAY_DEG,
  StudioSettings,
  TAU,
} from './constants';
import { ButterflyHandle, createButterfly } from './butterfly';
import { GlowingSceneGeometry, buildGlowingSceneGeometry } from './glowingGeometry';
import {
  AsciiGlowCompositePass,
  createAntherMaterial,
  createAsciiGlowCompositePass,
  createBudMaterial,
  createEmitExtractMaterial,
  createFilamentMaterial,
  createGlassLilyMaterial,
  createGlitterMaterial,
  createGreeneryMaterial,
  createPetalSparkleMaterial,
  createSeparableBlurMaterial,
  createSmokeMaterial,
  createToneMapMaterial,
} from './glowingShaders';
import { clamp, smoothstep } from './math';

function isSoftwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function isTouchMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return /iPhone|iPad|iPod|Android|Mobile/i.test(ua) || window.innerWidth < 768;
}

export interface GlowingEngineCallbacks {
  onTelemetry: (telemetry: HudTelemetry) => void;
  onUserOrbitStart: () => void;
  onContextLost: (lost: boolean) => void;
}

interface LilyRenderNodes {
  petalMat: THREE.ShaderMaterial;
  filamentMat: THREE.ShaderMaterial;
  antherMat: THREE.ShaderMaterial;
  sparkleMat: THREE.ShaderMaterial;
  petalMesh: THREE.Mesh;
  filamentMesh: THREE.Mesh;
  antherMesh: THREE.Mesh;
  sparklePoints: THREE.Points;
}

export class GlowingLiliesEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: GlowingEngineCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly useHalfFloat: boolean;
  private readonly hdrScale: number;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;

  // Sub-scenes for clean multi-pass rendering
  private readonly hdrScene = new THREE.Scene();
  private readonly antherScene = new THREE.Scene();
  private readonly sparkScene = new THREE.Scene();
  private readonly quadScene = new THREE.Scene();
  private readonly quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quadMesh: THREE.Mesh;

  // Scene geometry & material handles
  private geoBundle: GlowingSceneGeometry;
  private readonly greeneryMat: THREE.ShaderMaterial;
  private readonly budMat: THREE.ShaderMaterial;
  private readonly glitterMat: THREE.ShaderMaterial;
  private readonly greeneryMesh: THREE.Mesh;
  private readonly budMesh: THREE.Mesh;
  private readonly glitterPoints: THREE.Points;
  private readonly lilyNodes: LilyRenderNodes[] = [];
  private readonly butterfly: ButterflyHandle;

  // Full-screen post-processing materials
  private readonly smokeMat: THREE.ShaderMaterial;
  private readonly toneMapMat: THREE.ShaderMaterial;
  private readonly emitMat: THREE.ShaderMaterial;
  private readonly blurMat: THREE.ShaderMaterial;
  private readonly compositePass: AsciiGlowCompositePass;

  // Render targets
  private hdrTarget!: THREE.WebGLRenderTarget;
  private kindTarget!: THREE.WebGLRenderTarget;
  private tonedTarget!: THREE.WebGLRenderTarget;
  private sparkTarget!: THREE.WebGLRenderTarget;
  private auraA!: THREE.WebGLRenderTarget;
  private auraB!: THREE.WebGLRenderTarget;
  private glowTightA!: THREE.WebGLRenderTarget;
  private glowTightB!: THREE.WebGLRenderTarget;
  private glowMedA!: THREE.WebGLRenderTarget;
  private glowMedB!: THREE.WebGLRenderTarget;
  private glowWideA!: THREE.WebGLRenderTarget;
  private glowWideB!: THREE.WebGLRenderTarget;

  private settings: StudioSettings;
  private currentPalette: PaletteId;
  private seconds = 0.0;
  private lastTimeMs = 0;
  private lastTelemetryMs = 0;
  private frameId = 0;
  private disposed = false;
  private contextLost = false;

  // Reusable math scratch (zero GC in render loop)
  private readonly _qRoll = new THREE.Quaternion();
  private readonly _qSway = new THREE.Quaternion();
  private readonly _qTurn = new THREE.Quaternion();
  private readonly _qNod = new THREE.Quaternion();
  private readonly _mTurn = new THREE.Matrix4();
  private readonly _mNod = new THREE.Matrix4();
  private readonly _mFrame = new THREE.Matrix4();
  private readonly _mTemp = new THREE.Matrix4();
  private readonly _vPos = new THREE.Vector3();
  private readonly _vZ = new THREE.Vector3(0, 0, 1);
  private readonly _vY = new THREE.Vector3(0, 1, 0);
  private readonly _desiredCamPos = new THREE.Vector3();
  private readonly _desiredTarget = new THREE.Vector3();

  private readonly handleResizeBound: () => void;
  private readonly handleContextLostBound: (e: Event) => void;
  private readonly handleContextRestoredBound: () => void;
  private readonly resizeObserver: ResizeObserver | null;

  constructor(
    container: HTMLElement,
    initialSettings: StudioSettings,
    callbacks: GlowingEngineCallbacks,
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.currentPalette = initialSettings.palette;
    this.callbacks = callbacks;

    const isMobile = isTouchMobileDevice();

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: isMobile ? 'default' : 'high-performance',
      preserveDrawingBuffer: false,
    });
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    this.isSoftwareGl = isSoftwareRenderer(gl);

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    const dpr = window.devicePixelRatio || 1;
    const maxPr = this.isSoftwareGl ? 1 : isMobile ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(dpr, maxPr));
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    const canFloat = Boolean(
      gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'),
    );
    const canFloatLinear = Boolean(
      gl.getExtension('OES_texture_half_float_linear') || gl.getExtension('OES_texture_float_linear'),
    );
    // Use 8-bit encoded HDR on mobile GPUs for broad iOS Safari / Android compatibility and lower RAM
    this.useHalfFloat = !isMobile && canFloat && canFloatLinear && !this.isSoftwareGl;
    // When falling back to 8-bit target, encode linear HDR [0..6] safely
    this.hdrScale = this.useHalfFloat ? 1.0 : 1.0 / 6.0;

    const { width, height } = this.measureSize();
    this.camera = new THREE.PerspectiveCamera(26.0, width / Math.max(height, 1), 0.1, 20.0);
    this.camera.position.set(0, 0, 4.05);
    this.camera.lookAt(0, 0, 0);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 1.25;
    this.controls.maxDistance = 8.5;
    this.controls.enablePan = true;
    this.controls.addEventListener('start', () => {
      if (this.settings.cameraMode !== 'orbit') {
        this.settings.cameraMode = 'orbit';
        this.callbacks.onUserOrbitStart();
      }
    });

    const palette = PALETTES[this.currentPalette];
    this.geoBundle = buildGlowingSceneGeometry(palette);

    // Build scene meshes
    this.greeneryMat = createGreeneryMaterial();
    this.greeneryMat.uniforms.uHdrScale.value = this.hdrScale;
    this.greeneryMesh = new THREE.Mesh(this.geoBundle.greeneryGeo, this.greeneryMat);
    this.greeneryMesh.matrixAutoUpdate = false;
    this.greeneryMesh.frustumCulled = false;
    this.hdrScene.add(this.greeneryMesh);

    this.budMat = createBudMaterial();
    this.budMat.uniforms.uHdrScale.value = this.hdrScale;
    this.budMesh = new THREE.Mesh(this.geoBundle.bud.geometry, this.budMat);
    this.budMesh.matrixAutoUpdate = false;
    this.budMesh.frustumCulled = false;
    this.hdrScene.add(this.budMesh);

    for (const lily of this.geoBundle.lilies) {
      const petalMat = createGlassLilyMaterial();
      petalMat.uniforms.uSize.value = lily.spec.size;
      petalMat.uniforms.uHdrScale.value = this.hdrScale;
      const petalMesh = new THREE.Mesh(lily.petalGeo, petalMat);
      petalMesh.matrixAutoUpdate = false;
      petalMesh.frustumCulled = false;
      this.hdrScene.add(petalMesh);

      const filamentMat = createFilamentMaterial();
      filamentMat.uniforms.uHdrScale.value = this.hdrScale;
      const filamentMesh = new THREE.Mesh(lily.filamentGeo, filamentMat);
      filamentMesh.matrixAutoUpdate = false;
      filamentMesh.frustumCulled = false;
      this.hdrScene.add(filamentMesh);

      const antherMat = createAntherMaterial();
      const antherMesh = new THREE.Mesh(lily.antherGeo, antherMat);
      antherMesh.matrixAutoUpdate = false;
      antherMesh.frustumCulled = false;
      this.antherScene.add(antherMesh);

      const sparkleMat = createPetalSparkleMaterial(palette);
      sparkleMat.uniforms.uSize.value = lily.spec.size;
      const sparklePoints = new THREE.Points(lily.petalSparkleGeo, sparkleMat);
      sparklePoints.matrixAutoUpdate = false;
      sparklePoints.frustumCulled = false;
      this.sparkScene.add(sparklePoints);

      this.lilyNodes.push({
        petalMat,
        filamentMat,
        antherMat,
        sparkleMat,
        petalMesh,
        filamentMesh,
        antherMesh,
        sparklePoints,
      });
    }

    this.glitterMat = createGlitterMaterial(palette);
    this.glitterPoints = new THREE.Points(this.geoBundle.glitterGeo, this.glitterMat);
    this.glitterPoints.frustumCulled = false;
    this.sparkScene.add(this.glitterPoints);

    // Iridescent 3D Blue Morpho butterfly hovering above the blooming lilies
    this.butterfly = createButterfly();
    this.butterfly.setHdrScale(this.hdrScale);
    this.hdrScene.add(this.butterfly.group);
    this.sparkScene.add(this.butterfly.trailPoints);

    // Post-processing shaders & shared fullscreen quad
    this.smokeMat = createSmokeMaterial(palette);
    this.smokeMat.uniforms.uHdrScale.value = this.hdrScale;
    this.toneMapMat = createToneMapMaterial();
    this.toneMapMat.uniforms.uInvHdrScale.value = 1.0 / this.hdrScale;
    this.emitMat = createEmitExtractMaterial(palette);
    this.blurMat = createSeparableBlurMaterial();
    this.compositePass = createAsciiGlowCompositePass(palette);

    const quadGeo = new THREE.PlaneGeometry(2, 2);
    this.quadMesh = new THREE.Mesh(quadGeo, this.smokeMat);
    this.quadScene.add(this.quadMesh);

    this.allocateRenderTargets(width, height);
    this.resize();
    this.applySettings(this.settings);
    this.bakeAuraTexture();

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!this.disposed) this.compositePass.rebuildAtlas();
      });
    }

    this.handleResizeBound = () => this.resize();
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      this.callbacks.onContextLost(true);
    };
    this.handleContextRestoredBound = () => {
      this.contextLost = false;
      this.callbacks.onContextLost(false);
      this.resize();
      this.bakeAuraTexture();
      this.scheduleNextTick();
    };

    window.addEventListener('resize', this.handleResizeBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestoredBound);
    this.resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.resize()) : null;
    this.resizeObserver?.observe(this.container);

    this.lastTimeMs = performance.now();
    this.tick();
  }

  private measureSize(): { width: number; height: number } {
    const rect = this.container.getBoundingClientRect();
    return {
      width: Math.max(160, Math.floor(rect.width || window.innerWidth)),
      height: Math.max(160, Math.floor(rect.height || window.innerHeight)),
    };
  }

  private makeRT(
    w: number,
    h: number,
    opts?: {
      type?: THREE.TextureDataType;
      filter?: THREE.MagnificationTextureFilter;
      depth?: boolean;
    },
  ): THREE.WebGLRenderTarget {
    const filter = opts?.filter ?? THREE.LinearFilter;
    return new THREE.WebGLRenderTarget(Math.max(16, w), Math.max(16, h), {
      minFilter: filter,
      magFilter: filter,
      format: THREE.RGBAFormat,
      type: opts?.type ?? THREE.UnsignedByteType,
      depthBuffer: opts?.depth ?? false,
      stencilBuffer: false,
    });
  }

  private disposeRenderTargets(): void {
    this.hdrTarget?.dispose();
    this.kindTarget?.dispose();
    this.tonedTarget?.dispose();
    this.sparkTarget?.dispose();
    this.auraA?.dispose();
    this.auraB?.dispose();
    this.glowTightA?.dispose();
    this.glowTightB?.dispose();
    this.glowMedA?.dispose();
    this.glowMedB?.dispose();
    this.glowWideA?.dispose();
    this.glowWideB?.dispose();
  }

  private allocateRenderTargets(cssW: number, cssH: number): void {
    this.disposeRenderTargets();
    const pr = this.renderer.getPixelRatio();
    const rtW = Math.max(64, Math.floor(cssW * pr));
    const rtH = Math.max(64, Math.floor(cssH * pr));
    const hdrType = this.useHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;

    this.hdrTarget = this.makeRT(rtW, rtH, { type: hdrType, filter: THREE.LinearFilter });
    this.kindTarget = this.makeRT(Math.ceil(rtW / 2), Math.ceil(rtH / 2), {
      filter: THREE.NearestFilter,
    });
    this.tonedTarget = this.makeRT(rtW, rtH, { filter: THREE.LinearFilter, depth: true });
    this.sparkTarget = this.makeRT(rtW, rtH, { filter: THREE.LinearFilter });

    const auraW = 128;
    const auraH = Math.max(64, Math.round(128 * (rtH / Math.max(rtW, 1))));
    this.auraA = this.makeRT(auraW, auraH, { filter: THREE.LinearFilter });
    this.auraB = this.makeRT(auraW, auraH, { filter: THREE.LinearFilter });

    const tW = Math.max(32, Math.floor(rtW / 2));
    const tH = Math.max(32, Math.floor(rtH / 2));
    this.glowTightA = this.makeRT(tW, tH);
    this.glowTightB = this.makeRT(tW, tH);

    const mW = Math.max(24, Math.floor(rtW / 4));
    const mH = Math.max(24, Math.floor(rtH / 4));
    this.glowMedA = this.makeRT(mW, mH);
    this.glowMedB = this.makeRT(mW, mH);

    const wW = Math.max(16, Math.floor(rtW / 8));
    const wH = Math.max(16, Math.floor(rtH / 8));
    this.glowWideA = this.makeRT(wW, wH);
    this.glowWideB = this.makeRT(wW, wH);
  }

  private runBlurPass(
    src: THREE.Texture,
    ping: THREE.WebGLRenderTarget,
    pong: THREE.WebGLRenderTarget,
    iterations: number,
    spread: number,
  ): THREE.Texture {
    const texelX = spread / ping.width;
    const texelY = spread / ping.height;
    this.quadMesh.material = this.blurMat;
    let current = src;

    for (let i = 0; i < iterations; i++) {
      // Horizontal
      this.blurMat.uniforms.uInputTex.value = current;
      this.blurMat.uniforms.uDirection.value.set(texelX, 0);
      this.renderer.setRenderTarget(ping);
      this.renderer.render(this.quadScene, this.quadCam);

      // Vertical
      this.blurMat.uniforms.uInputTex.value = ping.texture;
      this.blurMat.uniforms.uDirection.value.set(0, texelY);
      this.renderer.setRenderTarget(pong);
      this.renderer.render(this.quadScene, this.quadCam);

      current = pong.texture;
    }

    return current;
  }

  /**
   * Pre-computes the soft flower silhouette aura mask matching Python Scene._aura(),
   * so copper-rose smoke hugs the two lilies and twisted bud organically.
   */
  private bakeAuraTexture(): void {
    const savedPos = this.camera.position.clone();
    const savedTarget = this.controls.target.clone();
    this.camera.position.set(0, 0, 4.05);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld(true);

    // Temporarily place full-bloom lilies & bud at neutral pose
    this.greeneryMesh.visible = false;
    this.butterfly.group.visible = false;
    this.budMat.uniforms.uFill.value = 2.0;
    this.budMat.uniforms.uGlow.value = 1.0;
    this.budMat.uniforms.uKindMode.value = 1.0;
    this.budMesh.matrix.makeTranslation(
      this.geoBundle.bud.base.x,
      this.geoBundle.bud.base.y,
      this.geoBundle.bud.base.z,
    );
    this.budMesh.matrixWorldNeedsUpdate = true;

    for (let i = 0; i < this.lilyNodes.length; i++) {
      const node = this.lilyNodes[i];
      const lily = this.geoBundle.lilies[i];
      node.filamentMesh.visible = false;
      node.petalMat.uniforms.uBloom.value = 1.0;
      node.petalMat.uniforms.uFill.value = 2.0;
      node.petalMat.uniforms.uKindMode.value = 1.0;
      this._mFrame.setFromMatrix3(lily.frameMat3);
      this._mFrame.setPosition(lily.center);
      node.petalMesh.matrix.copy(this._mFrame);
      node.petalMesh.matrixWorldNeedsUpdate = true;
    }

    this.renderer.setRenderTarget(this.auraA);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.hdrScene, this.camera);

    const blurredAura = this.runBlurPass(this.auraA.texture, this.auraB, this.auraA, 4, 2.2);
    this.smokeMat.uniforms.uAuraTex.value = blurredAura;

    // Restore visibility & uniforms
    this.greeneryMesh.visible = true;
    this.butterfly.group.visible = true;
    this.budMat.uniforms.uKindMode.value = 0.0;
    for (const node of this.lilyNodes) {
      node.filamentMesh.visible = true;
      node.petalMat.uniforms.uKindMode.value = 0.0;
    }

    this.camera.position.copy(savedPos);
    this.controls.target.copy(savedTarget);
    this.camera.lookAt(this.controls.target);
    this.renderer.setRenderTarget(null);
  }

  resize(): void {
    if (this.disposed) return;
    const { width, height } = this.measureSize();
    const aspect = width / Math.max(height, 1);

    // Keep full vertical portrait height visible while adapting cleanly to narrow phones
    const baseFov = 26.0;
    const neededVert = (2 * Math.atan(0.56 / Math.max(aspect, 0.25) / 4.05) * 180) / Math.PI;
    this.camera.fov = Math.max(baseFov, Math.min(neededVert, 54.0));
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height, false);
    this.allocateRenderTargets(width, height);

    const pr = this.renderer.getPixelRatio();
    const rtW = this.hdrTarget.width;
    const rtH = this.hdrTarget.height;

    this.smokeMat.uniforms.uAspect.value = aspect;
    this.toneMapMat.uniforms.uTexelSize.value.set(1 / rtW, 1 / rtH);
    this.compositePass.material.uniforms.uResolution.value.set(rtW, rtH);
    this.glitterMat.uniforms.uPixelRatio.value = pr;
    for (const node of this.lilyNodes) {
      node.sparkleMat.uniforms.uPixelRatio.value = pr;
    }

    this.updateCellSizeUniform();
    this.bakeAuraTexture();
  }

  private updateCellSizeUniform(): void {
    const pr = this.renderer.getPixelRatio();
    const charH = Math.max(6, this.settings.charSize * pr);
    const charW = Math.max(4, charH * this.compositePass.cellAspect);
    this.compositePass.material.uniforms.uCellSize.value.set(charW, charH);
  }

  applySettings(next: StudioSettings): void {
    const paletteChanged = next.palette !== this.currentPalette;
    this.settings = { ...next };

    if (paletteChanged) {
      this.currentPalette = next.palette;
      this.rebuildForPalette(next.palette);
    }

    this.updateCellSizeUniform();

    const modeInt =
      next.renderMode === 'glass-ascii' ? 0 : next.renderMode === 'terminal' ? 1 : 2;
    this.compositePass.material.uniforms.uRenderMode.value = modeInt;
    this.compositePass.material.uniforms.uCellFill.value = next.cellFill;
    this.compositePass.material.uniforms.uBrightness.value = next.brightness;
    this.compositePass.material.uniforms.uGlowIntensity.value = next.glowIntensity;
    this.smokeMat.uniforms.uSmokeIntensity.value = next.showSmoke ? next.smokeIntensity : 0.0;
  }

  private rebuildForPalette(paletteId: PaletteId): void {
    const palette = PALETTES[paletteId];
    const nextBundle = buildGlowingSceneGeometry(palette);

    this.greeneryMesh.geometry = nextBundle.greeneryGeo;
    this.budMesh.geometry = nextBundle.bud.geometry;
    this.glitterPoints.geometry = nextBundle.glitterGeo;

    for (let i = 0; i < this.lilyNodes.length; i++) {
      const node = this.lilyNodes[i];
      const l = nextBundle.lilies[i];
      node.petalMesh.geometry = l.petalGeo;
      node.filamentMesh.geometry = l.filamentGeo;
      node.antherMesh.geometry = l.antherGeo;
      node.sparklePoints.geometry = l.petalSparkleGeo;
      node.sparkleMat.uniforms.uSparkColor.value.set(
        palette.spark[0] / 255,
        palette.spark[1] / 255,
        palette.spark[2] / 255,
      );
    }

    this.geoBundle.dispose();
    this.geoBundle = nextBundle;

    this.glitterMat.uniforms.uSparkColor.value.set(
      palette.spark[0] / 255,
      palette.spark[1] / 255,
      palette.spark[2] / 255,
    );
    this.smokeMat.uniforms.uCopper.value.set(
      palette.smokeCopper[0] / 255,
      palette.smokeCopper[1] / 255,
      palette.smokeCopper[2] / 255,
    );
    this.smokeMat.uniforms.uRose.value.set(
      palette.smokeRose[0] / 255,
      palette.smokeRose[1] / 255,
      palette.smokeRose[2] / 255,
    );
    this.smokeMat.uniforms.uCrest.value.set(
      palette.smokeCrest[0] / 255,
      palette.smokeCrest[1] / 255,
      palette.smokeCrest[2] / 255,
    );
    this.emitMat.uniforms.uNeonGlow.value.set(
      palette.neonGlow[0] / 255,
      palette.neonGlow[1] / 255,
      palette.neonGlow[2] / 255,
    );
    this.compositePass.setPalette(palette);
  }

  setSeconds(sec: number): void {
    this.seconds = Math.max(0, sec);
  }

  getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  captureSnapshotDataUrl(): string {
    this.renderFrame(0);
    return this.renderer.domElement.toDataURL('image/png');
  }

  private renderFrame(dt: number): void {
    if (this.contextLost) return;

    const seconds = this.seconds;
    const phase = (TAU * (seconds - INTRO_SECONDS)) / LOOP_SECONDS;

    // Gentle breeze sway & roll around stem root pivot (exact Python kinematics)
    const rollRad = ((ROLL_DEG * Math.PI) / 180) * Math.sin(phase + 0.9);
    const swayRad = ((SWAY_DEG * Math.PI) / 180) * Math.sin(phase);
    this._qRoll.setFromAxisAngle(this._vZ, rollRad);
    this._qSway.setFromAxisAngle(this._vY, swayRad);
    this._qTurn.multiplyQuaternions(this._qRoll, this._qSway);
    this._mTurn.makeRotationFromQuaternion(this._qTurn);

    const pivot = this.geoBundle.pivot;

    // Greenery transform: rotate around pivot
    this._vPos.copy(pivot).negate().applyQuaternion(this._qTurn).add(pivot);
    this.greeneryMesh.matrix.copy(this._mTurn).setPosition(this._vPos);
    this.greeneryMesh.matrixWorldNeedsUpdate = true;
    this.greeneryMat.uniforms.uSeconds.value = seconds;

    // Twisted bud transform & growth wave
    const bud = this.geoBundle.bud;
    const budFill = ((seconds - BUD_TIMES[0]) / (BUD_TIMES[1] - BUD_TIMES[0])) * 1.2;
    const budGlow = 1.0 + GLOW_BREATH * Math.sin(phase + bud.offset);
    this._qNod.setFromAxisAngle(
      bud.nodAxis,
      ((NOD_DEG * Math.PI) / 180) * Math.sin(phase + bud.offset),
    );
    this._mNod.makeRotationFromQuaternion(this._qNod);
    this._vPos.copy(bud.base).sub(pivot).applyQuaternion(this._qTurn).add(pivot);
    this.budMesh.matrix.multiplyMatrices(this._mTurn, this._mNod).setPosition(this._vPos);
    this.budMesh.matrixWorldNeedsUpdate = true;
    this.budMat.uniforms.uFill.value = budFill;
    this.budMat.uniforms.uGlow.value = budGlow;

    // Update both luminous glass lilies
    let bloomSum = 0;
    let glowSum = 0;
    for (let i = 0; i < this.geoBundle.lilies.length; i++) {
      const lily = this.geoBundle.lilies[i];
      const node = this.lilyNodes[i];
      const [t0, t1] = lily.spec.times;
      const span = t1 - t0;
      const fill = ((seconds - t0) / span) * 1.25;
      const autoBloom =
        smoothstep(t0 + 0.25 * span, t1, seconds) *
        (1.0 - 0.5 * BREATH * (1.0 - Math.cos(phase + lily.offset)));
      const bloom =
        this.settings.bloomOverride !== null ? clamp(this.settings.bloomOverride, 0, 1) : autoBloom;
      const glow = 1.0 + GLOW_BREATH * Math.sin(phase + lily.offset);

      bloomSum += bloom;
      glowSum += glow * clamp(fill, 0, 1);

      // Placement: turn * nod * frame at rotated center
      this._qNod.setFromAxisAngle(
        lily.nodAxis,
        ((NOD_DEG * Math.PI) / 180) * Math.sin(phase + 2 * lily.offset),
      );
      this._mNod.makeRotationFromQuaternion(this._qNod);
      this._mFrame.setFromMatrix3(lily.frameMat3);
      this._mTemp.multiplyMatrices(this._mTurn, this._mNod);
      this._mTemp.multiply(this._mFrame);
      this._vPos.copy(lily.center).sub(pivot).applyQuaternion(this._qTurn).add(pivot);
      this._mTemp.setPosition(this._vPos);

      node.petalMesh.matrix.copy(this._mTemp);
      node.petalMesh.matrixWorldNeedsUpdate = true;
      node.filamentMesh.matrix.copy(this._mTemp);
      node.filamentMesh.matrixWorldNeedsUpdate = true;
      node.antherMesh.matrix.copy(this._mTemp);
      node.antherMesh.matrixWorldNeedsUpdate = true;
      node.sparklePoints.matrix.copy(this._mTemp);
      node.sparklePoints.matrixWorldNeedsUpdate = true;

      node.petalMat.uniforms.uBloom.value = bloom;
      node.petalMat.uniforms.uFill.value = this.settings.bloomOverride !== null ? 2.0 : fill;
      node.petalMat.uniforms.uGlow.value = glow;
      node.petalMat.uniforms.uPhase.value = phase;

      const growScale = (0.35 + 0.65 * bloom) * lily.spec.size;
      node.filamentMat.uniforms.uScale.value = growScale;
      node.filamentMat.uniforms.uStrength.value =
        (this.settings.bloomOverride !== null ? 1.0 : clamp(fill - 0.2, 0, 1)) * glow;

      node.antherMat.uniforms.uScale.value = growScale;
      node.antherMat.uniforms.uFade.value = smoothstep(0.55, 0.9, bloom);

      node.sparkleMat.uniforms.uBloom.value = bloom;
      node.sparkleMat.uniforms.uSeconds.value = seconds;
      node.sparkleMat.uniforms.uPhase.value = phase;
    }

    this.glitterMat.uniforms.uSeconds.value = seconds;
    this.glitterMat.uniforms.uPhase.value = phase;

    // Update orbiting 3D butterfly and its luminous fairy-dust trail above the lilies
    this.butterfly.update(
      seconds,
      phase,
      this.settings.bloomOverride,
      this.renderer.getPixelRatio(),
    );

    // Smooth camera preset interpolation vs free OrbitControls
    const dampAlpha = this.isSoftwareGl ? 1.0 : 1 - Math.exp(-5.5 * Math.max(dt, 0.001));
    if (this.settings.cameraMode === 'portrait') {
      this._desiredTarget.set(0, 0, 0);
      this._desiredCamPos.set(0, 0, 4.05);
      this.controls.target.lerp(this._desiredTarget, dampAlpha);
      this.camera.position.lerp(this._desiredCamPos, dampAlpha);
      this.camera.lookAt(this.controls.target);
    } else if (this.settings.cameraMode === 'upper-lily') {
      const c = this.geoBundle.lilies[0].center;
      this._desiredTarget.set(c.x, c.y + 0.04, c.z);
      this._desiredCamPos.set(c.x + 0.06, c.y + 0.1, 1.95);
      this.controls.target.lerp(this._desiredTarget, dampAlpha);
      this.camera.position.lerp(this._desiredCamPos, dampAlpha);
      this.camera.lookAt(this.controls.target);
    } else if (this.settings.cameraMode === 'lower-lily') {
      const c = this.geoBundle.lilies[1].center;
      this._desiredTarget.set(c.x, c.y + 0.03, c.z);
      this._desiredCamPos.set(c.x - 0.28, c.y + 0.12, 1.95);
      this.controls.target.lerp(this._desiredTarget, dampAlpha);
      this.camera.position.lerp(this._desiredCamPos, dampAlpha);
      this.camera.lookAt(this.controls.target);
    } else {
      this.controls.update();
    }

    // PASS 1: Render flowing copper-rose smoke + additive translucent glass lilies, bud, stems, leaves, 120 fibers
    this.smokeMat.uniforms.uSeconds.value = seconds;
    this.smokeMat.uniforms.uPhase.value = phase;
    this.quadMesh.material = this.smokeMat;

    this.renderer.setRenderTarget(this.hdrTarget);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, false, false);
    this.renderer.autoClear = false;
    this.renderer.render(this.quadScene, this.quadCam);
    this.renderer.render(this.hdrScene, this.camera);

    // PASS 2: Material Kind-ID pass (tells ASCII ramp & neon glow which botanical element occupies each cell)
    this.greeneryMat.uniforms.uKindMode.value = 1.0;
    this.budMat.uniforms.uKindMode.value = 1.0;
    this.butterfly.setKindMode(true);
    for (const node of this.lilyNodes) {
      node.petalMat.uniforms.uKindMode.value = 1.0;
      node.filamentMat.uniforms.uKindMode.value = 1.0;
      node.petalMat.blending = THREE.NoBlending;
      node.filamentMat.blending = THREE.NoBlending;
    }
    this.greeneryMat.blending = THREE.NoBlending;
    this.budMat.blending = THREE.NoBlending;

    this.renderer.setRenderTarget(this.kindTarget);
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.hdrScene, this.camera);

    // Restore additive glass blending
    this.greeneryMat.uniforms.uKindMode.value = 0.0;
    this.budMat.uniforms.uKindMode.value = 0.0;
    this.butterfly.setKindMode(false);
    this.greeneryMat.blending = THREE.AdditiveBlending;
    this.budMat.blending = THREE.AdditiveBlending;
    for (const node of this.lilyNodes) {
      node.petalMat.uniforms.uKindMode.value = 0.0;
      node.filamentMat.uniforms.uKindMode.value = 0.0;
      node.petalMat.blending = THREE.AdditiveBlending;
      node.filamentMat.blending = THREE.AdditiveBlending;
    }

    // PASS 3: Filmic exponential tone map + overlay solid-shaded anthers & 3-lobed stigma
    this.toneMapMat.uniforms.uHdrTex.value = this.hdrTarget.texture;
    this.toneMapMat.uniforms.uKindTex.value = this.kindTarget.texture;
    this.quadMesh.material = this.toneMapMat;
    this.renderer.setRenderTarget(this.tonedTarget);
    this.renderer.clear(false, true, false);
    this.renderer.render(this.quadScene, this.quadCam);
    this.renderer.render(this.antherScene, this.camera);

    // PASS 4: Render 440 twinkling 4-point cross-star sparkles & drifting glitter
    this.renderer.setRenderTarget(this.sparkTarget);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, false, false);
    if (this.settings.showSparkles) {
      this.renderer.render(this.sparkScene, this.camera);
    }

    // PASS 5: Multi-radius separable neon-pink optical bloom glow (tight / medium / wide)
    this.emitMat.uniforms.uTonedTex.value = this.tonedTarget.texture;
    this.emitMat.uniforms.uSparkTex.value = this.sparkTarget.texture;
    this.quadMesh.material = this.emitMat;
    this.renderer.setRenderTarget(this.glowTightA);
    this.renderer.render(this.quadScene, this.quadCam);

    const tightTex = this.runBlurPass(
      this.glowTightA.texture,
      this.glowTightB,
      this.glowTightA,
      1,
      1.3,
    );
    const medTex = this.runBlurPass(tightTex, this.glowMedA, this.glowMedB, 2, 1.8);
    const wideTex = this.runBlurPass(medTex, this.glowWideA, this.glowWideB, 2, 2.6);

    // PASS 6: Final Luminance-Ramp ASCII + Neon Glow composite to screen
    const compU = this.compositePass.material.uniforms;
    compU.uTonedTex.value = this.tonedTarget.texture;
    compU.uSparkTex.value = this.sparkTarget.texture;
    compU.uGlowTight.value = tightTex;
    compU.uGlowMed.value = medTex;
    compU.uGlowWide.value = wideTex;

    this.renderer.setRenderTarget(null);
    this.renderer.autoClear = true;
    this.renderer.render(this.compositePass.scene, this.compositePass.camera);

    // Throttled telemetry update (~12 Hz)
    const now = performance.now();
    if (now - this.lastTelemetryMs >= 80) {
      this.lastTelemetryMs = now;
      const meanBloom = bloomSum / Math.max(this.geoBundle.lilies.length, 1);
      const meanGlow = clamp(glowSum / Math.max(this.geoBundle.lilies.length, 1), 0, 1);
      const cellSize = compU.uCellSize.value as THREE.Vector2;
      const res = compU.uResolution.value as THREE.Vector2;
      const totalCells =
        Math.floor(res.x / Math.max(cellSize.x, 1)) * Math.floor(res.y / Math.max(cellSize.y, 1));
      const coverage =
        seconds < INTRO_SECONDS
          ? 0.06 + 0.56 * smoothstep(0.1, INTRO_SECONDS, seconds)
          : 0.62 + 0.05 * Math.sin(phase);
      this.callbacks.onTelemetry({
        seconds,
        bloomRatio: meanBloom,
        glowRatio: meanGlow,
        activeGlyphs: Math.round(totalCells * coverage),
        inIntro: seconds < INTRO_SECONDS,
      });
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private scheduleNextTick(): void {
    if (this.disposed || this.contextLost) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed || this.contextLost) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastTimeMs) / 1000, 0.1);
    this.lastTimeMs = now;

    if (!this.settings.paused) {
      this.seconds += dt * this.settings.speed;
      if (this.seconds >= INTRO_SECONDS + LOOP_SECONDS) {
        this.seconds = INTRO_SECONDS + ((this.seconds - INTRO_SECONDS) % LOOP_SECONDS);
      }
    }

    this.renderFrame(dt);
    this.scheduleNextTick();
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleResizeBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestoredBound,
    );

    this.controls.dispose();
    this.geoBundle.dispose();
    this.butterfly.dispose();
    this.greeneryMat.dispose();
    this.budMat.dispose();
    this.glitterMat.dispose();
    for (const n of this.lilyNodes) {
      n.petalMat.dispose();
      n.filamentMat.dispose();
      n.antherMat.dispose();
      n.sparkleMat.dispose();
    }
    this.smokeMat.dispose();
    this.toneMapMat.dispose();
    this.emitMat.dispose();
    this.blurMat.dispose();
    this.compositePass.dispose();
    this.quadMesh.geometry.dispose();
    this.disposeRenderTargets();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
