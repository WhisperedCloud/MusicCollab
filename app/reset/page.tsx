import { Suspense } from "react";
import type { Metadata } from "next";
import { ResetForm } from "@/components/ResetForms";

// The link carries a secret, so this page is kept out of search engines and sends no referrer
export const metadata: Metadata = { title: "Choose a new password · CollabMusic", robots: { index: false }, referrer: "no-referrer" };

export default function ResetPage() {
  return <Suspense><ResetForm /></Suspense>;
}
