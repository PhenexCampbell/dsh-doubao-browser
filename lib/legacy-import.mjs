/**
 * 历史画廊导入 —— 把「豆包生图接口」（模型侧 image-gen）产出的图片并入本画廊。
 *
 * 旧插件 dsh-doubao-image 的记录在 ~/.dsh/storages/dsh-doubao-image/gallery.json，
 * 条目形如：
 *   { id: "sha256:<hex>", prompt, provider: "doubao", model, aspectRatio,
 *     workspacePath, sessionId, createdAt,
 *     attachment: { attachmentId: "sha256:<hex>", mediaType, width, height, bytes } }
 * 图片本体是 DSH 附件对象：~/.dsh/attachments/v1/objects/<hex 前2位>/<hex>。
 *
 * 导入后的条目沿用旧 id（可重复执行、幂等），并用 att 字段记住附件名，
 * 由 /api/image?h=<hex> 直接读附件目录供图，不必把 640MB 图片复制一份。
 */
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";

const HEX64 = /^[a-f0-9]{64}$/i;

export function hexOf(item) {
  const raw = String((item && (item.att || (item.attachment && item.attachment.attachmentId) || item.id)) || "");
  const hex = raw.replace(/^sha256:/i, "").trim();
  return HEX64.test(hex) ? hex.toLowerCase() : "";
}

export function attachmentPath(homeDir, hex) {
  const h = String(hex || "").toLowerCase();
  if (!HEX64.test(h)) return "";
  return join(homeDir, "attachments", "v1", "objects", h.slice(0, 2), h);
}

/** 旧画廊文件路径 */
export function legacyGalleryFile(homeDir) {
  return join(homeDir, "storages", "dsh-doubao-image", "gallery.json");
}

async function loadLegacy(file) {
  let text;
  try {
    text = await readFile(file, "utf8");
  } catch (e) {
    if (e && e.code === "ENOENT") return { ok: true, items: [], tombstones: [] };
    return { ok: false, reason: "read-failed", message: String((e && e.message) || e) };
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    return { ok: false, reason: "corrupt", message: String((e && e.message) || e) };
  }
  const items = Array.isArray(parsed && parsed.items) ? parsed.items : [];
  const tombstones = Array.isArray(parsed && parsed.tombstones) ? parsed.tombstones : [];
  return { ok: true, items, tombstones };
}

/** 旧条目 → 本画廊条目（字段白名单见 gallery-store.mjs） */
function toGalleryItem(it, hex) {
  const a = (it && it.attachment) || {};
  const model = String(it.model || "").trim();
  return {
    id: String(it.id || `sha256:${hex}`),
    att: hex,
    prompt: String(it.prompt || ""),
    provider: String(it.provider || "doubao"),
    model: model || "豆包生图",
    aspectRatio: String(it.aspectRatio || ""),
    workspacePath: String(it.workspacePath || ""),
    sessionId: String(it.sessionId || ""),
    account: "模型接口",
    source: "image-gen",
    kind: "image",
    width: Number(a.width) || 0,
    height: Number(a.height) || 0,
    createdAt: Number(it.createdAt) || 0,
  };
}

/**
 * 把旧画廊并入新画廊。
 * @returns {{ok:boolean, scanned:number, imported:number, skipped:number, missing:number, reason?:string, message?:string}}
 */
export async function importLegacyGallery({ homeDir, gallery, legacyFile }) {
  const file = legacyFile || legacyGalleryFile(homeDir);
  const legacy = await loadLegacy(file);
  if (!legacy.ok) return { ok: false, scanned: 0, imported: 0, skipped: 0, missing: 0, reason: legacy.reason, message: legacy.message };

  const cur = await gallery.read();
  const known = new Set(cur.ok ? cur.items.map((x) => x.id) : []);
  const dead = new Set(legacy.tombstones.map((x) => String(x)));

  let imported = 0;
  let skipped = 0;
  let missing = 0;
  for (const it of legacy.items) {
    const hex = hexOf(it);
    if (!hex) { missing += 1; continue; }
    const id = String(it.id || `sha256:${hex}`);
    if (dead.has(id) || known.has(id)) { skipped += 1; continue; }
    // 附件不在盘上的跳过（避免画廊里出现打不开的破图）
    const p = attachmentPath(homeDir, hex);
    const s = await stat(p).catch(() => null);
    if (!s) { missing += 1; continue; }
    const r = await gallery.upsert(toGalleryItem(it, hex));
    if (r && r.ok && r.created) { imported += 1; known.add(id); }
    else skipped += 1;
  }
  return { ok: true, scanned: legacy.items.length, imported, skipped, missing };
}
