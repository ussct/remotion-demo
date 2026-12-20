import {useLayoutEffect, useRef} from "react";
import {AbsoluteFill, useCurrentFrame} from "remotion";
import {drawCity} from "./cityScene";

const CityCanvas: React.FC = () => {
  const frame = useCurrentFrame();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Painted synchronously on every frame so Remotion never captures a stale
  // canvas. The backing store is fixed at the composition size.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawCity(ctx, frame, 1280, 720);
  }, [frame]);

  return (
    <AbsoluteFill style={{backgroundColor: "#05060f"}}>
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        style={{width: "100%", height: "100%", display: "block"}}
      />
    </AbsoluteFill>
  );
};

/**
 * Drone-orbit over a procedural city.
 * The camera circles the skyline while climbing from street level to the
 * sky, and the palette travels from deep night to a bright sunrise.
 */
export const City: React.FC = () => {
  return (
    <AbsoluteFill style={{backgroundColor: "#05060f"}}>
      <CityCanvas />
    </AbsoluteFill>
  );
};
