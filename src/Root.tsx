import { Composition } from "remotion";
import { City } from "./City";
import { Demo } from "./Demo";

// Each <Composition> is an entry in the Remotion Studio sidebar.
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Demo"
        component={Demo}
        width={1280}
        height={720}
        fps={30}
        durationInFrames={150}
      />
      <Composition
        id="City"
        component={City}
        width={1280}
        height={720}
        fps={30}
        durationInFrames={450}
      />
    </>
  );
};
