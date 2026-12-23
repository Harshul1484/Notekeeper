import JSZip from "jszip";
import { db, TABLE_NAMES, type NotekeeperDB, type StoredFile } from "../db/schema";

const FORMAT = 1;

interface BackupData {
  format: number;
  exported_at: string;
  tables: Record<(typeof TABLE_NAMES)[number], unknown[]>;
  files: Omit<StoredFile, "blob">[];
}

/** Every table as `data.json` plus each stored blob under `files/<id>`, like the desktop's data folder. */
export async function exportBackup(d: NotekeeperDB = db): Promise<Blob> {
  const zip = new JSZip();
  const tables = {} as BackupData["tables"];
  for (const name of TABLE_NAMES) tables[name] = await d.table(name).toArray();
  const files = await d.files.toArray();
  const data: BackupData = {
    format: FORMAT,
    exported_at: new Date().toISOString(),
    tables,
    files: files.map(({ blob: _b, ...meta }) => meta),
  };
  zip.file("data.json", JSON.stringify(data));
  for (const f of files) zip.file(`files/${f.id}`, f.blob);
  return zip.generateAsync({ type: "blob" });
}

export const backupFileName = (date = new Date()) => `research-backup-${date.toISOString().slice(0, 10)}.zip`;

/** Validates the archive, then replaces every table and file in one transaction. */
export async function importBackup(archive: Blob, d: NotekeeperDB = db): Promise<void> {
  const zip = await JSZip.loadAsync(archive);
  const entry = zip.file("data.json");
  if (!entry) throw new Error("Not a Notekeeper backup (data.json missing)");
  const data = JSON.parse(await entry.async("string")) as Partial<BackupData>;
  if (data.format !== FORMAT || typeof data.tables !== "object" || !data.tables || !Array.isArray(data.files))
    throw new Error("Unrecognized backup format");
  for (const name of TABLE_NAMES) if (!Array.isArray(data.tables[name])) throw new Error(`Backup is missing table "${name}"`);
  const files: StoredFile[] = [];
  for (const meta of data.files) {
    const blobEntry = zip.file(`files/${meta.id}`);
    if (!blobEntry) throw new Error(`Backup is missing file ${meta.id}`);
    files.push({
      ...meta,
      blob: new Blob([await blobEntry.async("arraybuffer")], {
        type: meta.type,
      }),
    });
  }
  const tables = data.tables;
  await d.transaction("rw", [...TABLE_NAMES.map((n) => d.table(n)), d.files], async () => {
    for (const name of TABLE_NAMES) {
      await d.table(name).clear();
      await d.table(name).bulkAdd(tables[name]);
    }
    await d.files.clear();
    await d.files.bulkAdd(files);
  });
}

/** Clears every table (used by "Delete all data"); the Uncategorized seed is re-created by the caller. */
export const clearAll = (d: NotekeeperDB = db) =>
  d.transaction("rw", [...TABLE_NAMES.map((n) => d.table(n)), d.files], async () => {
    for (const name of TABLE_NAMES) await d.table(name).clear();
    await d.files.clear();
  });
