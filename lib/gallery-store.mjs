/**
 * 画廊持久化 —— 服务端权威副本（客户端 IndexedDB 按 origin 隔离、DSH 端口会变）。
 * 存 ~/.dsh/storages/dsh-doubao-browser/gallery.json，staging + rename 原子写，写操作串行化。
 */
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";

const VERSION = 1;
const MAX_STRING = 8192;
const MAX_ITEMS = 5000;

const STRING_FIELDS = [
  "prompt", "provider", "model", "aspectRatio", "imageSize", "output",
  "savedTo", "workspacePath", "workspaceId", "sessionId", "kind", "account",
  // att = 图片取自 DSH 附件库（sha256 hex，走 /api/image?h=）；source = 来源标记（image-gen / browser）
  "att", "source",
];
const NUMBER_FIELDS = ["createdAt", "seed", "duration", "width", "height"];

function sanitizeItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  if (id === "" || id.length > 256) return null;
  const rec = { id };
  for (const key of STRING_FIELDS) {
    const v = raw[key];
    if (typeof v === "string" && v !== "") rec[key] = v.length > MAX_STRING ? v.slice(0, MAX_STRING) : v;
  }
  for (const key of NUMBER_FIELDS) {
    const v = raw[key];
    if (typeof v === "number" && Number.isFinite(v)) rec[key] = v;
  }
  if (typeof raw.watermarkFree === "boolean") rec.watermarkFree = raw.watermarkFree;
  if (raw.isFavorite === true) rec.isFavorite = true;
  if (typeof rec.createdAt !== "number") rec.createdAt = Date.now();
  return rec;
}

async function readStore(file) {
  let text;
  try {
    text = await readFile(file, "utf8");
  } catch (e) {
    if (e && e.code === "ENOENT") return { ok: true, data: { version: VERSION, items: [], tombstones: [] } };
    return { ok: false, reason: "read-failed", message: String(e && e.message || e) };
  }
  let parsed;
  try { parsed = JSON.parse(text); } catch (e) { return { ok: false, reason: "corrupt", message: String(e && e.message || e) }; }
  if (!parsed || typeof parsed !== "object") return { ok: false, reason: "corrupt", message: "root not object" };
  const items = Array.isArray(parsed.items) ? parsed.items.filter((it) => it && typeof it.id === "string") : [];
  const tombstones = Array.isArray(parsed.tombstones) ? parsed.tombstones.filter((x) => typeof x === "string" && x !== "") : [];
  return { ok: true, data: { version: VERSION, items, tombstones } };
}

async function writeStore(file, data) {
  await mkdir(dirname(file), { recursive: true });
  const staging = join(dirname(file), `.gallery.${process.pid}-${randomUUID()}.tmp`);
  try {
    await writeFile(staging, JSON.stringify(data), { flag: "wx" });
    await rename(staging, file);
  } catch (e) {
    await unlink(staging).catch(() => {});
    throw e;
  }
}

export function createGalleryStore(file) {
  let tail = Promise.resolve();
  const serialize = (task) => {
    const run = tail.then(task, task);
    tail = run.then(() => undefined, () => undefined);
    return run;
  };
  return {
    file,
    read() {
      return serialize(async () => {
        const r = await readStore(file);
        if (!r.ok) return r;
        return { ok: true, items: r.data.items, tombstones: r.data.tombstones };
      });
    },
    upsert(raw) {
      return serialize(async () => {
        const rec = sanitizeItem(raw);
        if (!rec) return { ok: false, reason: "invalid-item" };
        const r = await readStore(file);
        if (!r.ok) return r;
        const { items, tombstones } = r.data;
        if (tombstones.includes(rec.id)) return { ok: true, created: false, tombstoned: true };
        const i = items.findIndex((it) => it.id === rec.id);
        let created = false;
        if (i === -1) {
          if (items.length >= MAX_ITEMS) {
            items.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
            items.length = MAX_ITEMS - 1;
          }
          items.push(rec);
          created = true;
        } else {
          const ex = items[i];
          if (typeof ex.createdAt === "number") rec.createdAt = ex.createdAt;
          if (ex.isFavorite !== undefined) rec.isFavorite = ex.isFavorite;
          items[i] = rec;
        }
        await writeStore(file, { version: VERSION, items, tombstones });
        return { ok: true, created };
      });
    },
    remove(id) {
      return serialize(async () => {
        const key = typeof id === "string" ? id.trim() : "";
        if (!key) return { ok: false, reason: "invalid-id" };
        const r = await readStore(file);
        if (!r.ok) return r;
        const { items, tombstones } = r.data;
        const before = items.length;
        const remaining = items.filter((it) => it.id !== key);
        if (!tombstones.includes(key)) tombstones.push(key);
        if (tombstones.length > MAX_ITEMS * 2) tombstones.splice(0, tombstones.length - MAX_ITEMS * 2);
        await writeStore(file, { version: VERSION, items: remaining, tombstones });
        return { ok: true, removed: before !== remaining.length };
      });
    },
    setFavorite(id, isFavorite) {
      return serialize(async () => {
        const key = typeof id === "string" ? id.trim() : "";
        if (!key) return { ok: false, reason: "invalid-id" };
        const r = await readStore(file);
        if (!r.ok) return r;
        const { items, tombstones } = r.data;
        const t = items.find((it) => it.id === key);
        if (!t) return { ok: false, reason: "not-found" };
        if (isFavorite === true) t.isFavorite = true; else delete t.isFavorite;
        await writeStore(file, { version: VERSION, items, tombstones });
        return { ok: true, isFavorite: isFavorite === true };
      });
    },
    clear() {
      return serialize(async () => {
        const r = await readStore(file);
        if (!r.ok) return r;
        const { items, tombstones } = r.data;
        for (const it of items) if (!tombstones.includes(it.id)) tombstones.push(it.id);
        if (tombstones.length > MAX_ITEMS * 2) tombstones.splice(0, tombstones.length - MAX_ITEMS * 2);
        await writeStore(file, { version: VERSION, items: [], tombstones });
        return { ok: true, removed: items.length };
      });
    },
  };
}
