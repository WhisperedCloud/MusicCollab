import Link from "next/link";
import { Avatar, Tags } from "@/components/ui";
import type { Person } from "@/lib/community";

// One musician as a ruled row in a list: name, a line about them, skills and genres. The name opens their page.
export function PersonRow({ person, index = 0, compact = false }: { person: Person & { bio?: string }; index?: number; compact?: boolean }) {
  const labels = [...person.instruments, ...person.genres];
  return (
    <li className="rise border-b border-rule py-4 flex items-start gap-3" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
      <Avatar name={person.displayName} size={compact ? "sm" : "md"} />
      <div className="min-w-0 flex-1">
        <Link href={`/community/people/${person.userId}`} className="inline-flex items-center min-h-8 max-w-full font-medium hover:underline underline-offset-4">
          <span className="truncate">{person.displayName}</span>
        </Link>
        {!compact && person.bio && <p className="text-muted line-clamp-2 max-w-[38rem]">{person.bio}</p>}
        {labels.length > 0 && <div className="mt-2"><Tags items={compact ? labels.slice(0, 4) : labels} /></div>}
      </div>
    </li>
  );
}
