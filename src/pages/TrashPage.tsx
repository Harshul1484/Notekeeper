import { useLiveQuery } from "dexie-react-hooks";
import { ItemsGrid } from "../components/library/ItemsGrid";
import { trashedItems } from "../db/items";

/** `/trash` — deleted items as cards with Restore / Delete Forever. */
export function TrashPage() {
  const items = useLiveQuery(() => trashedItems(), []);
  if (!items) return null;
  if (items.length === 0) {
    return <div className="flex h-[calc(100%-25px)] w-full items-center justify-center rounded-[18px] bg-bg-2 text-[.9em]">No items in trash</div>;
  }
  return (
    <div className="h-full w-full">
      <ItemsGrid items={items} trash />
    </div>
  );
}
