import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadNotoSansSC } from "@remotion/google-fonts/NotoSansSC";

// Google Fonts block the render until they are ready (loadFont uses delayRender()
// internally), so the text never renders in a fallback face.
const inter = loadInter("normal", {
  weights: ["400", "600", "800"],
  subsets: ["latin"],
});

const noto = loadNotoSansSC("normal", {
  weights: ["400", "500", "700"],
  subsets: ["chinese-simplified", "latin"],
});

/**
 * Slow-drifting colour blobs. Each blob only needs the frame for its own
 * movement, so the animation stays local to this component.
 */
const Backdrop: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill
      style={{
        background:
          "linear-gradient(135deg, #07071A 0%, #120C2E 55%, #1B1140 100%)",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: -340,
          top: -460,
          width: 1100,
          height: 1100,
          borderRadius: "50%",
          background:
            "radial-gradient(closest-side, rgba(124,92,255,0.55) 0%, rgba(124,92,255,0.18) 45%, rgba(124,92,255,0) 72%)",
          translate: interpolate(frame, [0, 150], ["-70px -50px", "90px 70px"]),
          scale: interpolate(frame, [0, 150], [1, 1.16]),
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 760,
          top: 300,
          width: 900,
          height: 900,
          borderRadius: "50%",
          background:
            "radial-gradient(closest-side, rgba(232,121,249,0.42) 0%, rgba(232,121,249,0.14) 45%, rgba(232,121,249,0) 72%)",
          translate: interpolate(frame, [0, 150], ["70px 60px", "-80px -50px"]),
          scale: interpolate(frame, [0, 150], [1.1, 1]),
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.45) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};

/** Small brand lockup that fades in from the top. */
const Brand: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 200 } });

  return (
    <div
      style={{
        position: "absolute",
        top: 60,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: 16,
        opacity: interpolate(enter, [0, 1], [0, 1]),
        translate: interpolate(enter, [0, 1], ["0px -16px", "0px 0px"]),
      }}
    >
      <div
        style={{
          width: 46,
          height: 46,
          borderRadius: 14,
          background: "linear-gradient(135deg, #8B7CF6, #E879F9)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: noto.fontFamily,
          fontWeight: 700,
          fontSize: 24,
          color: "#FFFFFF",
          boxShadow: "0 12px 30px rgba(139,124,246,0.45)",
        }}
      >
        拾
      </div>
      <span
        style={{
          fontFamily: noto.fontFamily,
          fontWeight: 500,
          fontSize: 28,
          color: "#D9D3F5",
          letterSpacing: 2,
        }}
      >
        拾词
        <span
          style={{
            fontFamily: inter.fontFamily,
            fontWeight: 600,
            letterSpacing: 0,
            marginLeft: 12,
          }}
        >
          WordMemo
        </span>
      </span>
    </div>
  );
};

/** The glass card that carries the word of the day. */
const WordCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({
    frame: frame - 6,
    fps,
    config: { damping: 200, stiffness: 110, mass: 0.9 },
  });
  const wordIn = spring({
    frame: frame - 16,
    fps,
    config: { damping: 200, stiffness: 120, mass: 0.8 },
  });
  const translationIn = spring({
    frame: frame - 28,
    fps,
    config: { damping: 200, stiffness: 120, mass: 0.8 },
  });
  const pillIn = spring({
    frame: frame - 62,
    fps,
    config: { damping: 200, stiffness: 140, mass: 0.7 },
  });

  return (
    <div
      style={{
        width: 900,
        padding: "52px 64px",
        borderRadius: 44,
        background:
          "linear-gradient(160deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0.035) 100%)",
        border: "1px solid rgba(255,255,255,0.16)",
        boxShadow:
          "0 40px 120px rgba(8,4,30,0.75), inset 0 1px 0 rgba(255,255,255,0.14)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        opacity: interpolate(cardIn, [0, 1], [0, 1]),
        translate: interpolate(cardIn, [0, 1], ["0px 48px", "0px 0px"]),
        scale: interpolate(cardIn, [0, 1], [0.94, 1]),
      }}
    >
      <div
        style={{
          fontFamily: inter.fontFamily,
          fontWeight: 600,
          fontSize: 20,
          letterSpacing: 6,
          textTransform: "uppercase",
          color: "#A79BE0",
          opacity: interpolate(frame, [12, 28], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Word of the day
      </div>

      <div
        style={{
          marginTop: 14,
          fontFamily: inter.fontFamily,
          fontWeight: 800,
          fontSize: 108,
          lineHeight: 1.05,
          letterSpacing: -2,
          backgroundImage:
            "linear-gradient(180deg, #FFFFFF 20%, #C7B8FF 100%)",
          backgroundClip: "text",
          WebkitBackgroundClip: "text",
          color: "transparent",
          opacity: interpolate(wordIn, [0, 1], [0, 1]),
          translate: interpolate(wordIn, [0, 1], ["0px 26px", "0px 0px"]),
        }}
      >
        serendipity
      </div>

      <div
        style={{
          marginTop: 18,
          fontFamily: noto.fontFamily,
          fontWeight: 400,
          fontSize: 34,
          color: "#C3BBE8",
          opacity: interpolate(translationIn, [0, 1], [0, 1]),
          translate: interpolate(translationIn, [0, 1], ["0px 18px", "0px 0px"]),
        }}
      >
        n. 意外发现美好事物的能力
      </div>

      <div
        style={{
          marginTop: 30,
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "12px 26px",
          borderRadius: 999,
          background: "rgba(139,124,246,0.18)",
          border: "1px solid rgba(167,155,224,0.45)",
          opacity: interpolate(pillIn, [0, 1], [0, 1]),
          translate: interpolate(pillIn, [0, 1], ["0px 14px", "0px 0px"]),
        }}
      >
        <div
          style={{
            width: 22,
            height: 22,
            borderRadius: "50%",
            background: "linear-gradient(135deg, #8B7CF6, #E879F9)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: inter.fontFamily,
            fontSize: 14,
            fontWeight: 800,
            color: "#FFFFFF",
          }}
        >
          ✓
        </div>
        <span
          style={{
            fontFamily: noto.fontFamily,
            fontWeight: 500,
            fontSize: 22,
            color: "#E4DEFB",
          }}
        >
          已存入拾词本
        </span>
      </div>
    </div>
  );
};

/** Thin timeline hint that fills across the whole 5 seconds. */
const ProgressLine: React.FC = () => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [0, 149], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        bottom: 54,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          width: 520,
          height: 4,
          borderRadius: 999,
          background: "rgba(255,255,255,0.14)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${progress * 100}%`,
            height: "100%",
            borderRadius: 999,
            background: "linear-gradient(90deg, #8B7CF6, #E879F9)",
          }}
        />
      </div>
    </div>
  );
};

export const Demo: React.FC = () => {
  return (
    <AbsoluteFill style={{ fontFamily: inter.fontFamily }}>
      <Backdrop />
      <Brand />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <WordCard />
      </AbsoluteFill>
      <ProgressLine />
    </AbsoluteFill>
  );
};
