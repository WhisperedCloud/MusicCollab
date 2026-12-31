"use client";

import { Pause, Play } from "lucide-react";
import { Wave } from "@/components/ui";
import { SERVER_URL } from "@/lib/api";
import type { Person, ProfileSample } from "@/lib/community";
import { shortDate } from "@/lib/format";
import { usePlayer } from "@/lib/player";

// One audio sample as a ruled row: play it in the shared player, read its title, see its shape.
// Anything passed as children (for example a delete control) sits at the end of the row.
export function SampleRow({ sample, owner, children }: { sample: ProfileSample; owner: Person; children?: React.ReactNode }) {
  const current = usePlayer((state) => state.track?.id === sample.id);
  const playing = usePlayer((state) => state.playing) && current;
  const failed = usePlayer((state) => state.failed) && current;
  const toggle = usePlayer((state) => state.toggle);

  const play = () => toggle({
    id: sample.id,
    src: `${SERVER_URL}${sample.fileUrl}`,
    title: sample.title,
    artist: owner.displayName,
    href: `/community/people/${owner.userId}`,
  });

  return (
    <li className="rise border-b border-rule py-2 flex flex-wrap items-center gap-x-3 gap-y-1">
      <button type="button" className="icon-btn border border-rule-strong bg-sheet text-ink" aria-label={`${playing ? "Pause" : "Play"} ${sample.title}`} onClick={play}>
        {playing ? <Pause size={18} /> : <Play size={18} />}
      </button>
      <div className="min-w-0 flex-1">
        <p className="font-medium truncate">{sample.title}</p>
        {failed
          ? <p role="alert" className="t-small text-record">This sample could not be played.</p>
          : <p className="mono text-muted">Added {shortDate(sample.createdAt)}</p>}
      </div>
      <Wave id={sample.id} count={36} className={`max-sm:hidden h-8 w-36 ${current ? "text-ink" : "text-muted"}`} />
      {children}
    </li>
  );
}
