import { Composition } from 'remotion';
import { CodexPresentation } from './CodexPresentation';

export const RemotionRoot = () => {
  return (
    <Composition
      id="CodexPresentation"
      component={CodexPresentation}
      durationInFrames={360}
      fps={30}
      width={1920}
      height={1080}
    />
  );
};
