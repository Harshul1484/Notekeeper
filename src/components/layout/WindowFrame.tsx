import { lazy, Suspense, type ReactNode } from "react";
import { useUI } from "../../store/ui";
import { Toasts } from "./Toasts";
import { TopNav } from "./TopNav";

const SettingsDialog = lazy(() => import("./SettingsDialog").then((m) => ({ default: m.SettingsDialog })));
const SearchDialog = lazy(() => import("./SearchDialog").then((m) => ({ default: m.SearchDialog })));

/**
 * Frame for the full-window routes (reader, item panel, notebook, canvas): same top nav, no sidebar.
 */
export function WindowFrame({ crumb, right, children, className }: { crumb?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  const settingsOpen = useUI((s) => s.settingsOpen);
  const searchOpen = useUI((s) => s.searchOpen);
  return (
    <div className={"relative flex h-screen flex-col overflow-hidden " + (className ?? "")}>
      <TopNav crumb={crumb} right={right} />
      <main className="min-h-0 flex-1 pt-[59px]">{children}</main>
      <Toasts />
      <Suspense fallback={null}>
        {settingsOpen && <SettingsDialog />}
        {searchOpen && <SearchDialog />}
      </Suspense>
    </div>
  );
}
