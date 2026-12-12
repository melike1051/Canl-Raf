import { Suspense } from "react";

import { AppHeader } from "@/components/app-header";
import { PanelShell } from "@/components/panel/panel-shell";

export default function PanelPage() {
  return (
    <>
      <AppHeader title="Toptancı paneli" showLogout />
      <Suspense>
        <PanelShell />
      </Suspense>
    </>
  );
}
