import { Suspense } from "react";

import { AppHeader } from "@/components/app-header";
import { StaffShell } from "@/components/staff/staff-shell";

export default function CalisanPage() {
  return (
    <>
      <AppHeader title="Çalışan" showLogout />
      <Suspense>
        <StaffShell />
      </Suspense>
    </>
  );
}
