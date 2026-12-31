"use client";

import Link from "next/link";
import { Pause, Play, X } from "lucide-react";
import { Cover } from "@/components/ui";
import { clock, usePlayer } from "@/lib/player";

// The song that is playing. It stays at the bottom of the screen from page to page.
export default function PlayerBar() {
  const { track, playing, time, duration, failed, toggle, seek, close } = usePlayer();
  if (!track) return null;
  return (
    <div role="region" aria-label="Now playing" className="sticky bottom-0 z-40 bg-sheet border-t border-ink">
      <div className="page h-16 flex items-center gap-3 md:gap-4">
        <Cover id={track.id} className="w-11 h-11 shrink-0" />
        <div className="min-w-0 w-32 md:w-52 leading-tight">
          <p className="font-medium truncate">{track.title}</p>
          {track.artist && (track.href ? <Link href={track.href} className="block t-small text-muted truncate hover:underline">{track.artist}</Link> : <p className="t-small text-muted truncate">{track.artist}</p>)}
        </div>
        <button type="button" className="icon-btn !text-ink border border-ink" aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`} onClick={() => toggle(track)}>{playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}</button>
        {failed ? <p role="alert" className="flex-1 text-record t-small">This song could not be played.</p> : (
          <>
            <input type="range" aria-label="Position in the song" className="flex-1 max-sm:hidden" min={0} max={duration || 1} step={0.1} value={Math.min(time, duration || 1)} onChange={(e) => seek(Number(e.target.value))} style={{ "--fill": `${duration ? (time / duration) * 100 : 0}%` } as React.CSSProperties} />
            <p className="mono num text-muted whitespace-nowrap ml-auto">{clock(time)} / {clock(duration)}</p>
          </>
        )}
        <button type="button" className="icon-btn" aria-label="Close the player" onClick={close}><X size={18} /></button>
      </div>
    </div>
  );
}
