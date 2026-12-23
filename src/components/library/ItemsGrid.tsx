import type { Item } from "../../db/schema";
import { cn } from "../../lib/util";
import { ItemCard, SkeletonCard } from "./ItemCard";
import { ItemMenu } from "./ItemMenu";
import { ItemRow } from "./ItemRow";
import { useItemMeta, type ItemMeta } from "./useItemMeta";

interface Props {
  items: Item[];
  /** Pass when the parent already loaded it (saves a query per section). */
  meta?: ItemMeta;
  rows?: boolean;
  trash?: boolean;
  /** Placeholder cards for imports in flight. */
  skeletons?: number;
  className?: string;
}

/** Item cards in a responsive grid, or rows in "List items in rows" mode. */
export function ItemsGrid({ items, meta, rows, trash, skeletons = 0, className }: Props) {
  const own = useItemMeta(meta ? [] : items);
  const m = meta ?? own;
  if (rows) {
    return (
      <div className={cn("flex w-full flex-col gap-1", className)}>
        {items.map((item) => (
          <ItemMenu key={item.id} item={item}>
            <ItemRow item={item} meta={m} />
          </ItemMenu>
        ))}
      </div>
    );
  }
  return (
    <div className={cn("grid w-full grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-5 pb-5", className)}>
      {Array.from({ length: skeletons }, (_, i) => <SkeletonCard key={i} />)}
      {items.map((item) =>
        trash ? (
          <ItemMenu key={item.id} item={item}>
            <ItemCard item={item} meta={m} trash />
          </ItemMenu>
        ) : (
          <ItemCard key={item.id} item={item} meta={m} />
        ),
      )}
    </div>
  );
}
