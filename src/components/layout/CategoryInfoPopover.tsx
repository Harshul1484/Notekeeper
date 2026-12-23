import * as RadixPopover from "@radix-ui/react-popover";
import { RiCloseLine, RiPencilLine } from "@remixicon/react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import type { Category } from "../../db/schema";
import { deleteCategory, updateCategory } from "../../db/repo";
import { toast } from "../../store/ui";
import { Tooltip } from "../ui/Tooltip";

const field = "h-9 rounded-[9px] border border-line bg-transparent px-3 text-[.85em] outline-none focus:border-primary focus:shadow-[0_0_0_1px_var(--primary-color)]";

/** The round pencil button on the category page and its "Category info" popover (name, hex color, description, delete). */
export function CategoryInfoPopover({ category, itemCount }: { category: Category; itemCount: number }) {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(hash === "#info");
  useEffect(() => {
    if (hash === "#info") setOpen(true);
  }, [hash]);
  const save = (patch: Partial<Category>) => void updateCategory(category.id, patch);
  const close = (o: boolean) => {
    setOpen(o);
    if (!o && hash === "#info") navigate({ hash: "" }, { replace: true });
  };

  return (
    <RadixPopover.Root open={open} onOpenChange={close}>
      <Tooltip label="Category info" side="bottom">
        <RadixPopover.Trigger asChild>
          <button
            type="button"
            aria-label="Category info"
            className="t12 -mb-1 flex h-8 w-8 items-center justify-center rounded-pill border-2 border-black/20 text-ink-2 outline-none hover:border-primary data-[state=open]:border-primary"
          >
            <RiPencilLine className="-mt-px h-[13px] w-[13px]" />
          </button>
        </RadixPopover.Trigger>
      </Tooltip>
      <RadixPopover.Portal>
        <RadixPopover.Content
          align="start"
          sideOffset={8}
          className="anim-rise relative z-[105] w-[300px] rounded-xl border-2 border-line bg-bg p-1 shadow-[rgba(14,18,22,.15)_0_0_38px_-10px,rgba(14,18,22,.2)_0_10px_20px_-15px]"
        >
          {/* Right margin keeps the item count clear of the close button. */}
          <div className="my-[7px] mr-10 ml-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center overflow-hidden text-[.9em] font-medium whitespace-nowrap">
              <div className="mr-2.5 h-[11px] w-[11px] rounded-pill transition-all duration-300" style={{ background: category.color }} />
              {category.name}
            </div>
            <div className="text-[.8em] text-ink-2">
              {itemCount} {itemCount === 1 ? "Item" : "Items"}
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2.5 px-3 pb-3">
            <fieldset className="flex flex-col">
              <label className="mb-px text-[.8em] font-[450]">Category name</label>
              <input
                className={field}
                defaultValue={category.name}
                maxLength={64}
                placeholder="Biology, Mathematics, Physics"
                onBlur={(e) => {
                  const name = e.currentTarget.value.trim();
                  if (name && name !== category.name) save({ name });
                }}
              />
            </fieldset>
            <fieldset className="flex flex-col">
              <label className="mb-px text-[.8em] font-[450]">Color</label>
              <input
                className={`${field} w-[130px]`}
                defaultValue={category.color}
                placeholder="#888, #f90000"
                onBlur={(e) => {
                  const color = e.currentTarget.value.trim();
                  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color) && color !== category.color) save({ color });
                }}
              />
            </fieldset>
            <fieldset className="flex flex-col">
              <label className="mb-px text-[.8em] font-[450]">Description</label>
              <textarea
                className={`${field} min-h-[90px] p-3 leading-[1.4]`}
                defaultValue={category.description ?? ""}
                placeholder="Exploring the impact of artificial intelligence on society."
                onBlur={(e) => {
                  const description = e.currentTarget.value.trim() || null;
                  if (description !== category.description) save({ description });
                }}
              />
            </fieldset>
          </div>
          <div className="mt-[7px] flex flex-col gap-2.5 border-t border-dashed border-line px-3 pt-3 pb-[9px] text-[.8em] leading-[1.45] text-ink-2">
            To delete a category, move or delete all the items within it first.
            <button
              type="button"
              disabled={itemCount > 0}
              onClick={async () => {
                if (itemCount > 0) return toast({ type: "failed", title: "Category cannot be deleted as there are items attached to it." });
                await deleteCategory(category.id);
                navigate("/");
              }}
              className="t12 self-start rounded-pill bg-wash px-3 py-1.5 font-medium text-ink-2 hover:bg-wash-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              Delete category
            </button>
          </div>
          <RadixPopover.Close className="t12 absolute top-2.5 right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-2 hover:text-ink" aria-label="Close">
            <RiCloseLine className="h-[11px] w-[11px]" />
          </RadixPopover.Close>
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}
