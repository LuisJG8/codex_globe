import type { CSSProperties, ReactNode } from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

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

const clamp = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

const softEase = Easing.bezier(0.16, 1, 0.3, 1);
const sharpEase = Easing.bezier(0.65, 0, 0.35, 1);

const codeLines = [
  'codex.plan("ship the feature")',
  'read repo context',
  'edit files with tests',
  'run checks until green',
  'open a focused pull request',
  'review, iterate, merge',
];

const capabilities = [
  { label: 'Reads your codebase', accent: colors.blue },
  { label: 'Plans multi-step work', accent: colors.amber },
  { label: 'Writes and tests changes', accent: colors.green },
  { label: 'Explains the result', accent: colors.coral },
];

const workflow = ['Ask', 'Code', 'Review', 'Ship'];
const words = ['agentic', 'parallel', 'context-aware', 'always on'];

const fade = (frame: number, start: number, end: number) =>
  interpolate(frame, [start, end], [0, 1], {
    ...clamp,
    easing: softEase,
  });

const slideY = (frame: number, start: number, end: number, distance = 28) =>
  interpolate(frame, [start, end], [distance, 0], {
    ...clamp,
    easing: softEase,
  });

const Shell = ({ children }: { children: ReactNode }) => {
  return (
    <AbsoluteFill
      style={{
        background: colors.paper,
        color: colors.ink,
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        overflow: 'hidden',
      }}
    >
      <Background />
      {children}
    </AbsoluteFill>
  );
};

const Background = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const drift = interpolate(frame, [0, 12 * fps], [0, 120], clamp);

  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 16% 20%, rgba(16, 163, 127, 0.16), transparent 26%), radial-gradient(circle at 82% 18%, rgba(95, 141, 255, 0.18), transparent 28%), radial-gradient(circle at 72% 82%, rgba(255, 118, 94, 0.13), transparent 24%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.44,
          backgroundImage:
            'linear-gradient(rgba(17,19,21,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(17,19,21,0.055) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          transform: `translate3d(${-drift * 0.18}px, ${drift * 0.12}px, 0)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 900,
          height: 900,
          right: -260,
          top: -280,
          border: '1px solid rgba(17,19,21,0.1)',
          borderRadius: '50%',
          transform: `rotate(${drift * 0.18}deg)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 620,
          height: 620,
          left: -180,
          bottom: -210,
          border: '1px solid rgba(17,19,21,0.11)',
          borderRadius: '50%',
          transform: `rotate(${-drift * 0.2}deg)`,
        }}
      />
    </AbsoluteFill>
  );
};

const CodexMark = ({ progress }: { progress: number }) => {
  const petalOpacity = interpolate(progress, [0, 0.4, 1], [0.2, 0.85, 1], clamp);

  return (
    <svg width="208" height="208" viewBox="0 0 208 208" aria-label="OpenAI Codex logo">
      <defs>
        <filter id="codexGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feColorMatrix
            in="blur"
            type="matrix"
            values="0 0 0 0 0.06 0 0 0 0 0.64 0 0 0 0 0.5 0 0 0 0.45 0"
          />
          <feBlend in="SourceGraphic" />
        </filter>
      </defs>
      <circle cx="104" cy="104" r="89" fill="#111315" />
      <circle cx="104" cy="104" r="88" fill="none" stroke="rgba(246,242,234,0.14)" />
      <g filter="url(#codexGlow)" opacity={petalOpacity}>
        {[0, 60, 120, 180, 240, 300].map((rotation) => (
          <rect
            key={rotation}
            x="93"
            y="33"
            width="22"
            height="74"
            rx="11"
            fill="#f6f2ea"
            transform={`rotate(${rotation} 104 104)`}
          />
        ))}
        <circle cx="104" cy="104" r="31" fill="#111315" stroke="#f6f2ea" strokeWidth="10" />
      </g>
      <path
        d="M89 108l-13-13 13-13M119 82l13 13-13 13"
        fill="none"
        stroke={colors.green}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="8"
        opacity={interpolate(progress, [0.35, 1], [0, 1], clamp)}
      />
    </svg>
  );
};

const LogoReveal = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logoOpacity = fade(frame, 0.15 * fps, 1.35 * fps);
  const logoProgress = fade(frame, 0.25 * fps, 1.7 * fps);
  const scale = interpolate(frame, [0.15 * fps, 1.65 * fps], [0.88, 1], {
    ...clamp,
    easing: softEase,
  });
  const titleOpacity = fade(frame, 1 * fps, 2.05 * fps);
  const exit = interpolate(frame, [2.95 * fps, 3.5 * fps], [0, -90], {
    ...clamp,
    easing: sharpEase,
  });

  return (
    <AbsoluteFill
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        transform: `translateY(${exit}px)`,
        opacity: interpolate(frame, [3.15 * fps, 3.6 * fps], [1, 0], clamp),
      }}
    >
      <div
        style={{
          opacity: logoOpacity,
          transform: `scale(${scale})`,
          filter: `blur(${interpolate(frame, [0, 1.4 * fps], [18, 0], clamp)}px)`,
        }}
      >
        <CodexMark progress={logoProgress} />
      </div>
      <div
        style={{
          marginTop: 36,
          opacity: titleOpacity,
          transform: `translateY(${slideY(frame, 0.9 * fps, 1.9 * fps, 22)}px)`,
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 92, fontWeight: 720, letterSpacing: 0 }}>OpenAI Codex</div>
        <div style={{ marginTop: 18, fontSize: 30, color: colors.muted }}>
          A coding agent that helps you build and ship with AI
        </div>
      </div>
    </AbsoluteFill>
  );
};

const TerminalPanel = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = 3.1 * fps;
  const opacity = fade(frame, start, start + 0.7 * fps);

  return (
    <div
      style={{
        position: 'absolute',
        left: 150,
        top: 150,
        width: 690,
        height: 620,
        opacity,
        transform: `translateY(${slideY(frame, start, start + fps, 54)}px)`,
        background: colors.panel,
        borderRadius: 8,
        boxShadow: '0 34px 80px rgba(17,19,21,0.2)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          height: 58,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '0 24px',
          borderBottom: '1px solid rgba(246,242,234,0.12)',
        }}
      >
        {[colors.coral, colors.amber, colors.green].map((color) => (
          <span key={color} style={{ width: 14, height: 14, borderRadius: 14, background: color }} />
        ))}
        <span style={{ marginLeft: 18, color: 'rgba(246,242,234,0.66)', fontSize: 18 }}>
          codex run
        </span>
      </div>
      <div style={{ padding: '34px 38px', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
        {codeLines.map((line, index) => {
          const lineStart = start + (0.42 + index * 0.32) * fps;
          const lineOpacity = fade(frame, lineStart, lineStart + 0.3 * fps);
          const cursor = frame > lineStart && frame < lineStart + 0.35 * fps ? '_' : '';

          return (
            <div
              key={line}
              style={{
                color: index === 0 ? colors.green : 'rgba(246,242,234,0.78)',
                fontSize: index === 0 ? 30 : 24,
                lineHeight: '48px',
                opacity: lineOpacity,
                transform: `translateX(${interpolate(frame, [lineStart, lineStart + 0.4 * fps], [-24, 0], {
                  ...clamp,
                  easing: softEase,
                })}px)`,
              }}
            >
              <span style={{ color: 'rgba(246,242,234,0.36)' }}>{index === 0 ? '$ ' : '  '}</span>
              {line}
              {cursor}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const CapabilityStack = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = 3.55 * fps;

  return (
    <div
      style={{
        position: 'absolute',
        right: 150,
        top: 158,
        width: 730,
      }}
    >
      <div
        style={{
          opacity: fade(frame, start, start + 0.65 * fps),
          transform: `translateY(${slideY(frame, start, start + 0.85 * fps)}px)`,
        }}
      >
        <div style={{ fontSize: 30, color: colors.green, fontWeight: 700, letterSpacing: 0 }}>
          Built for real engineering work
        </div>
        <div style={{ marginTop: 18, fontSize: 74, lineHeight: 1, fontWeight: 760, letterSpacing: 0 }}>
          From prompt to pull request.
        </div>
      </div>
      <div style={{ marginTop: 54, display: 'grid', gap: 18 }}>
        {capabilities.map((item, index) => {
          const cardStart = start + (0.65 + index * 0.18) * fps;
          const progress = fade(frame, cardStart, cardStart + 0.55 * fps);

          return (
            <div
              key={item.label}
              style={{
                height: 96,
                borderRadius: 8,
                background: 'rgba(255,255,255,0.58)',
                border: '1px solid rgba(17,19,21,0.1)',
                display: 'flex',
                alignItems: 'center',
                gap: 22,
                padding: '0 24px',
                opacity: progress,
                transform: `translateX(${interpolate(progress, [0, 1], [60, 0], clamp)}px)`,
              }}
            >
              <div style={{ width: 18, height: 56, borderRadius: 99, background: item.accent }} />
              <div style={{ fontSize: 30, fontWeight: 690 }}>{item.label}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const WorkflowScene = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = 6.65 * fps;
  const opacity = fade(frame, start, start + 0.55 * fps);
  const springIn = spring({ frame: Math.max(0, frame - start), fps, config: { damping: 18, stiffness: 92 } });

  return (
    <AbsoluteFill
      style={{
        opacity,
        alignItems: 'center',
        justifyContent: 'center',
        transform: `scale(${interpolate(springIn, [0, 1], [0.94, 1], clamp)})`,
      }}
    >
      <div style={{ width: 1500 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {workflow.map((label, index) => {
            const itemStart = start + (0.25 + index * 0.22) * fps;
            const itemOpacity = fade(frame, itemStart, itemStart + 0.35 * fps);
            const active = frame > start + (1.2 + index * 0.42) * fps;

            return (
              <div key={label} style={{ display: 'flex', alignItems: 'center' }}>
                <div
                  style={{
                    width: 248,
                    height: 248,
                    borderRadius: 8,
                    background: active ? colors.ink : 'rgba(255,255,255,0.66)',
                    border: '1px solid rgba(17,19,21,0.12)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: active ? colors.paper : colors.ink,
                    fontSize: 48,
                    fontWeight: 760,
                    opacity: itemOpacity,
                    transform: `translateY(${slideY(frame, itemStart, itemStart + 0.45 * fps, 44)}px)`,
                    boxShadow: active ? '0 24px 64px rgba(17,19,21,0.2)' : 'none',
                  }}
                >
                  {label}
                </div>
                {index < workflow.length - 1 ? (
                  <div
                    style={{
                      width: 138,
                      height: 2,
                      margin: '0 30px',
                      background: `linear-gradient(90deg, ${colors.green}, rgba(17,19,21,0.16))`,
                      transformOrigin: 'left center',
                      transform: `scaleX(${fade(frame, itemStart + 0.18 * fps, itemStart + 0.62 * fps)})`,
                      opacity: 0.8,
                    }}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
        <div
          style={{
            marginTop: 80,
            textAlign: 'center',
            fontSize: 44,
            color: colors.muted,
            opacity: fade(frame, start + 1.45 * fps, start + 2.05 * fps),
          }}
        >
          Codex keeps context moving across the whole delivery loop.
        </div>
      </div>
    </AbsoluteFill>
  );
};

const FinalScene = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = 9.45 * fps;
  const opacity = fade(frame, start, start + 0.7 * fps);

  return (
    <AbsoluteFill style={{ opacity, alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 52,
          transform: `translateY(${slideY(frame, start, start + 0.8 * fps, 42)}px)`,
        }}
      >
        <CodexMark progress={1} />
        <div>
          <div style={{ fontSize: 104, fontWeight: 780, letterSpacing: 0 }}>OpenAI Codex</div>
          <div style={{ marginTop: 22, display: 'flex', gap: 14 }}>
            {words.map((word, index) => {
              const wordStart = start + (0.45 + index * 0.15) * fps;
              return (
                <span
                  key={word}
                  style={{
                    borderRadius: 999,
                    padding: '13px 22px',
                    background: index % 2 === 0 ? colors.ink : colors.green,
                    color: colors.paper,
                    fontSize: 24,
                    fontWeight: 720,
                    opacity: fade(frame, wordStart, wordStart + 0.3 * fps),
                    transform: `translateY(${slideY(frame, wordStart, wordStart + 0.35 * fps, 18)}px)`,
                  }}
                >
                  {word}
                </span>
              );
            })}
          </div>
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: 92,
          width: '100%',
          textAlign: 'center',
          color: colors.muted,
          fontSize: 30,
          opacity: fade(frame, start + 1.25 * fps, start + 1.9 * fps),
        }}
      >
        Build and ship with AI, across app, editor, and terminal.
      </div>
    </AbsoluteFill>
  );
};

const SceneMask = ({
  children,
  start,
  end,
  style,
}: {
  children: ReactNode;
  start: number;
  end: number;
  style?: CSSProperties;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = interpolate(
    frame,
    [start * fps, (start + 0.45) * fps, (end - 0.45) * fps, end * fps],
    [0, 1, 1, 0],
    clamp,
  );

  return <AbsoluteFill style={{ opacity, ...style }}>{children}</AbsoluteFill>;
};

export const CodexPresentation = () => {
  return (
    <Shell>
      <LogoReveal />
      <SceneMask start={3.1} end={7.0}>
        <TerminalPanel />
        <CapabilityStack />
      </SceneMask>
      <SceneMask start={6.45} end={9.95}>
        <WorkflowScene />
      </SceneMask>
      <FinalScene />
    </Shell>
  );
};
