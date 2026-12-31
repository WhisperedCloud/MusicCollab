import Link from "next/link";
import PublicNav, { PublicFooter } from "@/components/PublicNav";

export default function SongNotFound() {
  return (
    <>
      <PublicNav />
      <main id="content" className="flex-1 page pt-14 md:pt-24 pb-20">
        <p className="mono text-muted">Published song</p>
        <h1 className="t-h2 mt-5">This song is not here.</h1>
        <p className="t-lead text-muted mt-4 max-w-[30rem]">It may have been deleted by the person who published it, or the link may be incomplete.</p>
        <p className="mt-8"><Link href="/" className="btn">Go to CollabMusic</Link></p>
      </main>
      <PublicFooter />
    </>
  );
}
