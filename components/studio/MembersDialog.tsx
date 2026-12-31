"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui";
import { errorText } from "@/lib/community";
import { Dialog } from "@/components/studio/Dialog";
import type { Member } from "@/components/studio/types";

// The server's answers to an invitation, in our own words
const inviteError = (problem: unknown) => {
  const message = errorText(problem);
  if (message.includes("not found")) return "No account uses that email. They need to create one first.";
  if (message.includes("already")) return "That person is already a member.";
  return message;
};

// Who can open this song, and a form to add someone by the email of their account
export function MembersDialog({ open, members, ownerId, me, nameOf, onInvite, onClose }: {
  open: boolean;
  members: Member[];
  ownerId: string;
  me: string;
  nameOf: (userId: string) => string;
  onInvite: (email: string) => Promise<void>;
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setAdded(false);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter the email of their CollabMusic account.");
    setBusy(true);
    setError("");
    try {
      await onInvite(email.trim());
      setEmail("");
      setAdded(true);
    } catch (problem) {
      setError(inviteError(problem));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Members">
      <p className="text-muted">Only members can open this song, change it or hear its audio.</p>
      <ul className="mt-4 border-t border-rule">
        {members.map((member) => (
          <li key={member.id} className="flex items-center gap-3 py-2.5 border-b border-rule">
            <Avatar name={nameOf(member.userId)} size="sm" />
            <span className="min-w-0 flex-1 font-medium truncate">{nameOf(member.userId)}{member.userId === me && <span className="font-normal text-muted"> (you)</span>}</span>
            <span className="mono text-muted">{member.userId === ownerId ? "Owner" : "Member"}</span>
          </li>
        ))}
      </ul>

      <form onSubmit={submit} noValidate className="mt-6">
        <label htmlFor="member-email" className="label">Add a member by email</label>
        <div className="flex gap-2">
          <input id="member-email" type="email" className="field" value={email} autoComplete="off" aria-invalid={!!error} aria-describedby={error ? "member-email-error" : "member-email-hint"} onChange={(event) => { setEmail(event.target.value); setError(""); }} />
          <button type="submit" className="btn" disabled={busy}>{busy ? "Adding…" : "Add"}</button>
        </div>
        {error
          ? <p id="member-email-error" role="alert" className="error">{error}</p>
          : <p id="member-email-hint" className="hint">{added ? "Added. They can open the song now." : "Use the email of their CollabMusic account. They can open the song as soon as you add them."}</p>}
      </form>
    </Dialog>
  );
}
