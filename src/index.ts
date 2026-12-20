// This is the entry file Remotion uses to find the compositions.
// npx remotion render Demo out/demo.mp4

import { registerRoot } from "remotion";
import { RemotionRoot } from "./Root";

registerRoot(RemotionRoot);
