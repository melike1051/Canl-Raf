"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

export function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/");
      router.refresh();
    }
  }

  return (
    <Button
      variant="ghost"
      onClick={logout}
      disabled={busy}
      className="h-12 px-3 text-base text-primary-foreground hover:bg-white/10 hover:text-primary-foreground"
    >
      <LogOut className="size-5" />
      Çıkış
    </Button>
  );
}
