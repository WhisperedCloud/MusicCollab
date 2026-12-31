import Logo from "@/components/Logo";
import { TrackSheet, type Line } from "@/components/TrackSheet";

// The frame of every account page: the form on a sheet on one side, and the track sheet it fills in on the other
export function AuthShell({ children, label, saying, sheet }: { children: React.ReactNode; label: string; saying: string; sheet: { title: string; meta: string; lines: Line[]; foot: string } }) {
  return (
    <main id="content" className="flex-1 grid lg:grid-cols-2">
      <div className="bg-sheet lg:border-r border-rule flex flex-col px-[max(1.25rem,4vw)] lg:px-16 pt-6 pb-16">
        <p className="h-16 flex items-center"><Logo /></p>
        <div className="w-full max-w-[24rem] mx-auto my-auto pt-10">{children}</div>
      </div>
      <aside aria-label={label} className="flex flex-col justify-center px-[max(1.25rem,4vw)] lg:px-16 py-16 max-lg:border-t border-rule">
        <div className="w-full max-w-[32rem] mx-auto">
          <p className="mono text-muted">{label}</p>
          <p className="serif t-h3 mt-4 max-w-[24rem]">{saying}</p>
          <TrackSheet className="mt-8" title={sheet.title} meta={sheet.meta} lines={sheet.lines} foot={<p className="mono text-muted">{sheet.foot}</p>} />
        </div>
      </aside>
    </main>
  );
}
