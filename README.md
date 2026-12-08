# DIGTA Invite Catalog (Otomatis)
> MAsih gagal deploy cf
Katalog undangan dan kartu digital statis. Daftar kartu **terisi otomatis** dari folder `card/`:
tambah folder kartu baru, push ke GitHub, dan katalog ikut diperbarui saat deploy.

## Alur Kerja

1. Buat folder `card/<nama-kartu>/` berisi `index.html`, `thumb.*`, dan `card.json`.
2. Commit / push ke GitHub (branch `main`).
3. Deploy menjalankan `node scripts/build-catalog.mjs`.
4. Script memindai `card/*` dan menulis `data/cards.json`.
5. `index.html` membaca `data/cards.json`, lalu menampilkan kartu lengkap dengan thumbnail dan link demo.

## Struktur Folder

```
digta-catalog/
├─ index.html                  Halaman katalog
├─ catalog.config.json         Pengaturan global (prefix kode, link diskusi default)
├─ assets/
│  ├─ css/style.css
│  ├─ js/app.js                Render katalog, filter, pencarian, tema, modal
│  ├─ images/digta-invite-lockup.svg
│  ├─ images/digta-invite-lockup-dark.svg
│  └─ images/digta-icon.svg
├─ scripts/build-catalog.mjs   Pembuat data/cards.json
├─ card/
│  ├─ card-a/                  Kartu contoh (HTML inline)
│  │  ├─ index.html
│  │  ├─ thumb.svg             Ganti dengan thumb.webp / png / jpg asli
│  │  └─ card.json
│  ├─ card-b/                  Duplikat contoh
│  └─ card-c/                  Duplikat contoh
├─ data/cards.json             Dibuat otomatis (di-ignore git)
└─ .github/workflows/pages.yml Deploy GitHub Pages
```

## Menambah Kartu Baru

1. Salin salah satu folder contoh, misalnya `card/card-a/`, lalu ganti namanya (`card/card-d/`).
2. Timpa `index.html` dengan desain kartu Anda. CSS dan JS boleh inline, atau file pendukung diletakkan di folder yang sama dan dipanggil dengan **path relatif** (`src="foto.jpg"`, bukan `src="/foto.jpg"`).
3. Taruh thumbnail di folder yang sama dengan nama `thumb` (rasio 3:4, misalnya 600×800 px).
   Urutan prioritas: `thumb.webp`, `thumb.png`, `thumb.jpg`, `thumb.jpeg`, `thumb.svg`.
4. Isi `card.json`:

```json
{
  "title": "Judul Kartu",
  "category": ["Ulang Tahun", "Lucu"],
  "description": "Deskripsi singkat untuk katalog.",
  "discussUrl": "https://wa.me/62xxxxxxxxxx",
  "order": 4
}
```

| Field | Wajib | Keterangan |
| --- | --- | --- |
| `title` | Disarankan | Judul kartu (default: nama folder) |
| `category` | Disarankan | Mendukung satu kategori berbentuk string atau beberapa kategori berbentuk array. Tombol filter dibuat otomatis dari seluruh kategori unik (default: `["Lainnya"]`). |
| `description` | Opsional | Teks di kartu dan modal pratinjau |
| `discussUrl` | Opsional | Link tombol "Diskusikan Desain" (default: `defaultDiscussUrl`) |
| `code` | Opsional | Kode kartu, misalnya `DGT-07` (default: otomatis `DGT-01`, `DGT-02`, dst.) |
| `order` | Opsional | Urutan tampil, angka kecil lebih dulu (default: urut nama folder) |

Folder yang tidak punya `index.html` atau `thumb.*` akan dilewati. Alasannya tercatat di log build.

### Kategori tunggal dan multi-kategori

Format string lama tetap didukung:

```json
{ "category": "Ulang Tahun" }
```

Untuk memasukkan satu kartu ke beberapa filter kategori, gunakan array:

```json
{ "category": ["Ulang Tahun", "Lucu", "Animasi"] }
```

Builder akan menormalisasi keduanya menjadi array pada `data/cards.json`. Filter dan pencarian katalog membaca seluruh kategori. Pagination menampilkan 8 kartu per halaman dan akan kembali ke halaman pertama ketika pencarian atau filter berubah.

## Pengaturan Global

`catalog.config.json`:

```json
{
  "codePrefix": "DGT",
  "defaultDiscussUrl": "https://wa.me/62xxxxxxxxxx"
}
```

Isi `defaultDiscussUrl` dengan link WhatsApp atau form Anda agar semua tombol "Diskusikan Desain" langsung berfungsi.

## Deploy

### GitHub Pages (simulasi)

1. Upload seluruh isi folder ini ke repo GitHub (branch `main`).
2. Buka **Settings → Pages → Source → GitHub Actions**.
3. Workflow `.github/workflows/pages.yml` berjalan otomatis (cek di tab **Actions**).
4. Buka `https://<username>.github.io/<nama-repo>/`.

Semua path di katalog bersifat relatif, jadi aman dengan subpath repo.

### Cloudflare Pages

1. **Workers & Pages → Create → Pages → Connect to Git**, pilih repo.
2. Isi pengaturan build:
   - Build command: `node scripts/build-catalog.mjs`
   - Build output directory: `/` (root repo)
   - Environment variable (opsional): `NODE_VERSION=20`
3. Setiap push ke GitHub memicu build dan deploy otomatis.

### Cloudflare Workers (Workers Builds)

Cloudflare kini merekomendasikan Workers dibanding Pages. Konfigurasinya ada di `wrangler.jsonc`
(`assets.directory` = `./dist`). Folder `dist/` dan `data/cards.json` dibuat oleh skrip build,
jadi **build command wajib diisi**; kalau tidak, katalog menampilkan pesan "Data katalog belum tersedia".

1. **Workers & Pages → Create → Import a repository**, pilih repo.
2. Di **Settings → Build**, isi:
   - Build command: `npm run build` (atau `node scripts/build-catalog.mjs`)
   - Deploy command: `npx wrangler deploy`
   - Root directory: kosongkan
   - Variable (opsional): `NODE_VERSION=20`
3. Setiap push ke GitHub memicu build dan deploy otomatis.

## Menguji Secara Lokal (Opsional)

Membuka `index.html` langsung dengan `file://` tidak akan berfungsi karena browser memblokir `fetch`. Gunakan server lokal:

```bash
node scripts/build-catalog.mjs
npx serve .
# atau: python -m http.server 8000
```

## Catatan

- `card-b` dan `card-c` hanyalah **duplikat contoh** dari `card-a` untuk memperlihatkan filter kategori. Hapus atau ganti dengan kartu asli.
- `thumb.svg` pada kartu contoh adalah placeholder. Ganti dengan screenshot kartu (`thumb.webp` atau `thumb.png`). File SVG tidak perlu dihapus karena versi webp/png diprioritaskan.
- Halaman katalog memakai `noindex, nofollow`. Hapus meta tersebut di `index.html` jika katalog ingin dipublikasikan ke mesin pencari.
- Kartu contoh memuat Tailwind CSS dan Google Fonts lewat CDN, sehingga butuh koneksi internet saat dibuka.
- Logo DIGTA Invite berada di `assets/images/digta-invite-lockup.svg` (tema terang) dan `assets/images/digta-invite-lockup-dark.svg` (tema gelap). Ikon favicon menggunakan `assets/images/digta-icon.svg`. Pengaturan logo tema berada di `LOGO_CONFIG` pada `assets/js/app.js`.
- Pagination katalog menggunakan 8 kartu per halaman (`PAGE_SIZE` di `assets/js/app.js`).

## Kredit

DIGTA Creative Digital Lab. Katalog ini dibangun dengan HTML, CSS, dan JavaScript vanilla tanpa framework.
