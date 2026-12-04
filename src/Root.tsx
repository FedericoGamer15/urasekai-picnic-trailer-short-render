import React from "react";
import { Composition } from "remotion";
import { MainSequence } from "./MainSequence";
import { World2D, SfxLayer, FPS, TOTAL_FRAMES } from "./components/World2D";
import { Soundtrack } from "./audio/Soundtrack";

const FullAudioTrack: React.FC = () => (
  <>
    <Soundtrack />
    <SfxLayer />
  </>
);

export const Root: React.FC = () => {
  return (
    <>
      <Composition
        id="ManhwaVideo"
        component={MainSequence}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="World2D"
        component={World2D}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="World2DAudio"
        component={FullAudioTrack}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={100}
        height={100}
      />
    </>
  );
};

export default Root;
