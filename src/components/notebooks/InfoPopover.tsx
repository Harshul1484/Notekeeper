import * as RadixPopover from "@radix-ui/react-popover";
import { RiMore2Fill } from "@remixicon/react";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "../../lib/util";
import { Tooltip } from "../ui/Tooltip";

interface Props {
  tooltip: string;
  title: string;
  right?: ReactNode;
  created_at: string;
  updated_at: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** The ⋮ button in a notebook/canvas window and its name/description form. */
export function InfoPopover({ tooltip, title, right, created_at, updated_at, defaultOpen, children }: Props) {
  const [open, setOpen] = useState(!!defaultOpen);
  // `#info` can also arrive after mount (hash change on an open window).
  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);
  return (
    <RadixPopover.Root open={open} onOpenChange={setOpen}>
      <Tooltip label={tooltip} side="bottom">
        <RadixPopover.Trigger asChild>
          <button type="button" aria-label={tooltip} className="t12 flex h-[30px] w-[30px] items-center justify-center rounded-pill border-2 border-line text-ink-2 hover:border-primary">
            <RiMore2Fill className="h-[13px] w-[13px]" />
          </button>
        </RadixPopover.Trigger>
      </Tooltip>
      <RadixPopover.Portal>
        <RadixPopover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          onEscapeKeyDown={(e) => e.stopPropagation()}
          className="anim-rise z-[105] w-[300px] rounded-xl border-2 border-line bg-bg p-1"
          style={{ boxShadow: "var(--shadow-modal)" }}
        >
          <div className="mx-3.5 my-[7px] flex items-center justify-between">
            <div className="overflow-hidden text-[.9em] font-medium whitespace-nowrap">{title}</div>
            {right && <div className="text-[.8em] text-ink-2">{right}</div>}
          </div>
          <div className="mt-3 flex flex-col gap-2.5 px-3 pb-3">{children}</div>
          <div className="mt-[7px] border-t border-dashed border-line px-3 pt-3 pb-[9px] text-[.8em] leading-[1.45] text-ink-2">
            Created at: {new Date(created_at).toLocaleString()}
            <br />
            Last updated: {new Date(updated_at).toLocaleString()}
          </div>
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}

const fieldClass = "rounded-[9px] border border-line bg-transparent px-3 text-[.85em] outline-none focus:border-primary focus:shadow-[0_0_0_1px_var(--primary-color)] disabled:opacity-60";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col">
      <label className="mb-px text-[.8em] font-[450]">{label}</label>
      {children}
    </fieldset>
  );
}

export function TextField(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input type="text" maxLength={64} {...props} className={cn("h-9", fieldClass, props.className)} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn("min-h-[90px] resize-none py-3 leading-[1.4]", fieldClass, props.className)} />;
}
