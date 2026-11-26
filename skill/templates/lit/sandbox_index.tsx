// Sandbox entry for the hacker-gold short.
import React from "react";
import { Composition, registerRoot } from "remotion";
import { HackerGoldShort, HACKER_FRAMES } from "../../videos/hackergold/HackerGold";

const Root: React.FC = () => (
  <>
    <Composition id="HackerGoldShort" component={HackerGoldShort} durationInFrames={HACKER_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
registerRoot(Root);
