"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Dialog } from "@/components/studio/Dialog";

// The top of the studio: the way back, the song's title and tempo, and everything that is not editing:
// settings, the tuner, members, asking for a part, and the two ways to finish.
export function StudioHeader({ projectId, title, bpm, timeSignature, live, memberCount, unread, canMix, downloading, onSettings, onTuner, onMembers, onDownload, onPublish, onPanel }: {
  projectId: string;
  title: string;
  bpm: number;
  timeSignature: string;
  // Whether changes from other members are arriving
  live: boolean;
  memberCount: number;
  unread: number;
  canMix: boolean;
  downloading: boolean;
  onSettings: () => void;
  onTuner: () => void;
  onMembers: () => void;
  onDownload: () => void;
  onPublish: () => void;
  onPanel: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const pick = (action: () => void) => () => { setMenu(false); action(); };
  const wide = "btn btn-quiet btn-sm";
  const row = "btn btn-quiet w-full !justify-start";

  return (
    <header className="shrink-0 bg-paper border-b border-ink flex items-center gap-2 h-14 lg:h-16 pl-1.5 pr-3 lg:pr-5">
      <Link href="/dashboard" className="icon-btn" aria-label="Back to your songs"><ArrowLeft size={20} /></Link>
      <div className="min-w-0 flex-1 leading-tight">
        <h1 className="font-serif text-[1.3125rem] tracking-[-0.015em] truncate">{title}</h1>
        <p className="mono num text-muted truncate">
          <button type="button" className="link max-lg:hidden" aria-label={`${bpm} BPM · ${timeSignature}. Open song settings`} onClick={onSettings}>{bpm} BPM · {timeSignature}</button>
          <span className="lg:hidden">{bpm} BPM · {timeSignature}</span>
          {" · "}<span role="status">{live ? "Live" : "Not connected"}</span>
        </p>
      </div>

      <div className="max-lg:hidden flex items-center gap-2">
        <button type="button" className={wide} onClick={onTuner}>Tuner</button>
        <button type="button" className={wide} onClick={onMembers}>Members <span className="font-mono num text-muted">{memberCount}</span></button>
        <Link href={`/community/collabs?project=${projectId}`} className={wide}>Post what this song needs</Link>
        <button type="button" className={wide} disabled={!canMix || downloading} onClick={onDownload}>{downloading ? "Mixing…" : "Download mix"}</button>
        <button type="button" className="btn btn-sm" disabled={!canMix} onClick={onPublish}>Publish</button>
      </div>

      <div className="lg:hidden flex items-center gap-2">
        <button type="button" className="btn btn-quiet btn-sm !min-h-11" onClick={onPanel}>
          Mix
          {unread > 0 && <span className="count" aria-label={`${unread} new chat messages`}>{unread}</span>}
        </button>
        <button type="button" className="btn btn-sm !min-h-11" aria-haspopup="dialog" onClick={() => setMenu(true)}>Menu</button>
      </div>

      <Dialog open={menu} onClose={() => setMenu(false)} title={title}>
        <div className="space-y-2">
          <button type="button" className="btn w-full" disabled={!canMix} onClick={pick(onPublish)}>Publish</button>
          <button type="button" className={row} disabled={!canMix || downloading} onClick={pick(onDownload)}>{downloading ? "Mixing…" : "Download mix"}</button>
          <Link href={`/community/collabs?project=${projectId}`} className={row}>Post what this song needs</Link>
          <button type="button" className={row} onClick={pick(onMembers)}>Members <span className="font-mono num text-muted">{memberCount}</span></button>
          <button type="button" className={row} onClick={pick(onTuner)}>Tuner</button>
          <button type="button" className={row} onClick={pick(onSettings)}>Song settings: {bpm} BPM · {timeSignature}</button>
        </div>
      </Dialog>
    </header>
  );
}
