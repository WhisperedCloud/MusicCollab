import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";

export const metadata: Metadata = { title: "Start a song · CollabMusic" };

export default function JoinPage() {
  return <AuthForm mode="join" />;
}
