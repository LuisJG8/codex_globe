import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, type Texture } from 'three';

export const createCodexMarkerTexture = (): Texture => {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Unable to create Codex marker texture canvas.');
  }

  context.clearRect(0, 0, size, size);

  const center = size * 0.5;
  const scale = size / 256;

  const glow = context.createRadialGradient(center, center, 20 * scale, center, center, 112 * scale);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  glow.addColorStop(0.38, 'rgba(255, 255, 255, 0.34)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  context.fillStyle = glow;
  context.beginPath();
  context.arc(center, center, 112 * scale, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = '#ffffff';
  context.beginPath();
  context.arc(center, center, 44 * scale, 0, Math.PI * 2);
  context.fill();

  context.lineWidth = 8 * scale;
  context.strokeStyle = 'rgba(214, 233, 255, 0.7)';
  context.beginPath();
  context.arc(center, center, 44 * scale, 0, Math.PI * 2);
  context.stroke();

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;

  return texture;
};
