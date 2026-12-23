import { describe, expect, it, vi } from "vitest";
import { NotekeeperDB, uncategorized } from "../db/schema";
import { createCategory, createItem } from "../db/repo";
import { backupFileName, clearAll, exportBackup, importBackup } from "./backup";

const open = async () => {
  const d = new NotekeeperDB(`test-${Math.random()}`);
  await d.open();
  return d;
};

const readText = (b: Blob) =>
  new Promise<string>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsText(b);
  });

describe("backup", () => {
  it("round-trips tables and file blobs, replacing the target", async () => {
    const src = await open();
    const cat = await createCategory({ name: "Papers", color: "#f00" }, src);
    const item = await createItem(cat.id, { title: "Kept" }, src);
    // fake-indexeddb under jsdom cannot clone Blobs, so the file row is served and captured around the DB.
    const stored = {
      id: "F1",
      type: "application/pdf",
      size: 14,
      blob: new Blob(["%PDF-1.4 hello"], { type: "application/pdf" }),
    };
    vi.spyOn(src.files, "toArray").mockResolvedValue([stored]);

    const zip = await exportBackup(src);
    const dst = await open();
    await createItem((await createCategory({ name: "Old" }, dst)).id, { title: "Replaced" }, dst);
    const added = vi.spyOn(dst.files, "bulkAdd").mockResolvedValue("F1");
    await importBackup(zip, dst);

    expect((await dst.items.toArray()).map((i) => i.title)).toEqual(["Kept"]);
    expect((await dst.items.get(item.id))!.category_id).toBe(cat.id);
    expect((await dst.categories.toArray()).map((c) => c.name).sort()).toEqual(["Papers"]);
    const [files] = added.mock.calls[0] as [{ id: string; type: string; size: number; blob: Blob }[]];
    expect(files.map(({ blob: _b, ...meta }) => meta)).toEqual([{ id: "F1", type: "application/pdf", size: 14 }]);
    expect(await readText(files[0].blob)).toBe("%PDF-1.4 hello");
  });

  it("rejects archives that are not backups without touching data", async () => {
    const d = await open();
    await createCategory({ name: "Mine" }, d);
    await expect(importBackup(new Blob(["nope"]), d)).rejects.toThrow();
    expect(await d.categories.count()).toBe(1);
  });

  it("clearAll empties every table and names backups by date", async () => {
    const d = await open();
    await clearAll(d);
    expect(await d.categories.count()).toBe(0);
    await d.categories.add(uncategorized());
    expect(backupFileName(new Date("2026-12-23T10:00:00Z"))).toBe("notekeeper-backup-2026-12-23.zip");
  });
});
