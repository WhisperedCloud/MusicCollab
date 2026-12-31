import type { Metadata } from "next";
import Link from "next/link";
import PublicNav, { PublicFooter } from "@/components/PublicNav";
import { PLANS } from "@/lib/plans";

export const metadata: Metadata = { title: "Plans · CollabMusic", description: "Start on the Free plan. A Pro plan is planned; its price is not set." };

export default function PlansPage() {
  return (
    <>
      <PublicNav />
      <main id="content" className="flex-1">
        <div className="page pt-14 md:pt-24 pb-20 md:pb-32">
          <h1 className="t-display">Plans</h1>
          <p className="t-lead text-muted mt-5">Start on Free. Pro comes later.</p>
          <div className="grid12 gap-y-10 mt-12 md:mt-16">
            {PLANS.map((plan) => {
              const free = plan.id === "FREE";
              return (
                <section key={plan.id} aria-labelledby={plan.id} className={`sheet col-span-4 md:col-span-6 flex flex-col ${free ? "!border-ink" : ""}`}>
                  <div className="flex items-baseline justify-between gap-4 px-5 md:px-8 py-5 border-b border-ink">
                    <h2 id={plan.id} className="t-h3">{plan.name}</h2>
                    <p className={`mono ${free ? "" : "text-muted"}`}>{free ? "Available now" : "Not on sale yet"}</p>
                  </div>
                  <p className="px-5 md:px-8 pt-6 text-muted">{plan.summary}</p>
                  <ul className="px-5 md:px-8 mt-4">{plan.features.map((feature) => <li key={feature} className="py-3 border-b border-rule">{feature}</li>)}</ul>
                  <div className="mt-auto px-5 md:px-8 py-7">
                    {free ? <Link href="/join" className="btn btn-lg max-md:w-full">Start a song, free</Link> : <p className="text-muted">The price is not set yet. Start on Free; nothing you make will be lost when Pro arrives.</p>}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
