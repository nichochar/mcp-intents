import React from "react";
import { Composition } from "remotion";
import {
  PROTOCOL_VIDEO_DURATION_FRAMES,
} from "./data/protocol-explainer-data.js";
import { SCENARIO_STORYBOARDS } from "./data/scenarios-data.js";
import { IcpProtocolExplainer } from "./IcpProtocolExplainer.js";
import { ScenarioExplainer } from "./ScenarioExplainer.js";
import {
  VIDEO_DURATION_FRAMES,
  VIDEO_FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
} from "./kit/tokens.js";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="mcp-intents-explainer"
        component={IcpProtocolExplainer}
        durationInFrames={PROTOCOL_VIDEO_DURATION_FRAMES}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
      />
      {SCENARIO_STORYBOARDS.map((scenario) => (
        <Composition
          key={scenario.slug}
          id={scenario.slug}
          component={ScenarioExplainer}
          durationInFrames={VIDEO_DURATION_FRAMES}
          fps={VIDEO_FPS}
          width={VIDEO_WIDTH}
          height={VIDEO_HEIGHT}
          defaultProps={{ scenario }}
        />
      ))}
    </>
  );
};
