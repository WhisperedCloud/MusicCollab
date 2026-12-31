"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loading } from "@/components/ui";
import { useAuth } from "@/lib/context/AuthContext";

// Shows its content only to someone who is signed in; everyone else goes to the sign-in page
export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [loading, user, router]);
  if (loading || !user) return <div className="page"><Loading /></div>;
  return <>{children}</>;
}
