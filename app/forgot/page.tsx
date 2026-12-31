import type { Metadata } from "next";
import { ForgotForm } from "@/components/ResetForms";

export const metadata: Metadata = { title: "Forgot your password · CollabMusic" };

export default function ForgotPage() {
  return <ForgotForm />;
}
