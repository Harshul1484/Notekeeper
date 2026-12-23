import { lazy, Suspense, useEffect } from "react";
import { Route, Routes } from "react-router";
import { Layout } from "./components/layout/Layout";
import { useSettings } from "./lib/settings";
import { RecentPage } from "./pages/RecentPage";
import { CategoryPage } from "./pages/CategoryPage";

const ReadingListPage = lazy(() => import("./pages/ReadingListPage").then((m) => ({ default: m.ReadingListPage })));
const DiscoverPage = lazy(() => import("./pages/DiscoverPage").then((m) => ({ default: m.DiscoverPage })));
const ListenPage = lazy(() => import("./pages/ListenPage").then((m) => ({ default: m.ListenPage })));
const TrashPage = lazy(() => import("./pages/TrashPage").then((m) => ({ default: m.TrashPage })));
const ReaderPage = lazy(() => import("./pages/ReaderPage").then((m) => ({ default: m.ReaderPage })));
const NotebookPage = lazy(() => import("./pages/NotebookPage").then((m) => ({ default: m.NotebookPage })));
const ItemPanelPage = lazy(() => import("./pages/ItemPanelPage").then((m) => ({ default: m.ItemPanelPage })));
const CanvasPage = lazy(() => import("./pages/CanvasPage").then((m) => ({ default: m.CanvasPage })));
const BrochurePage = lazy(() => import("./pages/DocsPages").then((m) => ({ default: m.BrochurePage })));
const GuidePage = lazy(() => import("./pages/DocsPages").then((m) => ({ default: m.GuidePage })));

export default function App() {
  const theme = useSettings((s) => s.theme);
  const fontSize = useSettings((s) => s.fontSize);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.setProperty("--reader-font-size", `${fontSize}px`);
    const bg = getComputedStyle(document.documentElement).getPropertyValue("--background-color").trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bg);
  }, [theme, fontSize]);

  return (
    <Suspense fallback={null}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<RecentPage />} />
          <Route path="reading-list" element={<ReadingListPage />} />
          <Route path="discover" element={<DiscoverPage />} />
          <Route path="listen" element={<ListenPage />} />
          <Route path="trash" element={<TrashPage />} />
          <Route path="category/:categoryId" element={<CategoryPage />} />
        </Route>
        {/* Full-window views draw their own chrome. */}
        <Route path="brochure" element={<BrochurePage />} />
        <Route path="guide" element={<GuidePage />} />
        <Route path="category/:categoryId/item/:itemId" element={<ReaderPage />} />
        <Route path="category/:categoryId/item/:itemId/notes/:tab?" element={<ItemPanelPage />} />
        <Route path="category/:categoryId/notebook/:notebookId" element={<NotebookPage />} />
        <Route path="category/:categoryId/canvas/:canvasId" element={<CanvasPage />} />
        <Route path="*" element={<RecentPage />} />
      </Routes>
    </Suspense>
  );
}
