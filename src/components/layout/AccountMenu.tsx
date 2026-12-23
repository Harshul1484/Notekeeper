import * as RadixPopover from "@radix-ui/react-popover";
import { RiBookOpenLine, RiGlobalLine, RiLoginBoxLine, RiLogoutBoxRLine } from "@remixicon/react";
import { useUI } from "../../store/ui";
import { signOut, useAuth } from "../../sync/auth";
import { cloudEnabled } from "../../sync/supabase";
import { Logo } from "../ui/Logo";
import { Tooltip } from "../ui/Tooltip";

const chip =
  "t12 flex h-7 items-center justify-start gap-[7px] rounded-pill bg-[rgba(166,125,43,.15)] px-3 text-[14px] font-medium leading-none text-ink-2 no-underline hover:bg-bg-2 hover:text-ink";

/** Sign-in chip, or the signed-in email with sign-out; the settings dialog holds the sign-in form. */
function Account() {
  const user = useAuth((a) => a.user);
  if (!user)
    return (
      <button type="button" className={chip} onClick={() => useUI.getState().set({ settingsOpen: true })}>
        <RiLoginBoxLine className="h-[15px] w-[15px]" /> Sign in
      </button>
    );
  return (
    <div className="flex flex-col items-end gap-[6px] text-[13px] text-ink-2">
      <span className="max-w-[170px] truncate" title={user.email}>{user.email}</span>
      <button type="button" className={chip} onClick={() => void signOut()}>
        <RiLogoutBoxRLine className="h-[15px] w-[15px]" /> Sign out
      </button>
    </div>
  );
}

/** The round logo button at the top right and its popover. */
export function AccountMenu() {
  return (
    <RadixPopover.Root>
      <Tooltip label="Account" side="bottom">
        <RadixPopover.Trigger asChild>
          <button
            type="button"
            aria-label="Account"
            className="t12 relative flex h-7 w-7 items-center justify-center rounded-pill border-2 border-line text-ink-2 hover:border-primary hover:brightness-110 data-[state=open]:border-primary"
          >
            <Logo className="h-[15px] w-[15px] rounded-[3px]" />
          </button>
        </RadixPopover.Trigger>
      </Tooltip>
      <RadixPopover.Portal>
        <RadixPopover.Content
          align="end"
          sideOffset={8}
          className="anim-rise z-[105] w-[340px] rounded-2xl border border-line bg-bg shadow-[rgba(14,18,22,.15)_0_0_38px_-10px,rgba(14,18,22,.2)_0_10px_20px_-15px]"
        >
          <div className="p-[14px] text-ink">
            <div className="flex justify-between border-b border-dashed border-line pb-[14px]">
              <div className="flex items-center gap-[9px]">
                <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#222] shadow-[inset_0_0_0_1px_rgba(255,255,255,.2)]">
                  <Logo className="h-7 w-7 rounded-[7px]" />
                </div>
                <div className="text-[16px] leading-none font-[450]">
                  Notekeeper
                  <b className="mt-1 block text-[13.5px] font-normal text-ink-2">web</b>
                </div>
              </div>
              {cloudEnabled && <Account />}
            </div>
          </div>
          <div className="flex flex-wrap gap-[7px] px-[14px] pb-[14px] text-[13px]">
            <a className={chip} href="https://github.com/Harshul1484/Notekeeper#readme" target="_blank" rel="noreferrer">
              <RiGlobalLine className="h-[15px] w-[15px]" /> Brochure
            </a>
            <a className={chip} href="https://github.com/Harshul1484/Notekeeper#features" target="_blank" rel="noreferrer">
              <RiBookOpenLine className="h-[15px] w-[15px]" /> User guide
            </a>
          </div>
          <div className="mx-[14px] mt-1 mb-[11px] flex items-center justify-between border-t border-dashed border-line pt-2.5 text-[.8em] leading-[1.45] text-ink-2">
            <a href="https://github.com/Harshul1484/Notekeeper/blob/main/LICENSE" target="_blank" rel="noreferrer" className="t12 no-underline hover:text-ink">
              Terms of service
            </a>
            <div className="t12 cursor-default hover:text-ink">v0.1.0 beta</div>
          </div>
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}
