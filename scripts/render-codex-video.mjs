import { mkdir, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import sharp from 'sharp';

const width = 1920;
const height = 1080;
const fps = 30;
const totalFrames = 360;
const outDir = path.resolve('out');
const framesDir = path.join(outDir, 'frames');
const videoPath = path.join(outDir, 'codex-presentation.mp4');
const previewPath = path.join(outDir, 'codex-presentation-frame.png');
const ffmpegDir = path.resolve('node_modules/@remotion/compositor-darwin-arm64');
const ffmpegPath = path.join(ffmpegDir, 'ffmpeg');

const colors = {
  paper: '#f6f2ea',
  ink: '#111315',
  muted: '#686b6f',
  green: '#10a37f',
  blue: '#5f8dff',
  amber: '#f0b949',
  coral: '#ff765e',
  panel: '#171a1d',
};

const codeLines = [
  'codex.plan("ship the feature")',
  'read repo context',
  'edit files with tests',
  'run checks until green',
  'open a focused pull request',
  'review, iterate, merge',
];

const capabilities = [
  ['Reads your codebase', colors.blue],
  ['Plans multi-step work', colors.amber],
  ['Writes and tests changes', colors.green],
  ['Explains the result', colors.coral],
];

const workflow = ['Ask', 'Code', 'Review', 'Ship'];
const words = ['agentic', 'parallel', 'context-aware', 'always on'];

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const lerp = (from, to, progress) => from + (to - from) * progress;
const ease = (value) => 1 - Math.pow(1 - clamp01(value), 3);
const sharpEase = (value) => {
  const t = clamp01(value);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const fade = (frame, start, end) => ease((frame - start) / (end - start));
const invFade = (frame, start, end) => 1 - fade(frame, start, end);
const slideY = (frame, start, end, distance = 28) => lerp(distance, 0, fade(frame, start, end));
const esc = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const text = (value, x, y, attrs = '') =>
  `<text x="${x}" y="${y}" ${attrs}>${esc(value)}</text>`;

const roundedRect = (x, y, w, h, r, attrs = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${attrs}/>`;

const codexMark = ({ x, y, size = 208, progress = 1, opacity = 1 }) => {
  const scale = size / 208;
  const petalOpacity = lerp(0.2, 1, fade(progress, 0, 1));
  const chevrons = fade(progress, 0.35, 1);
  const petals = [0, 60, 120, 180, 240, 300]
    .map(
      (rotation) =>
        `<rect x="93" y="33" width="22" height="74" rx="11" fill="${colors.paper}" transform="rotate(${rotation} 104 104)"/>`,
    )
    .join('');

  return `
    <g opacity="${opacity.toFixed(4)}" transform="translate(${x} ${y}) scale(${scale})">
      <circle cx="104" cy="104" r="89" fill="${colors.ink}"/>
      <circle cx="104" cy="104" r="88" fill="none" stroke="rgba(246,242,234,0.14)"/>
      <g opacity="${petalOpacity.toFixed(4)}">
        ${petals}
        <circle cx="104" cy="104" r="31" fill="${colors.ink}" stroke="${colors.paper}" stroke-width="10"/>
      </g>
      <path d="M89 108l-13-13 13-13M119 82l13 13-13 13" fill="none" stroke="${colors.green}" stroke-linecap="round" stroke-linejoin="round" stroke-width="8" opacity="${chevrons.toFixed(4)}"/>
    </g>`;
};

const background = (frame) => {
  const drift = lerp(0, 120, frame / totalFrames);
  return `
    <defs>
      <radialGradient id="greenGlow" cx="16%" cy="20%" r="34%">
        <stop offset="0%" stop-color="${colors.green}" stop-opacity="0.16"/>
        <stop offset="100%" stop-color="${colors.green}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="blueGlow" cx="82%" cy="18%" r="35%">
        <stop offset="0%" stop-color="${colors.blue}" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="${colors.blue}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="coralGlow" cx="72%" cy="82%" r="30%">
        <stop offset="0%" stop-color="${colors.coral}" stop-opacity="0.13"/>
        <stop offset="100%" stop-color="${colors.coral}" stop-opacity="0"/>
      </radialGradient>
      <pattern id="grid" width="72" height="72" patternUnits="userSpaceOnUse" x="${(-drift * 0.18) % 72}" y="${(drift * 0.12) % 72}">
        <path d="M72 0H0V72" fill="none" stroke="rgba(17,19,21,0.055)" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="${width}" height="${height}" fill="${colors.paper}"/>
    <rect width="${width}" height="${height}" fill="url(#greenGlow)"/>
    <rect width="${width}" height="${height}" fill="url(#blueGlow)"/>
    <rect width="${width}" height="${height}" fill="url(#coralGlow)"/>
    <rect width="${width}" height="${height}" fill="url(#grid)" opacity="0.44"/>
    <circle cx="2110" cy="-20" r="450" fill="none" stroke="rgba(17,19,21,0.1)" transform="rotate(${drift * 0.18} 1660 170)"/>
    <circle cx="-10" cy="990" r="310" fill="none" stroke="rgba(17,19,21,0.11)" transform="rotate(${-drift * 0.2} 130 870)"/>`;
};

const logoReveal = (frame) => {
  const logoOpacity = fade(frame, 0.15 * fps, 1.35 * fps);
  const progress = fade(frame, 0.25 * fps, 1.7 * fps);
  const scale = lerp(0.88, 1, fade(frame, 0.15 * fps, 1.65 * fps));
  const titleOpacity = fade(frame, 1 * fps, 2.05 * fps);
  const exit = lerp(0, -90, sharpEase((frame - 2.95 * fps) / (0.55 * fps)));
  const opacity = frame < 3.15 * fps ? 1 : invFade(frame, 3.15 * fps, 3.6 * fps);

  return `
    <g opacity="${opacity.toFixed(4)}" transform="translate(0 ${exit})">
      <g transform="translate(${width / 2 - 104 * scale} ${height / 2 - 210 - 104 * scale}) scale(${scale})">
        ${codexMark({ x: 0, y: 0, progress, opacity: logoOpacity })}
      </g>
      <g opacity="${titleOpacity.toFixed(4)}" transform="translate(0 ${slideY(frame, 0.9 * fps, 1.9 * fps, 22)})">
        ${text('OpenAI Codex', width / 2, 594, `text-anchor="middle" font-size="92" font-weight="720" letter-spacing="0" fill="${colors.ink}"`)}
        ${text('A coding agent that helps you build and ship with AI', width / 2, 650, `text-anchor="middle" font-size="30" fill="${colors.muted}"`)}
      </g>
    </g>`;
};

const terminalPanel = (frame) => {
  const start = 3.1 * fps;
  const opacity = fade(frame, start, start + 0.7 * fps);
  const y = 150 + slideY(frame, start, start + fps, 54);
  const rows = codeLines
    .map((line, index) => {
      const lineStart = start + (0.42 + index * 0.32) * fps;
      const lineOpacity = fade(frame, lineStart, lineStart + 0.3 * fps);
      const x = 188 + lerp(-24, 0, fade(frame, lineStart, lineStart + 0.4 * fps));
      const cursor = frame > lineStart && frame < lineStart + 0.35 * fps ? '_' : '';
      const color = index === 0 ? colors.green : 'rgba(246,242,234,0.78)';
      const size = index === 0 ? 30 : 24;

      return `
        <g opacity="${lineOpacity.toFixed(4)}">
          ${text(index === 0 ? '$ ' : '  ', x, y + 142 + index * 48, `font-size="${size}" fill="rgba(246,242,234,0.36)" font-family="Menlo, ui-monospace, monospace"`)}
          ${text(line + cursor, x + 38, y + 142 + index * 48, `font-size="${size}" fill="${color}" font-family="Menlo, ui-monospace, monospace"`)}
        </g>`;
    })
    .join('');

  return `
    <g opacity="${opacity.toFixed(4)}">
      ${roundedRect(150, y, 690, 620, 8, `fill="${colors.panel}"`)}
      ${roundedRect(150, y, 690, 620, 8, 'fill="none" stroke="rgba(17,19,21,0.18)"')}
      <line x1="150" y1="${y + 58}" x2="840" y2="${y + 58}" stroke="rgba(246,242,234,0.12)"/>
      <circle cx="174" cy="${y + 30}" r="7" fill="${colors.coral}"/>
      <circle cx="200" cy="${y + 30}" r="7" fill="${colors.amber}"/>
      <circle cx="226" cy="${y + 30}" r="7" fill="${colors.green}"/>
      ${text('codex run', 262, y + 38, 'font-size="18" fill="rgba(246,242,234,0.66)"')}
      ${rows}
    </g>`;
};

const capabilityStack = (frame) => {
  const start = 3.55 * fps;
  const titleOpacity = fade(frame, start, start + 0.65 * fps);
  const titleY = slideY(frame, start, start + 0.85 * fps);
  const cards = capabilities
    .map(([label, accent], index) => {
      const cardStart = start + (0.65 + index * 0.18) * fps;
      const progress = fade(frame, cardStart, cardStart + 0.55 * fps);
      const x = 1190 + lerp(60, 0, progress);
      const y = 386 + index * 114;

      return `
        <g opacity="${progress.toFixed(4)}">
          ${roundedRect(x, y, 580, 96, 8, 'fill="rgba(255,255,255,0.58)" stroke="rgba(17,19,21,0.1)"')}
          ${roundedRect(x + 24, y + 20, 18, 56, 9, `fill="${accent}"`)}
          ${text(label, x + 64, y + 61, `font-size="30" font-weight="690" fill="${colors.ink}"`)}
        </g>`;
    })
    .join('');

  return `
    <g>
      <g opacity="${titleOpacity.toFixed(4)}" transform="translate(0 ${titleY})">
        ${text('Built for real engineering work', 1190, 188, `font-size="30" font-weight="700" fill="${colors.green}"`)}
        ${text('From prompt to', 1190, 276, `font-size="74" font-weight="760" fill="${colors.ink}"`)}
        ${text('pull request.', 1190, 350, `font-size="74" font-weight="760" fill="${colors.ink}"`)}
      </g>
      ${cards}
    </g>`;
};

const workflowScene = (frame) => {
  const start = 6.65 * fps;
  const opacity = fade(frame, start, start + 0.55 * fps);
  const scale = lerp(0.94, 1, fade(frame, start, start + 0.7 * fps));
  const offsetX = width / 2 - (1500 * scale) / 2;
  const y = height / 2 - 180 * scale;
  const items = workflow
    .map((label, index) => {
      const itemStart = start + (0.25 + index * 0.22) * fps;
      const itemOpacity = fade(frame, itemStart, itemStart + 0.35 * fps);
      const active = frame > start + (1.2 + index * 0.42) * fps;
      const x = offsetX + index * 386 * scale;
      const itemY = y + slideY(frame, itemStart, itemStart + 0.45 * fps, 44) * scale;
      const connector =
        index < workflow.length - 1
          ? `<rect x="${x + 278 * scale}" y="${y + 123 * scale}" width="${138 * scale * fade(frame, itemStart + 0.18 * fps, itemStart + 0.62 * fps)}" height="${2 * scale}" fill="${colors.green}" opacity="0.8"/>`
          : '';

      return `
        <g opacity="${itemOpacity.toFixed(4)}">
          ${roundedRect(x, itemY, 248 * scale, 248 * scale, 8, `fill="${active ? colors.ink : 'rgba(255,255,255,0.66)'}" stroke="rgba(17,19,21,0.12)"`)}
          ${text(label, x + 124 * scale, itemY + 140 * scale, `text-anchor="middle" font-size="${48 * scale}" font-weight="760" fill="${active ? colors.paper : colors.ink}"`)}
        </g>
        ${connector}`;
    })
    .join('');

  return `
    <g opacity="${opacity.toFixed(4)}">
      ${items}
      <g opacity="${fade(frame, start + 1.45 * fps, start + 2.05 * fps).toFixed(4)}">
        ${text('Codex keeps context moving across the whole delivery loop.', width / 2, 780, `text-anchor="middle" font-size="44" fill="${colors.muted}"`)}
      </g>
    </g>`;
};

const finalScene = (frame) => {
  const start = 9.45 * fps;
  const opacity = fade(frame, start, start + 0.7 * fps);
  const y = slideY(frame, start, start + 0.8 * fps, 42);
  const chips = words
    .map((word, index) => {
      const wordStart = start + (0.45 + index * 0.15) * fps;
      const chipOpacity = fade(frame, wordStart, wordStart + 0.3 * fps);
      const chipY = 610 + slideY(frame, wordStart, wordStart + 0.35 * fps, 18);
      const widths = [104, 110, 190, 140];
      const x = 900 + widths.slice(0, index).reduce((sum, value) => sum + value + 14, 0);
      const fill = index % 2 === 0 ? colors.ink : colors.green;

      return `
        <g opacity="${chipOpacity.toFixed(4)}">
          ${roundedRect(x, chipY, widths[index], 54, 27, `fill="${fill}"`)}
          ${text(word, x + widths[index] / 2, chipY + 35, `text-anchor="middle" font-size="24" font-weight="720" fill="${colors.paper}"`)}
        </g>`;
    })
    .join('');

  return `
    <g opacity="${opacity.toFixed(4)}" transform="translate(0 ${y})">
      ${codexMark({ x: 640, y: 427, progress: 1, opacity: 1 })}
      ${text('OpenAI Codex', 900, 535, `font-size="104" font-weight="780" fill="${colors.ink}"`)}
      ${chips}
    </g>
    <g opacity="${fade(frame, start + 1.25 * fps, start + 1.9 * fps).toFixed(4)}">
      ${text('Build and ship with AI, across app, editor, and terminal.', width / 2, 990, `text-anchor="middle" font-size="30" fill="${colors.muted}"`)}
    </g>`;
};

const sceneMaskOpacity = (frame, start, end) => {
  const inStart = start * fps;
  const inEnd = (start + 0.45) * fps;
  const outStart = (end - 0.45) * fps;
  const outEnd = end * fps;

  if (frame < inEnd) {
    return fade(frame, inStart, inEnd);
  }

  if (frame > outStart) {
    return invFade(frame, outStart, outEnd);
  }

  return 1;
};

const svgForFrame = (frame) => `<?xml version="1.0" encoding="UTF-8"?>
  <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <style>text { font-family: Inter, Helvetica Neue, Arial, sans-serif; letter-spacing: 0; }</style>
    ${background(frame)}
    ${logoReveal(frame)}
    <g opacity="${sceneMaskOpacity(frame, 3.1, 7.0).toFixed(4)}">
      ${terminalPanel(frame)}
      ${capabilityStack(frame)}
    </g>
    <g opacity="${sceneMaskOpacity(frame, 6.45, 9.95).toFixed(4)}">
      ${workflowScene(frame)}
    </g>
    ${finalScene(frame)}
  </svg>`;

const renderFrame = async (frame) => {
  const filename = path.join(framesDir, `codex-${String(frame).padStart(4, '0')}.png`);
  await sharp(Buffer.from(svgForFrame(frame))).png().toFile(filename);
};

const runFfmpeg = () =>
  new Promise((resolve, reject) => {
    const ffmpeg = spawn(
      ffmpegPath,
      [
        '-y',
        '-framerate',
        String(fps),
        '-start_number',
        '0',
        '-i',
        path.join(framesDir, 'codex-%04d.png'),
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        videoPath,
      ],
      {
        stdio: 'inherit',
        env: {
          ...process.env,
          DYLD_LIBRARY_PATH: `${ffmpegDir}${process.env.DYLD_LIBRARY_PATH ? `:${process.env.DYLD_LIBRARY_PATH}` : ''}`,
        },
      },
    );

    ffmpeg.on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`ffmpeg exited with code ${code}`));
      }
    });
  });

await mkdir(outDir, { recursive: true });
await rm(framesDir, { recursive: true, force: true });
await mkdir(framesDir, { recursive: true });

const batchSize = 8;
for (let frame = 0; frame < totalFrames; frame += batchSize) {
  const batch = Array.from({ length: Math.min(batchSize, totalFrames - frame) }, (_, index) =>
    renderFrame(frame + index),
  );
  await Promise.all(batch);
  if (frame % 60 === 0) {
    console.log(`Rendered ${Math.min(frame + batchSize, totalFrames)}/${totalFrames} frames`);
  }
}

await copyFile(path.join(framesDir, 'codex-0045.png'), previewPath);
await runFfmpeg();
console.log(`Wrote ${videoPath}`);
