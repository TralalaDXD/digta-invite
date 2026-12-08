/**
 * DIGTA Catalog Builder
 * Memindai folder /card/<nama-kartu>/ lalu menulis data/cards.json.
 * Dijalankan otomatis oleh GitHub Actions / Cloudflare Pages saat deploy.
 *
 * Syarat sebuah kartu tampil di katalog:
 *   - card/<nama>/index.html
 *   - card/<nama>/thumb.(webp|png|jpg|jpeg|svg)
 *   - card/<nama>/card.json  (opsional, tapi disarankan)
 */
import { readdir, readFile, writeFile, mkdir, access } from "node:fs/promises";

const CARD_DIR = "card";
const OUT_FILE = "data/cards.json";
const THUMB_EXTS = ["webp", "png", "jpg", "jpeg", "svg"];

const exists = (p) => access(p).then(() => true, () => false);

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (err) {
    if (err.code !== "ENOENT") console.warn(`! JSON tidak valid: ${path} (${err.message})`);
    return fallback;
  }
}

const config = await readJson("catalog.config.json", {});
const prefix = config.codePrefix || "DGT";
const defaultDiscuss = config.defaultDiscussUrl || "#";

if (!(await exists(CARD_DIR))) {
  console.error(`Folder "${CARD_DIR}/" tidak ditemukan.`);
  process.exit(1);
}

const dirs = (await readdir(CARD_DIR, { withFileTypes: true }))
  .filter((d) => d.isDirectory() && !d.name.startsWith("."));

const found = [];
for (const d of dirs) {
  const base = `${CARD_DIR}/${d.name}`;

  if (!(await exists(`${base}/index.html`))) {
    console.warn(`- Lewati ${d.name}: tidak ada index.html`);
    continue;
  }

  let thumb = null;
  for (const ext of THUMB_EXTS) {
    if (await exists(`${base}/thumb.${ext}`)) { thumb = `thumb.${ext}`; break; }
  }
  if (!thumb) {
    console.warn(`- Lewati ${d.name}: tidak ada thumb.(${THUMB_EXTS.join("|")})`);
    continue;
  }

  const meta = await readJson(`${base}/card.json`, {});
  found.push({ slug: d.name, base, thumb, meta });
}

// Urutan: field "order" dulu (kecil ke besar), lalu nama folder.
found.sort((a, b) => {
  const oa = Number.isFinite(a.meta.order) ? a.meta.order : Infinity;
  const ob = Number.isFinite(b.meta.order) ? b.meta.order : Infinity;
  return oa - ob || a.slug.localeCompare(b.slug);
});

const normalizeCategories = (value) => {
  const values = Array.isArray(value) ? value : [value ?? "Lainnya"];
  const categories = [...new Set(values.map((item) => String(item).trim()).filter(Boolean))];
  return categories.length ? categories : ["Lainnya"];
};

const cards = found.map(({ slug, base, thumb, meta }, i) => ({
  id: i + 1,
  slug,
  code: meta.code || `${prefix}-${String(i + 1).padStart(2, "0")}`,
  title: meta.title || slug,
  category: normalizeCategories(meta.category ?? meta.categories),
  description: meta.description || "",
  image: `${base}/${thumb}`,       // path relatif: aman untuk GitHub Pages & Cloudflare Pages
  demoUrl: `${base}/`,
  discussUrl: meta.discussUrl || defaultDiscuss
}));

await mkdir("data", { recursive: true });
await writeFile(OUT_FILE, JSON.stringify(cards, null, 2) + "\n");
console.log(`Katalog dibuat: ${cards.length} kartu -> ${OUT_FILE}`);
import { cp, rm } from "node:fs/promises";
await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
for (const p of ["index.html", "assets", "card", "data"]) {
  await cp(p, `dist/${p}`, { recursive: true });
}
console.log("Folder dist siap di-deploy");