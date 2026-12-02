"use client";
import { drawTutorialFrame } from "@/lib/tutorial-frame";
import { useRef, useEffect } from "react";
import { usePreferences } from "./preferences";
export function TutorialVideo({ game }: { game: string }) {
  const video = useRef<HTMLVideoElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const { preferences, reduceMotion } = usePreferences();
  useEffect(() => {
    const v = video.current,
      c = canvas.current;
    if (!v || !c || reduceMotion) return;
    let frame = 0,
      last = 0;
    const ctx = c.getContext("2d");
    v.play().catch(() => {});
    function draw(time: number) {
      if (time - last >= 1000 / preferences.fps) {
        drawTutorialFrame(v!, ctx);
        last = time;
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      v.pause();
    };
  }, [game, preferences.fps, reduceMotion]);
  return (
    <div className="tutorial-video">
      <video
        ref={video}
        src={game === "ten-seconds" ? "./promo-clips/ten-seconds.mp4" : `./tutorials/${game}.mp4`}
        muted
        loop
        playsInline
        controls={reduceMotion}
        style={reduceMotion ? { width: "100%" } : { display: "none" }}
      />
      <canvas
        style={{ display: reduceMotion ? "none" : "block" }}
        ref={canvas}
        width={320}
        height={320}
        role="img"
        aria-label={game}
      />
    </div>
  );
}
