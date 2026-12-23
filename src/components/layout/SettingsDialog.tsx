import * as Dialog from "@radix-ui/react-dialog";
import * as Switch from "@radix-ui/react-switch";
import { RiAddLine, RiCloseLine, RiDatabase2Line, RiKey2Line, RiSettings3Line, RiSubtractLine, RiUser3Line } from "@remixicon/react";
import { useRef, useState, type ReactNode } from "react";
import { chat } from "../../lib/ai";
import { backupFileName, clearAll, exportBackup, importBackup } from "../../lib/backup";
import { relativeTime } from "../../lib/date";
import { AI_PRESETS, useSettings, type AIPreset } from "../../lib/settings";
import { clamp, cn, plural } from "../../lib/util";
import { dismissToast, toast, useUI, type SettingsSection } from "../../store/ui";
import { signInWithEmail, signInWithGoogle, signOut, useAuth } from "../../sync/auth";
import { syncNow, useSyncStatus, type SyncStatus } from "../../sync/engine";
import { cloudEnabled } from "../../sync/supabase";
import { Modal } from "../ui/Modal";

const inputClass = "rounded-[9px] bg-bg-2 px-[10px] py-[6px] focus:shadow-[0_0_0_2px_var(--primary-color)] disabled:opacity-60";
const actionClass = "inline-flex rounded-[7px] bg-bg-2 px-3 py-[9px] text-[.95em] leading-none font-medium text-ink-2 hover:bg-bg-3 hover:text-ink";

const NAV: { label: string; items: { id: SettingsSection; label: string; icon: typeof RiAddLine }[] }[] = [
  {
    label: "Preferences",
    items: [
      { id: "general", label: "General", icon: RiSettings3Line },
      { id: "ai", label: "AI provider", icon: RiKey2Line },
    ],
  },
  {
    label: "Account",
    items: [
      ...(cloudEnabled ? [{ id: "account" as const, label: "Account", icon: RiUser3Line }] : []),
      { id: "data", label: "Backup & data", icon: RiDatabase2Line },
    ],
  },
];

const PANES: Record<SettingsSection, () => ReactNode> = { general: GeneralGroup, ai: OwnAIGroup, account: AccountGroup, data: DataGroup };

export function SettingsDialog() {
  const requested = useUI.getState().settingsOpen;
  const [section, setSection] = useState<SettingsSection>(
    typeof requested === "string" && (requested !== "account" || cloudEnabled) ? requested : "general",
  );
  const close = () => useUI.getState().set({ settingsOpen: false });
  const Pane = PANES[section];
  return (
    <Modal label="Settings" onClose={close} className="h-[min(620px,88dvh)] max-w-[880px] overflow-hidden rounded-[17px] border border-line bg-bg">
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Settings sections" className="flex w-[220px] shrink-0 flex-col overflow-y-auto border-r border-line bg-bg-2 px-3 py-6">
          <div className="mb-5 px-3 font-mono text-[.8em] font-bold tracking-[.1em] text-ink uppercase">Settings</div>
          {NAV.map((group) => (
            <div key={group.label} className="mb-4 flex flex-col gap-[2px]">
              <div className="mb-1 px-3 font-mono text-[.7em] font-semibold tracking-[.1em] text-ink-3 uppercase">{group.label}</div>
              {group.items.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-current={id === section ? "page" : undefined}
                  onClick={() => setSection(id)}
                  className={cn(
                    "flex items-center gap-[10px] rounded-[9px] px-3 py-2 text-left text-[.95em] text-ink-2 hover:bg-[rgba(166,125,43,.1)] hover:text-ink",
                    id === section && "bg-[rgba(166,125,43,.15)] font-medium text-ink",
                  )}
                >
                  <Icon className="size-[17px] shrink-0" />
                  {label}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="min-w-0 flex-1 overflow-y-auto px-8 pt-[26px] pb-8">
          <h2 className="mb-4 font-mono text-[.8em] font-bold tracking-[.1em] text-ink uppercase">
            {NAV.flatMap((g) => g.items).find((i) => i.id === section)?.label}
          </h2>
          <Pane />
        </div>
      </div>
      <Dialog.Close
        aria-label="Close"
        className="absolute top-[14px] right-[14px] grid size-9 place-items-center rounded-full border border-line bg-bg text-ink-2 hover:bg-bg-2 hover:text-ink"
      >
        <RiCloseLine className="size-[18px]" />
      </Dialog.Close>
    </Modal>
  );
}

/** A section's rows, divided by hairlines, with an optional line of context above them. */
function Rows({ intro, children }: { intro?: string; children: ReactNode }) {
  return (
    <>
      {intro && <p className="max-w-[90%] text-[.9em] leading-[1.45] text-ink-2">{intro}</p>}
      <div className="flex flex-col divide-y divide-line">{children}</div>
    </>
  );
}

function Option({ label, des, children }: { label: string; des?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 py-[14px]">
      <div className="min-w-0">
        <div className="text-ink">{label}</div>
        {des && <div className="mt-[2px] max-w-[400px] text-[.85em] leading-[1.4] text-ink-2">{des}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Field({ label, des, children, between }: { label: string; des?: string; children: ReactNode; between?: ReactNode }) {
  return (
    <div className="flex flex-col py-[14px]">
      <div className="text-ink">{label}</div>
      {des && <div className="mt-[2px] max-w-[420px] text-[.85em] leading-[1.4] text-ink-2">{des}</div>}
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

/** Google's four-colour "G", which its sign-in branding asks for on Google buttons. */
const GoogleG = () => (
  <svg viewBox="0 0 48 48" className="size-4 shrink-0" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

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
      <Rows intro="Sign in to sync your library across devices. Your data stays on this device too.">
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
          <button type="button" className={cn(actionClass, "items-center gap-2")} onClick={() => signInWithGoogle().catch((e) => toast({ type: "failed", title: "Sign-in failed", text: describe(e) }))}>
            <GoogleG />
            Continue with Google
          </button>
        </Option>
      </Rows>
    );
  return (
    <Rows>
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
    </Rows>
  );
}

function GeneralGroup() {
  const s = useSettings();
  return (
    <Rows>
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
    </Rows>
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
    <Rows intro="Use your own hosted models for Ask AI feature. Supports OpenAI compatible chat completions API with streaming.">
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
    </Rows>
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
    toast({ type: "success", title: "All data deleted" });
  };
  return (
    <Rows intro="Your library is stored in this browser only. Export a backup to keep a copy or to move it to another device.">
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
    </Rows>
  );
}
