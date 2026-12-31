"use client";

import { useParams } from "next/navigation";
import ProtectedRoute from "@/components/ProtectedRoute";
import Studio from "@/components/studio/Studio";

// The studio for one song. It fills the screen, outside the frame the other signed-in pages share.
export default function StudioPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <ProtectedRoute>
      <Studio key={id} id={id} />
    </ProtectedRoute>
  );
}
