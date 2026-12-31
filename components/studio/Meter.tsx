"use client";

import { useEffect, useRef } from "react";
import type { Engine } from "@/components/studio/engine";

// A level meter: a thin bar that follows how loud a track, or the whole mix, is right now.
// It turns red when the sound reaches the top, which is the only time red means "too loud".
export function Meter({ engine, trackId, className = "" }: { engine: Engine; trackId?: string; className?: string }) {
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let frame = 0;
    let shown = 0;
    const draw = () => {
      const peak = engine.level(trackId);
      // The bar jumps up at once and falls back slowly, like a studio meter
      shown = Math.max(peak, shown * 0.9);
      // 0 to 1 across 48 decibels
      const amount = shown > 0.004 ? Math.min(1, 1 + (20 * Math.log10(shown)) / 48) : 0;
      if (bar.current) {
        bar.current.style.transform = `scaleX(${amount.toFixed(3)})`;
        bar.current.style.background = shown >= 0.98 ? "var(--record)" : "var(--ink)";
      }
      frame = engine.getPlaying() || shown > 0.004 ? requestAnimationFrame(draw) : 0;
    };
    const wake = () => { if (!frame && engine.getPlaying()) frame = requestAnimationFrame(draw); };
    wake();
    const stop = engine.subscribe(wake);
    return () => { stop(); cancelAnimationFrame(frame); };
  }, [engine, trackId]);

  return (
    <span aria-hidden className={`block h-[3px] bg-rule overflow-hidden ${className}`}>
      <span ref={bar} className="block h-full origin-left" style={{ transform: "scaleX(0)", background: "var(--ink)" }} />
    </span>
  );
}
