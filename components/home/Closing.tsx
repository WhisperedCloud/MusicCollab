import Link from "next/link";

const NEXT: [string, string, string][] = [["Create your account", "An email and a password. It takes a minute.", "Now"], ["Make your profile", "Your skills, your genres, a sample of how you sound.", "Next"], ["Start your song", "Upload what you have and say which part is missing.", "Then"]];

// The last section of every public page: one invitation, and the three steps that follow it.
// The first step is drawn as an open part, because it is the one waiting for the reader.
export function Closing({ title = "Your part is open." }: { title?: string }) {
  return (
    <section className="rule-top">
      <div className="page section grid12 gap-y-12 items-start">
        <div className="col-span-4 md:col-span-12 lg:col-span-6">
          <p className="mono open">Your first song · Free plan</p>
          <h2 className="t-display mt-6">{title}</h2>
          <p className="t-lead text-muted mt-6 max-w-[26rem]">Create a free account and start your first song.</p>
          <p className="mt-9"><Link href="/join" className="btn btn-lg max-sm:w-full">Start a song, free</Link></p>
        </div>
        <div className="col-span-4 md:col-span-12 lg:col-span-5 lg:col-start-8">
          <h3 className="mono text-muted pb-3 border-b border-ink font-sans">What happens next</h3>
          <ol>
            {NEXT.map(([step, text, when], i) => (
              <li key={step} className={`grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-baseline gap-x-3 py-5 border-b ${i === 0 ? "border-dashed !border-record" : "border-rule"}`}>
                <span aria-hidden className={`mono num ${i === 0 ? "text-record" : "text-muted"}`}>{String(i + 1).padStart(2, "0")}</span>
                <span><span className={`block font-serif text-[1.3125rem] leading-snug tracking-[-0.01em] ${i === 0 ? "text-record" : ""}`}>{step}</span><span className="block text-muted mt-1.5">{text}</span></span>
                <span className={`mono ${i === 0 ? "text-record" : "text-muted"}`}>{when}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
