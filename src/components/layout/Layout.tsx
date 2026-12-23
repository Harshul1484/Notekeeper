import { Outlet } from "react-router";
import { Sidebar } from "./Sidebar";
import { TopNav } from "./TopNav";
import { Toasts } from "./Toasts";
import { useGlobalHotkeys } from "../../hooks/useGlobalHotkeys";
import { lazy, Suspense } from "react";
import { useUI } from "../../store/ui";
import { useSettings } from "../../lib/settings";

const SettingsDialog = lazy(() => import("./SettingsDialog").then((m) => ({ default: m.SettingsDialog })));
const SearchDialog = lazy(() => import("./SearchDialog").then((m) => ({ default: m.SearchDialog })));
const AddItemDialog = lazy(() => import("../library/AddItemDialog").then((m) => ({ default: m.AddItemDialog })));
const TemplatesDialog = lazy(() => import("../library/TemplatesDialog").then((m) => ({ default: m.TemplatesDialog })));
const PlayerBar = lazy(() => import("../listen/PlayerBar").then((m) => ({ default: m.PlayerBar })));
const Onboarding = lazy(() => import("./Onboarding").then((m) => ({ default: m.Onboarding })));

/** The app frame: fixed top nav, sidebar, and the scrolling main column. */
export function Layout() {
  useGlobalHotkeys();
  const settingsOpen = useUI((s) => s.settingsOpen);
  const searchOpen = useUI((s) => s.searchOpen);
  const addItemFor = useUI((s) => s.addItemFor);
  const templatesOpen = useUI((s) => s.templatesOpen);
  const onboarded = useSettings((s) => s.onboarded);
  return (
    <div className="relative flex h-screen flex-col overflow-hidden">
      <TopNav />
      <main className="max-h-screen flex-1">
        <div className="relative flex h-full">
          <Sidebar />
          <div
            id="main-scroll"
            className="mt-[10px] mr-[3px] flex h-auto w-full flex-col items-center overflow-x-hidden overflow-y-auto pt-[50px] pr-[18px] pl-[2px] [scrollbar-gutter:stable]"
          >
            <Outlet />
          </div>
        </div>
      </main>
      <Toasts />
      <Suspense fallback={null}>
        <PlayerBar />
        {settingsOpen && <SettingsDialog />}
        {searchOpen && <SearchDialog />}
        {addItemFor && <AddItemDialog categoryId={addItemFor} />}
        {templatesOpen && <TemplatesDialog />}
        {!onboarded && <Onboarding />}
      </Suspense>
    </div>
  );
}
