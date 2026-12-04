import React from "react";
import { AbsoluteFill } from "remotion";
import { World2D } from "./components/World2D";
import { AnimatedCaptions } from "./components/AnimatedCaptions";
import { Soundtrack } from "./audio/Soundtrack";

export const MainSequence: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#141210" }}>
      <World2D muteSfx />
      <AnimatedCaptions />
      <Soundtrack />
    </AbsoluteFill>
  );
};

export default MainSequence;
