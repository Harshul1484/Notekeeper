import * as Dialog from "@radix-ui/react-dialog";
import * as Switch from "@radix-ui/react-switch";
import { RiAddLine, RiCloseLine, RiSubtractLine } from "@remixicon/react";
import { useRef, useState, type ReactNode } from "react";
import { db, uncategorized } from "../../db/schema";
import { chat } from "../../lib/ai";
import { backupFileName, clearAll, exportBackup, importBackup } from "../../lib/backup";
import { relativeTime } from "../../lib/date";
import { AI_PRESETS, useSettings, type AIPreset } from "../../lib/settings";
import { clamp, cn, plural } from "../../lib/util";
import { dismissToast, toast, useUI } from "../../store/ui";
import { signInWithEmail, signInWithGoogle, signOut, useAuth } from "../../sync/auth";
import { syncNow, useSyncStatus, type SyncStatus } from "../../sync/engine";
import { cloudEnabled } from "../../sync/supabase";

const SHADOW = "shadow-[rgba(14,18,22,.35)_0_10px_38px_-10px,rgba(14,18,22,.2)_0_10px_20px_-15px]";
const chipClass = "inline-flex rounded-pill px-[9px] py-[5px] text-[.9em] leading-none font-medium";
const inputClass = "rounded-[9px] bg-bg-2 px-[10px] py-[6px] focus:shadow-[0_0_0_2px_var(--primary-color)] disabled:opacity-60";
const actionClass = "inline-flex rounded-[7px] bg-bg-2 px-3 py-[9px] text-[.95em] leading-none font-medium text-ink-2 hover:bg-bg-3 hover:text-ink";

export function SettingsDialog() {
  const close = () => useUI.getState().set({ settingsOpen: false });
  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="anim-fade fixed inset-0 z-[100] bg-bg-2 opacity-90" />
        {/* Like the desktop, the whole window scrolls when the dialog is taller than it. */}
        <Dialog.Content
          onEscapeKeyDown={(e) => e.stopPropagation()}
          // Focus the window itself, not the first switch, so opening shows no focus ring.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          className="anim-pop fixed inset-[5px] z-[150] overflow-y-auto pt-[100px] pb-[50px] outline-none"
        >
          <div className={cn("relative mx-auto max-w-[600px] rounded-[17px] border border-line bg-bg p-6", SHADOW)}>
            <Dialog.Title className="font-serif text-[1.4em] font-medium text-ink">Settings</Dialog.Title>
            <Dialog.Description className="mt-1 mb-5 text-[.95em] leading-normal text-ink-2">Configure your Notekeeper experience</Dialog.Description>
            <div className="flex flex-col gap-8">
              {cloudEnabled && <AccountGroup />}
              <GeneralGroup />
              <OwnAIGroup />
              <DataGroup />
            </div>
            <Dialog.Close
              aria-label="Close"
              className="absolute top-[10px] right-[10px] grid size-8 place-items-center rounded-full text-ink-2 hover:bg-bg-2 hover:text-ink focus:bg-bg-2"
            >
              <RiCloseLine className="size-[18px]" />
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Group({ label, tag, pro, children }: { label: string; tag?: string; pro?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-[10px] pb-1">
      <div className="mx-[-3px] mb-[3px] flex items-center gap-[6px]">
        <div className={cn(chipClass, pro ? "text-purple shadow-[0_0_0_1px_var(--purple-color)]" : "bg-bg-2 text-ink-2")}>{label}</div>
        {tag && <div className={cn(chipClass, "mb-[-1px] text-ink-2 shadow-[0_0_0_1px_var(--background-color-secondary)]")}>{tag}</div>}
        <div className="mx-[10px] h-px flex-1 bg-line" />
      </div>
      {children}
    </div>
  );
}

const Explainer = ({ children }: { children: ReactNode }) => <div className="max-w-[85%] text-[.85em] leading-[1.45] text-ink-2">{children}</div>;

function Option({ label, des, children }: { label: string; des?: string; children: ReactNode }) {
  return (
    <div className="flex justify-between text-[.9em]">
      <div>
        <div className="font-medium">{label}</div>
        {des && <div className="max-w-[400px] text-[.95em] leading-[1.4] text-ink-2">{des}</div>}
      </div>
      <div>{children}</div>
    </div>
  );
}

function Field({ label, des, children, between }: { label: string; des?: string; children: ReactNode; between?: ReactNode }) {
  return (
    <div className="flex flex-col text-[.9em]">
      <div>
        <div className="font-medium">{label}</div>
        {des && <div className="max-w-[320px] text-[.95em] leading-[1.4] text-ink-2">{des}</div>}
      </div>
      {between}
      <div className="mt-[10px]">{children}</div>
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <Switch.Root
      checked={checked}
      onCheckedChange={onChange}
      className="relative h-[22px] w-9 rounded-full bg-bg-3 focus-visible:shadow-[0_0_0_2px_#000] data-[state=checked]:bg-primary"
    >
      <Switch.Thumb className="block size-[18px] translate-x-[2px] rounded-full bg-ink-2 transition-transform duration-100 data-[state=checked]:translate-x-4 data-[state=checked]:bg-ink" />
    </Switch.Root>
  );
}

const describe = (e: unknown) => (e instanceof Error ? e.message : String(e));

const syncLine = (s: SyncStatus) =>
  s.state === "offline" ? "Offline — changes sync when you're back online"
  : s.state === "error" ? "Sync failed, retrying"
  : s.state === "syncing" ? "Syncing…"
  : s.pending ? `${plural(s.pending, "change")} pending`
  : s.lastSyncedAt ? `Synced ${relativeTime(Date.parse(s.lastSyncedAt))}`
  : "Not synced yet";

function AccountGroup() {
  const user = useAuth((a) => a.user);
  const sync = useSyncStatus();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const sendLink = async () => {
    setSending(true);
    try {
      await signInWithEmail(email.trim());
      toast({ type: "success", title: "Check your email", text: `A sign-in link is on its way to ${email.trim()}` });
    } catch (e) {
      toast({ type: "failed", title: "Could not send the link", text: describe(e) });
    } finally {
      setSending(false);
    }
  };
  if (!user)
    return (
      <Group label="Account">
        <Explainer>Sign in to sync your library across devices. Your data stays on this device too.</Explainer>
        <Field label="Email" des="We send a sign-in link; there is no password">
          <form
            className="flex gap-[6px]"
            onSubmit={(e) => {
              e.preventDefault();
              void sendLink();
            }}
          >
            <input type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} style={{ width: 260 }} />
            <button type="submit" disabled={sending || !email.trim()} className={cn(actionClass, "disabled:opacity-50")}>
              {sending ? "Sending…" : "Send sign-in link"}
            </button>
          </form>
        </Field>
        <Option label="Google" des="Use your Google account instead">
          <button type="button" className={actionClass} onClick={() => signInWithGoogle().catch((e) => toast({ type: "failed", title: "Sign-in failed", text: describe(e) }))}>
            Continue with Google
          </button>
        </Option>
      </Group>
    );
  return (
    <Group label="Account">
      <Option label={user.email ?? "Signed in"} des={syncLine(sync)}>
        <div className="inline-flex gap-[6px]">
          <button type="button" disabled={sync.state === "syncing"} className={cn(actionClass, "disabled:opacity-50")} onClick={syncNow}>
            Sync now
          </button>
          <button type="button" className={actionClass} onClick={() => signOut().catch((e) => toast({ type: "failed", title: "Sign-out failed", text: describe(e) }))}>
            Sign out
          </button>
        </div>
      </Option>
    </Group>
  );
}

function GeneralGroup() {
  const s = useSettings();
  return (
    <Group label="General">
      <Option label="Dark-mode" des="Great for reading at night">
        <Toggle checked={s.theme === "dark"} onChange={(v) => s.set({ theme: v ? "dark" : "light" })} />
      </Option>
      <Option label="Font size" des="Text size in the reader and notes">
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            aria-label="Smaller"
            className={cn(actionClass, "p-[7px]")}
            onClick={() => s.set({ fontSize: clamp(s.fontSize - 1, 12, 24) })}
          >
            <RiSubtractLine className="size-[14px]" />
          </button>
          <span className="w-8 text-center font-medium">{s.fontSize}</span>
          <button
            type="button"
            aria-label="Larger"
            className={cn(actionClass, "p-[7px]")}
            onClick={() => s.set({ fontSize: clamp(s.fontSize + 1, 12, 24) })}
          >
            <RiAddLine className="size-[14px]" />
          </button>
        </div>
      </Option>
    </Group>
  );
}

function OwnAIGroup() {
  const s = useSettings();
  const [testing, setTesting] = useState(false);
  const applyPreset = (p: Exclude<AIPreset, "custom">) =>
    s.set({
      aiPreset: p,
      localAIEndpoint: AI_PRESETS[p].endpoint,
      localAIModel: AI_PRESETS[p].model,
    });
  const test = async () => {
    setTesting(true);
    const id = toast({
      type: "waiting",
      title: "Testing connection",
      text: s.localAIModel,
      sticky: true,
    });
    try {
      const reply = await chat([{ role: "user", content: "Reply with the single word OK." }], AbortSignal.timeout(20000));
      dismissToast(id);
      toast({
        type: "success",
        title: "Connected",
        text: `${s.localAIModel} replied: ${reply.trim().slice(0, 60) || "(empty)"}`,
      });
    } catch (e) {
      dismissToast(id);
      toast({
        type: "failed",
        title: "Connection failed",
        text: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setTesting(false);
    }
  };
  return (
    <Group label="Bring your own AI">
      <Explainer>Use your own hosted models for Ask AI feature. Supports OpenAI compatible chat completions API with streaming.</Explainer>
      <Option label="Enable">
        <Toggle checked={s.useLocalAI} onChange={(v) => s.set({ useLocalAI: v })} />
      </Option>
      <Field
        label="API Endpoint"
        between={
          <div className="flex gap-[5px] pt-[5px]">
            {(Object.keys(AI_PRESETS) as Exclude<AIPreset, "custom">[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => applyPreset(p)}
                className={cn(
                  "rounded-pill border border-dotted border-line px-[10px] py-px text-ink-2 hover:bg-bg-2 hover:text-ink",
                  s.aiPreset === p && "bg-bg-2 text-ink",
                )}
              >
                {AI_PRESETS[p].label}
              </button>
            ))}
          </div>
        }
      >
        <input
          placeholder={AI_PRESETS.ollama.endpoint}
          value={s.localAIEndpoint}
          onChange={(e) => s.set({ localAIEndpoint: e.target.value, aiPreset: "custom" })}
          className={inputClass}
          style={{ width: 320 }}
        />
      </Field>
      <Field label="Model" des="A 14B parameter model or larger, and minimum context size of 12,000 tokens is recommended">
        <input
          placeholder={AI_PRESETS.ollama.model}
          value={s.localAIModel}
          onChange={(e) => s.set({ localAIModel: e.target.value })}
          className={inputClass}
        />
      </Field>
      <Field label="Authorization" des="Optional bearer token for custom endpoints that require authentication">
        <input
          type="password"
          placeholder="Optional bearer token"
          value={s.aiApiKey}
          onChange={(e) => s.set({ aiApiKey: e.target.value })}
          className={inputClass}
          style={{ width: 370 }}
        />
      </Field>
      <Option label="Test connection" des="Sends a one-line prompt to the endpoint above">
        <button type="button" disabled={testing} className={cn(actionClass, "disabled:opacity-50")} onClick={test}>
          {testing ? "Testing…" : "Test connection"}
        </button>
      </Option>
    </Group>
  );
}

function DataGroup() {
  const fileInput = useRef<HTMLInputElement>(null);
  const exportZip = async () => {
    const id = toast({
      type: "waiting",
      title: "Preparing backup",
      sticky: true,
    });
    try {
      const blob = await exportBackup();
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), {
        href: url,
        download: backupFileName(),
      });
      a.click();
      URL.revokeObjectURL(url);
      dismissToast(id);
      toast({ type: "success", title: "Backup exported", text: a.download });
    } catch (e) {
      dismissToast(id);
      toast({
        type: "failed",
        title: "Export failed",
        text: e instanceof Error ? e.message : String(e),
      });
    }
  };
  const importZip = async (file: File | undefined) => {
    if (!file || !window.confirm("Importing a backup replaces everything in your library. Continue?")) return;
    const id = toast({
      type: "waiting",
      title: "Importing backup",
      text: file.name,
      sticky: true,
    });
    try {
      await importBackup(file);
      dismissToast(id);
      toast({ type: "success", title: "Backup imported", text: file.name });
    } catch (e) {
      dismissToast(id);
      toast({
        type: "failed",
        title: "Import failed",
        text: e instanceof Error ? e.message : String(e),
      });
    }
  };
  const deleteAll = async () => {
    if (!window.confirm("Delete every item, note, notebook, canvas and file from this browser? This cannot be undone.")) return;
    await clearAll();
    await db.categories.add(uncategorized());
    toast({ type: "success", title: "All data deleted" });
  };
  return (
    <Group label="Data">
      <Explainer>Your library is stored in this browser only. Export a backup to keep a copy or to move it to another device.</Explainer>
      <Option label="Export backup" des="Every item, note, annotation and PDF as a .zip">
        <button type="button" className={actionClass} onClick={exportZip}>
          Export
        </button>
      </Option>
      <Option label="Import backup" des="Replaces your current library with the contents of a backup">
        <button type="button" className={actionClass} onClick={() => fileInput.current?.click()}>
          Import
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          onChange={(e) => {
            void importZip(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </Option>
      <Option label="Delete all data" des="Removes everything from this browser">
        <button type="button" className={cn(actionClass, "text-red hover:text-red")} onClick={deleteAll}>
          Delete
        </button>
      </Option>
    </Group>
  );
}
