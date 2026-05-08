import {
  ACESFilmicToneMapping,
  AmbientLight,
  BackSide,
  CanvasTexture,
  Clock,
  Color,
  DirectionalLight,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  NoColorSpace,
  PerspectiveCamera,
  Raycaster,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { Intersection, Texture } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import earthDayTextureUrl from '../assets/textures/earth_day_2k.jpg';
import earthNormalTextureUrl from '../assets/textures/earth_normal_2k.jpg';
import earthSpecularTextureUrl from '../assets/textures/earth_specular_2k.jpg';
import type { Ambassador } from '../types/ambassador';
import { MarkerLayer } from './MarkerLayer';
import { easeInOutCubic } from './math';

interface GlobeAppOptions {
  onSelect: (ambassador: Ambassador) => void;
  onClearSelection: () => void;
  visualPreset?: EarthVisualPreset;
}

interface FocusAnimation {
  active: boolean;
  startMs: number;
  durationMs: number;
  from: Vector3;
  to: Vector3;
}

type EarthVisualPreset = 'initial' | 'cartoon';

const GLOBE_RADIUS = 1.35;
const CAMERA_DISTANCE = 4.45;
const MARKER_OCCLUSION_EPSILON = 0.05;
const DEFAULT_VISUAL_PRESET: EarthVisualPreset = 'cartoon';

type TerrainClass = 0 | 1 | 2 | 3;

const OCEAN_TONES: Array<[number, number, number]> = [
  [8, 36, 133],
  [11, 55, 160],
  [16, 77, 189],
  [21, 98, 210],
  [30, 118, 227],
];
const LAND_TONES: Array<[number, number, number]> = [
  [34, 126, 50],
  [52, 146, 52],
  [74, 168, 57],
  [97, 184, 61],
  [129, 201, 70],
];
const DESERT_TONES: Array<[number, number, number]> = [
  [198, 174, 106],
  [219, 195, 123],
  [237, 214, 145],
];
const ICE_TONES: Array<[number, number, number]> = [
  [172, 222, 246],
  [202, 236, 252],
  [234, 248, 255],
];

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const mixByte = (from: number, to: number, amount: number): number => Math.round(from + (to - from) * amount);
const quantize = (value01: number, levels: number): number => {
  if (levels <= 1) {
    return clamp01(value01);
  }

  const clamped = clamp01(value01);
  return Math.round(clamped * (levels - 1)) / (levels - 1);
};

const pickTone = (
  palette: Array<[number, number, number]>,
  value01: number,
): [number, number, number] => {
  const level = clamp01(value01);
  const index = Math.min(palette.length - 1, Math.floor(level * palette.length));
  return palette[index] ?? palette[palette.length - 1] ?? [255, 255, 255];
};

const patchNoise = (x: number, y: number, scale = 1): number => {
  const sx = x * scale;
  const sy = y * scale;
  const waveA = Math.sin(sx * 0.019 + sy * 0.013);
  const waveB = Math.sin(sx * 0.029 - sy * 0.021 + 1.1);
  const waveC = Math.sin((sx + sy) * 0.011 - 0.75);
  return clamp01(0.5 + waveA * 0.24 + waveB * 0.17 + waveC * 0.09);
};

const createCartoonEarthMap = (
  sourceTexture: CanvasImageSource,
  specularTexture: CanvasImageSource,
): CanvasTexture => {
  const width = 2048;
  const height = 1024;
  const pixelCount = width * height;

  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = width;
  sourceCanvas.height = height;
  const sourceContext = sourceCanvas.getContext('2d');
  if (!sourceContext) {
    throw new Error('Unable to create source canvas context.');
  }

  sourceContext.imageSmoothingEnabled = true;
  sourceContext.filter = 'saturate(1.08) contrast(1.04)';
  sourceContext.drawImage(sourceTexture, 0, 0, width, height);
  sourceContext.filter = 'none';
  const sourceData = sourceContext.getImageData(0, 0, width, height).data;

  const specularCanvas = document.createElement('canvas');
  specularCanvas.width = width;
  specularCanvas.height = height;
  const specularContext = specularCanvas.getContext('2d');
  if (!specularContext) {
    throw new Error('Unable to create specular canvas context.');
  }

  specularContext.imageSmoothingEnabled = true;
  specularContext.drawImage(specularTexture, 0, 0, width, height);
  const specularData = specularContext.getImageData(0, 0, width, height).data;

  const truthLand = new Uint8Array(pixelCount);
  const terrain = new Uint8Array(pixelCount);
  const luminanceMap = new Float32Array(pixelCount);

  for (let y = 0; y < height; y += 1) {
    const latitude = 90 - (y / (height - 1)) * 180;
    const absLatitude = Math.abs(latitude);

    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      const index = i * 4;
      const r = sourceData[index] ?? 0;
      const g = sourceData[index + 1] ?? 0;
      const b = sourceData[index + 2] ?? 0;
      const sr = specularData[index] ?? 0;
      const sg = specularData[index + 1] ?? 0;
      const sb = specularData[index + 2] ?? 0;

      const maxChannel = Math.max(r, g, b);
      const minChannel = Math.min(r, g, b);
      const chroma = maxChannel - minChannel;
      const saturation = maxChannel === 0 ? 0 : chroma / maxChannel;
      const lightness = (maxChannel + minChannel) / 510;
      const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
      luminanceMap[i] = luminance;

      let hue = 0;
      if (chroma !== 0) {
        if (maxChannel === r) {
          hue = ((g - b) / chroma) % 6;
        } else if (maxChannel === g) {
          hue = (b - r) / chroma + 2;
        } else {
          hue = (r - g) / chroma + 4;
        }
        hue *= 60;
        if (hue < 0) {
          hue += 360;
        }
      }

      const specularLuma = (sr + sg + sb) / 3;
      const oceanBySpec = specularLuma > 186;
      const oceanByColor = b > g + 22 && b > r + 22 && saturation > 0.12 && lightness < 0.84;
      const hasLandTint =
        (g > b * 0.84 && g > r * 0.74) ||
        (r > b * 0.92 && g > b * 0.8) ||
        (g > 92 && r > 78 && b < 154);
      const isTruthLand = hasLandTint || !(oceanBySpec && oceanByColor);

      truthLand[i] = isTruthLand ? 1 : 0;

      const isIce =
        isTruthLand &&
        (((absLatitude >= 71 || (latitude > 58 && lightness > 0.72)) && lightness > 0.58 && saturation < 0.24) ||
          (absLatitude >= 81 && lightness > 0.5 && saturation < 0.36) ||
          (lightness > 0.95 && saturation < 0.08));

      const isDesert =
        isTruthLand &&
        !isIce &&
        hue >= 28 &&
        hue <= 54 &&
        saturation > 0.22 &&
        lightness > 0.4 &&
        r > g + 9 &&
        g > b + 7;

      terrain[i] = isTruthLand ? (isIce ? 3 : isDesert ? 2 : 1) : 0;
    }
  }

  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = width;
  outputCanvas.height = height;
  const outputContext = outputCanvas.getContext('2d');
  if (!outputContext) {
    throw new Error('Unable to create output canvas context.');
  }

  const outputImage = outputContext.createImageData(width, height);
  const out = outputImage.data;

  for (let y = 0; y < height; y += 1) {
    const latNorm = Math.abs((y / (height - 1)) * 2 - 1);

    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      const index = i * 4;
      const terrainClass = terrain[i] as TerrainClass;
      const luminance = clamp01((luminanceMap[i] ?? 0) / 255);
      const noiseA = patchNoise(x, y, 1);
      const noiseB = patchNoise(x + 119.1, y - 73.4, 1.45);
      const patchMix = clamp01(noiseA * 0.56 + noiseB * 0.44);

      const srcR = sourceData[index] ?? 0;
      const srcG = sourceData[index + 1] ?? 0;
      const srcB = sourceData[index + 2] ?? 0;

      let color: [number, number, number];
      let detailBlend = 0.2;

      if (terrainClass === 0) {
        const oceanValue = quantize(clamp01(0.18 + patchMix * 0.56 + luminance * 0.22 - latNorm * 0.06), 6);
        color = pickTone(OCEAN_TONES, oceanValue);
        detailBlend = 0.2;
      } else if (terrainClass === 1) {
        const landValue = quantize(clamp01(0.16 + patchMix * 0.52 + luminance * 0.28), 5);
        color = pickTone(LAND_TONES, landValue);
        detailBlend = 0.28;
      } else if (terrainClass === 2) {
        const desertValue = quantize(clamp01(0.2 + patchMix * 0.45 + luminance * 0.31), 3);
        color = pickTone(DESERT_TONES, desertValue);
        detailBlend = 0.27;
      } else {
        const iceValue = quantize(clamp01(0.44 + patchMix * 0.28 + luminance * 0.2), 3);
        color = pickTone(ICE_TONES, iceValue);
        detailBlend = 0.24;
      }

      out[index] = mixByte(color[0], srcR, detailBlend);
      out[index + 1] = mixByte(color[1], srcG, detailBlend);
      out[index + 2] = mixByte(color[2], srcB, detailBlend);
      out[index + 3] = 255;
    }
  }

  const coastlineColor: [number, number, number] = [6, 28, 72];
  const coastlineShadowColor: [number, number, number] = [2, 18, 59];
  const coastHighlightColor: [number, number, number] = [48, 142, 226];
  const iceContourColor: [number, number, number] = [111, 193, 238];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      const terrainClass = terrain[i] as TerrainClass;
      let landNeighbors = 0;
      let oceanNeighbors = 0;

      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) {
            continue;
          }

          const sampleX = (x + dx + width) % width;
          const sampleY = Math.min(height - 1, Math.max(0, y + dy));
          const sample = truthLand[sampleY * width + sampleX] ?? 0;
          if (sample === 1) {
            landNeighbors += 1;
          } else {
            oceanNeighbors += 1;
          }
        }
      }

      const index = i * 4;
      const isLand = truthLand[i] === 1;
      if (isLand && oceanNeighbors > 0) {
        const edgeStrength = oceanNeighbors >= 5 ? 0.34 : oceanNeighbors >= 3 ? 0.25 : 0.15;
        out[index] = mixByte(out[index] ?? 0, coastlineColor[0], edgeStrength);
        out[index + 1] = mixByte(out[index + 1] ?? 0, coastlineColor[1], edgeStrength);
        out[index + 2] = mixByte(out[index + 2] ?? 0, coastlineColor[2], edgeStrength);

        if (oceanNeighbors >= 5) {
          out[index] = mixByte(out[index] ?? 0, coastlineShadowColor[0], 0.24);
          out[index + 1] = mixByte(out[index + 1] ?? 0, coastlineShadowColor[1], 0.24);
          out[index + 2] = mixByte(out[index + 2] ?? 0, coastlineShadowColor[2], 0.24);
        }
      } else if (!isLand && landNeighbors > 0) {
        out[index] = mixByte(out[index] ?? 0, coastHighlightColor[0], 0.22);
        out[index + 1] = mixByte(out[index + 1] ?? 0, coastHighlightColor[1], 0.22);
        out[index + 2] = mixByte(out[index + 2] ?? 0, coastHighlightColor[2], 0.22);
      }

      if (terrainClass === 3 && oceanNeighbors > 0) {
        out[index] = mixByte(out[index] ?? 0, iceContourColor[0], 0.72);
        out[index + 1] = mixByte(out[index + 1] ?? 0, iceContourColor[1], 0.72);
        out[index + 2] = mixByte(out[index + 2] ?? 0, iceContourColor[2], 0.72);
      }
    }
  }

  outputContext.putImageData(outputImage, 0, 0);

  const texture = new CanvasTexture(outputCanvas);
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  return texture;
};

const clampByte = (value: number): number => Math.max(0, Math.min(255, Math.round(value)));

const createReadableInitialEarthMap = (
  sourceTexture: CanvasImageSource,
  specularTexture: CanvasImageSource,
): CanvasTexture => {
  const width = 2048;
  const height = 1024;

  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = width;
  sourceCanvas.height = height;
  const sourceContext = sourceCanvas.getContext('2d');
  if (!sourceContext) {
    throw new Error('Unable to create source canvas context for initial map.');
  }

  sourceContext.imageSmoothingEnabled = true;
  sourceContext.filter = 'saturate(1.12) contrast(1.08) brightness(1.03)';
  sourceContext.drawImage(sourceTexture, 0, 0, width, height);
  sourceContext.filter = 'none';
  const sourceData = sourceContext.getImageData(0, 0, width, height).data;

  const specularCanvas = document.createElement('canvas');
  specularCanvas.width = width;
  specularCanvas.height = height;
  const specularContext = specularCanvas.getContext('2d');
  if (!specularContext) {
    throw new Error('Unable to create specular canvas context for initial map.');
  }

  specularContext.imageSmoothingEnabled = true;
  specularContext.drawImage(specularTexture, 0, 0, width, height);
  const specularData = specularContext.getImageData(0, 0, width, height).data;

  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = width;
  outputCanvas.height = height;
  const outputContext = outputCanvas.getContext('2d');
  if (!outputContext) {
    throw new Error('Unable to create output canvas context for initial map.');
  }

  const outputImage = outputContext.createImageData(width, height);
  const out = outputImage.data;
  const truthLand = new Uint8Array(width * height);

  const pixelCount = width * height;
  for (let i = 0; i < pixelCount; i += 1) {
    const index = i * 4;
    const r = sourceData[index] ?? 0;
    const g = sourceData[index + 1] ?? 0;
    const b = sourceData[index + 2] ?? 0;

    const sr = specularData[index] ?? 0;
    const sg = specularData[index + 1] ?? 0;
    const sb = specularData[index + 2] ?? 0;
    const specLuma = (sr + sg + sb) / 3;

    const landTintHint =
      (g > b * 0.84 && g > r * 0.72) ||
      (r > b * 0.92 && g > b * 0.8) ||
      (g > 92 && r > 78 && b < 158);
    const deepOceanHint = specLuma > 188 && b > g + 22 && b > r + 22;
    const isLand = landTintHint || !deepOceanHint;
    truthLand[i] = isLand ? 1 : 0;

    if (isLand) {
      const red = r * 1.18 + 16;
      const green = g * 1.26 + 24;
      const rawBlue = b * 0.66 - 16;
      const blueCap = Math.min(g * 0.74, r * 0.82 + 18);
      const blue = Math.min(rawBlue, blueCap);
      out[index] = clampByte(red);
      out[index + 1] = clampByte(green);
      out[index + 2] = clampByte(blue);
    } else {
      const red = r * 0.8 - 8;
      const green = g * 0.9 - 7;
      const blue = b * 1.02 + 4;
      out[index] = clampByte(red);
      out[index + 1] = clampByte(green);
      out[index + 2] = clampByte(blue);
    }
    out[index + 3] = 255;
  }

  const landEdgeColor: [number, number, number] = [24, 78, 44];
  const oceanEdgeHighlight: [number, number, number] = [40, 128, 225];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      const index = i * 4;
      const isLand = truthLand[i] === 1;
      let touchesOpposite = false;

      for (let dy = -1; dy <= 1 && !touchesOpposite; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) {
            continue;
          }
          const sampleX = (x + dx + width) % width;
          const sampleY = Math.min(height - 1, Math.max(0, y + dy));
          const sameClass = (truthLand[sampleY * width + sampleX] === 1) === isLand;
          if (!sameClass) {
            touchesOpposite = true;
            break;
          }
        }
      }

      if (!touchesOpposite) {
        continue;
      }

      if (isLand) {
        out[index] = mixByte(out[index] ?? 0, landEdgeColor[0], 0.28);
        out[index + 1] = mixByte(out[index + 1] ?? 0, landEdgeColor[1], 0.28);
        out[index + 2] = mixByte(out[index + 2] ?? 0, landEdgeColor[2], 0.28);
      } else {
        out[index] = mixByte(out[index] ?? 0, oceanEdgeHighlight[0], 0.14);
        out[index + 1] = mixByte(out[index + 1] ?? 0, oceanEdgeHighlight[1], 0.14);
        out[index + 2] = mixByte(out[index + 2] ?? 0, oceanEdgeHighlight[2], 0.14);
      }
    }
  }

  outputContext.putImageData(outputImage, 0, 0);

  const texture = new CanvasTexture(outputCanvas);
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  return texture;
};

const configureColorTexture = <T extends Texture>(texture: T, anisotropy: number): T => {
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.wrapS = RepeatWrapping;
  texture.anisotropy = anisotropy;
  return texture;
};

const configureDataTexture = <T extends Texture>(texture: T, anisotropy: number): T => {
  texture.colorSpace = NoColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.wrapS = RepeatWrapping;
  texture.anisotropy = anisotropy;
  return texture;
};

interface VisualTuning {
  shininess: number;
  specular: string;
  emissive: string;
  emissiveIntensity: number;
  outlineColor: string;
  outlineOpacity: number;
  rimColor: string;
  rimOpacity: number;
  atmosphereOpacity: number;
  ambientIntensity: number;
  sunIntensity: number;
  rimLightIntensity: number;
}

const VISUAL_TUNING: Record<EarthVisualPreset, VisualTuning> = {
  initial: {
    shininess: 12,
    specular: '#2f3a46',
    emissive: '#0b1e34',
    emissiveIntensity: 0.02,
    outlineColor: '#03246f',
    outlineOpacity: 0.7,
    rimColor: '#0f4ec8',
    rimOpacity: 0.42,
    atmosphereOpacity: 0.08,
    ambientIntensity: 0.98,
    sunIntensity: 1.12,
    rimLightIntensity: 0.2,
  },
  cartoon: {
    shininess: 9,
    specular: '#33455a',
    emissive: '#17396d',
    emissiveIntensity: 0.03,
    outlineColor: '#032364',
    outlineOpacity: 0.66,
    rimColor: '#1f58cb',
    rimOpacity: 0.2,
    atmosphereOpacity: 0.07,
    ambientIntensity: 0.98,
    sunIntensity: 0.94,
    rimLightIntensity: 0.28,
  },
};

export class GlobeApp {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(45, 1, 0.1, 50);
  private readonly renderer: WebGLRenderer;
  private readonly controls: OrbitControls;
  private readonly root = new Group();
  private readonly earth: Mesh;
  private readonly markerLayer: MarkerLayer;
  private readonly raycaster = new Raycaster();
  private readonly earthHitBuffer: Intersection[] = [];
  private readonly markerHitBuffer: Intersection[] = [];
  private readonly pointerNdc = new Vector2(99, 99);
  private readonly clickNdc = new Vector2();
  private readonly focusVector = new Vector3();
  private readonly worldCenter = new Vector3(0, 0, 0);
  private readonly clock = new Clock();
  private readonly focusAnimation: FocusAnimation = {
    active: false,
    startMs: 0,
    durationMs: 900,
    from: new Vector3(),
    to: new Vector3(),
  };

  private hoveredId: number | null = null;
  private selectedAmbassadorId: string | null = null;
  private isVisible = true;
  private isAutoRotatePausedBySelection = false;
  private idleRotateRestoreTimer: number | null = null;
  private animationFrameId: number | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly ambassadors: Ambassador[],
    private readonly options: GlobeAppOptions,
  ) {
    const visualPreset = options.visualPreset ?? DEFAULT_VISUAL_PRESET;
    const tuning = VISUAL_TUNING[visualPreset];

    this.renderer = new WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.setClearColor('#030b16', 1);
    const textureAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.scene.background = new Color('#030b16');

    this.camera.position.set(0, 0.35, CAMERA_DISTANCE);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 6;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.28;
    this.controls.target.copy(this.worldCenter);
    this.camera.lookAt(this.worldCenter);

    this.controls.addEventListener('start', this.handleControlStart);
    this.controls.addEventListener('end', this.handleControlEnd);

    const textureLoader = new TextureLoader();

    const earthGeometry = new SphereGeometry(GLOBE_RADIUS, 80, 80);
    const earthMaterial = new MeshPhongMaterial({
      color: new Color('#f0f9ff'),
      shininess: tuning.shininess,
      specular: new Color(tuning.specular),
      emissive: new Color(tuning.emissive),
      emissiveIntensity: tuning.emissiveIntensity,
    });
    if (visualPreset === 'initial') {
      Promise.all([
        textureLoader.loadAsync(earthDayTextureUrl),
        textureLoader.loadAsync(earthSpecularTextureUrl),
        textureLoader.loadAsync(earthNormalTextureUrl),
      ])
        .then(([dayTexture, specularTexture, normalTexture]) => {
          earthMaterial.map = createReadableInitialEarthMap(
            dayTexture.image as CanvasImageSource,
            specularTexture.image as CanvasImageSource,
          );
          earthMaterial.specularMap = configureDataTexture(specularTexture, textureAnisotropy);
          earthMaterial.normalMap = configureDataTexture(normalTexture, textureAnisotropy);
          earthMaterial.normalScale.setScalar(0.35);
          earthMaterial.needsUpdate = true;
        })
        .catch(() => {
          textureLoader
            .loadAsync(earthDayTextureUrl)
            .then((dayTexture) => {
              earthMaterial.map = configureColorTexture(dayTexture, textureAnisotropy);
              earthMaterial.needsUpdate = true;
            })
            .catch(() => {
              // Keep base material visible even if texture loading fails.
            });
        });
    } else {
      Promise.all([
        textureLoader.loadAsync(earthDayTextureUrl),
        textureLoader.loadAsync(earthSpecularTextureUrl),
        textureLoader.loadAsync(earthNormalTextureUrl),
      ])
        .then(([dayTexture, specularTexture, normalTexture]) => {
          const cartoonMap = createCartoonEarthMap(
            dayTexture.image as CanvasImageSource,
            specularTexture.image as CanvasImageSource,
          );
          earthMaterial.map = cartoonMap;
          earthMaterial.specularMap = configureDataTexture(specularTexture, textureAnisotropy);
          earthMaterial.normalMap = configureDataTexture(normalTexture, textureAnisotropy);
          earthMaterial.normalScale.setScalar(0.25);
          earthMaterial.needsUpdate = true;
        })
        .catch(() => {
          textureLoader
            .loadAsync(earthDayTextureUrl)
            .then((dayTexture) => {
              earthMaterial.map = configureColorTexture(dayTexture, textureAnisotropy);
              earthMaterial.needsUpdate = true;
            })
            .catch(() => {
              // Keep base material visible even if stylized map generation fails.
            });
        });
    }

    this.earth = new Mesh(earthGeometry, earthMaterial);

    const outline = new Mesh(
      new SphereGeometry(GLOBE_RADIUS * 1.012, 56, 56),
      new MeshBasicMaterial({
        color: tuning.outlineColor,
        side: BackSide,
        transparent: true,
        opacity: tuning.outlineOpacity,
        depthWrite: false,
      }),
    );

    const outerRim = new Mesh(
      new SphereGeometry(GLOBE_RADIUS * 1.045, 56, 56),
      new MeshBasicMaterial({
        color: tuning.rimColor,
        side: BackSide,
        transparent: true,
        opacity: tuning.rimOpacity,
        depthWrite: false,
      }),
    );

    const atmosphere = new Mesh(
      new SphereGeometry(GLOBE_RADIUS * 1.04, 64, 64),
      new MeshBasicMaterial({
        color: '#5fa2ff',
        transparent: true,
        opacity: tuning.atmosphereOpacity,
        side: BackSide,
        depthWrite: false,
      }),
    );

    this.root.add(outerRim);
    this.root.add(outline);
    this.root.add(this.earth);
    this.root.add(atmosphere);

    this.markerLayer = new MarkerLayer(this.ambassadors, GLOBE_RADIUS);
    this.root.add(this.markerLayer.mesh);

    this.scene.add(this.root);

    const ambient = new AmbientLight('#7aa6ea', tuning.ambientIntensity);
    this.scene.add(ambient);

    const sun = new DirectionalLight('#f8f4e0', tuning.sunIntensity);
    sun.position.set(3.7, 2.5, 2.8);
    this.scene.add(sun);

    const rim = new DirectionalLight('#2d72df', tuning.rimLightIntensity);
    rim.position.set(-3.5, -1.2, -2.5);
    this.scene.add(rim);

    this.raycaster.params.Points!.threshold = 0.08;

    this.canvas.addEventListener('pointermove', this.onPointerMove, { passive: true });
    this.canvas.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
    this.canvas.addEventListener('click', this.onClick);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.onResize();
    this.tick();
  }

  public dispose(): void {
    this.controls.removeEventListener('start', this.handleControlStart);
    this.controls.removeEventListener('end', this.handleControlEnd);
    this.controls.dispose();

    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('click', this.onClick);

    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    this.renderer.dispose();

    this.clearIdleRotateRestoreTimer();

    if (this.animationFrameId !== null) {
      window.cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  public clearSelection(): void {
    const shouldRestoreAutoRotate = this.isAutoRotatePausedBySelection;

    this.selectedAmbassadorId = null;
    this.markerLayer.setSelectedIndex(null);
    this.isAutoRotatePausedBySelection = false;

    if (shouldRestoreAutoRotate) {
      this.scheduleIdleRotateRestore();
    }

    this.options.onClearSelection();
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    this.setNdcFromPointer(event.clientX, event.clientY, this.pointerNdc);
  };

  private readonly onPointerLeave = (): void => {
    this.pointerNdc.set(99, 99);
    this.hoveredId = null;
    this.canvas.style.cursor = 'grab';
  };

  private readonly onClick = (event: MouseEvent): void => {
    this.setNdcFromPointer(event.clientX, event.clientY, this.clickNdc);
    const clickedId = this.pickMarkerAt(this.clickNdc);

    if (clickedId === null) {
      this.clearSelection();
      return;
    }

    const ambassador = this.markerLayer.getAmbassadorByInstanceId(clickedId);
    if (!ambassador) {
      return;
    }

    this.selectedAmbassadorId = ambassador.id;
    this.markerLayer.setSelectedIndex(clickedId);
    this.options.onSelect(ambassador);
    this.focusOn(clickedId);
  };

  private readonly onResize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  };

  private readonly onVisibilityChange = (): void => {
    this.isVisible = document.visibilityState === 'visible';
    this.clock.start();
  };

  private readonly handleControlStart = (): void => {
    this.focusAnimation.active = false;
    this.isAutoRotatePausedBySelection = false;
    this.controls.autoRotate = false;

    this.clearIdleRotateRestoreTimer();
  };

  private readonly handleControlEnd = (): void => {
    this.scheduleIdleRotateRestore();
  };

  private clearIdleRotateRestoreTimer(): void {
    if (this.idleRotateRestoreTimer === null) {
      return;
    }

    window.clearTimeout(this.idleRotateRestoreTimer);
    this.idleRotateRestoreTimer = null;
  }

  private pauseAutoRotateForSelection(): void {
    this.isAutoRotatePausedBySelection = true;
    this.controls.autoRotate = false;
    this.clearIdleRotateRestoreTimer();
  }

  private scheduleIdleRotateRestore(): void {
    this.clearIdleRotateRestoreTimer();

    this.idleRotateRestoreTimer = window.setTimeout(() => {
      this.isAutoRotatePausedBySelection = false;
      this.controls.autoRotate = true;
      this.idleRotateRestoreTimer = null;
    }, 1200);
  }

  private focusOn(instanceId: number): void {
    this.markerLayer.getSurfacePosition(instanceId, this.focusVector).normalize();
    this.pauseAutoRotateForSelection();

    this.focusAnimation.active = true;
    this.focusAnimation.startMs = performance.now();
    this.focusAnimation.from.copy(this.camera.position);
    this.focusAnimation.to.copy(this.focusVector.multiplyScalar(CAMERA_DISTANCE));

    this.controls.target.copy(this.worldCenter);
  }

  private updateFocus(nowMs: number): void {
    if (!this.focusAnimation.active) {
      return;
    }

    const elapsed = nowMs - this.focusAnimation.startMs;
    const rawT = MathUtils.clamp(elapsed / this.focusAnimation.durationMs, 0, 1);
    const eased = easeInOutCubic(rawT);

    this.camera.position.lerpVectors(this.focusAnimation.from, this.focusAnimation.to, eased);

    if (rawT >= 1) {
      this.focusAnimation.active = false;

      if (!this.isAutoRotatePausedBySelection) {
        this.handleControlEnd();
      }
    }
  }

  private updateRaycast(): void {
    this.hoveredId = this.pickMarkerAt(this.pointerNdc);
    this.canvas.style.cursor = this.hoveredId === null ? 'grab' : 'pointer';
  }

  private setNdcFromPointer(clientX: number, clientY: number, target: Vector2): void {
    const rect = this.canvas.getBoundingClientRect();
    target.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  }

  private pickMarkerAt(pointerNdc: Vector2): number | null {
    this.raycaster.setFromCamera(pointerNdc, this.camera);
    this.earthHitBuffer.length = 0;
    this.markerHitBuffer.length = 0;

    this.raycaster.intersectObject(this.earth, false, this.earthHitBuffer);
    this.raycaster.intersectObject(this.markerLayer.mesh, true, this.markerHitBuffer);

    const earthDistance = this.earthHitBuffer[0]?.distance ?? Number.POSITIVE_INFINITY;

    for (const hit of this.markerHitBuffer) {
      const markerId =
        typeof hit.instanceId === 'number'
          ? hit.instanceId
          : typeof hit.object.userData.instanceId === 'number'
            ? hit.object.userData.instanceId
            : null;

      if (markerId === null) {
        continue;
      }

      if (hit.distance <= earthDistance + MARKER_OCCLUSION_EPSILON) {
        return markerId;
      }
    }

    return null;
  }

  private tick = (): void => {
    this.animationFrameId = requestAnimationFrame(this.tick);

    if (!this.isVisible) {
      return;
    }

    const delta = this.clock.getDelta();
    this.updateFocus(performance.now());
    this.controls.update(delta);

    this.updateRaycast();
    this.renderer.render(this.scene, this.camera);
  };
}
