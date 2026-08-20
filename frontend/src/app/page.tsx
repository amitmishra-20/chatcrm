"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppContext } from "@/contexts/AppContext";
import ShellSkeleton from "@/components/features/shell/ShellSkeleton";

export default function Home() {
  const { authHydrated, token } = useAppContext();
  const router = useRouter();

  useEffect(() => {
    if (!authHydrated) return;
    if (token) {
      router.replace("/chat");
    }
  }, [authHydrated, token, router]);

  if (!authHydrated) {
    return <ShellSkeleton />;
  }

  return null;
}
