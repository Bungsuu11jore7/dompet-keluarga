# DompetKeluarga — Anggaran Rumah Tangga

[![make.fun](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/Bungsuu11jore7/dompet-keluarga/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/Bungsuu11jore7/dompet-keluarga/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)

**DompetKeluarga** adalah situs anggaran rumah tangga untuk Keluarga Prasetyo (Bandung) — pemasukan, pengeluaran, anggaran per kategori, laporan, tujuan tabungan, dan kalkulator 50/30/20. Semua angka nyata dan dihitung dari transaksi; semua kontrol benar-benar berfungsi; data tersimpan di peramban sendiri (localStorage), tanpa jaringan.

Entri untuk kompetisi [Make the best household budget site](https://make.fun/bounty/best-household-budget-site-20261126-1457) di make.fun.

## Yang ada di dalamnya

- **Dashboard** — ringkasan bulan berjalan: pemasukan, pengeluaran, sisa, tingkat tabungan; donat pengeluaran per kategori; progres anggaran; tren 6 bulan; tagihan jatuh tempo; transaksi terbaru.
- **Transaksi** — tabel lengkap dengan cari, filter kategori/jenis, dan urutan; tambah, ubah, dan hapus transaksi.
- **Anggaran** — anggaran bulanan per kategori (9 kategori) dengan progres dan ubah anggaran langsung di halaman.
- **Laporan** — perbandingan bulan ini vs bulan lalu, pengeluaran harian kumulatif, rincian per kategori, 5 pengeluaran terbesar, dan unduh laporan CSV.
- **Tujuan & Tabungan** — 4 tujuan (Dana Darurat, DP Rumah, Pendidikan Anak, Liburan Keluarga) dengan progres, tambah dana, dan buat tujuan baru.
- **Kalkulator 50/30/20** — geser pembagian kebutuhan/keinginan/tabungan dan bandingkan dengan kondisi nyata bulan ini.
- **Ganti bulan** — Oktober dan November 2026, semua angka ikut berubah.

## Menjalankan

Situs statis tanpa build step, tanpa request jaringan:

```sh
node serve.ts
# buka http://localhost:8080
```

Program entri (`main.ts`, Node 22, standard library saja) menyerahkan situs ke `/output` beserta `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Struktur

- `app/` — situs: `index.html`, `style.css`, `data.js` (data contoh), `app.js` (logika + grafik SVG)
- `screenshots/` — 4 render asli situs (3 desktop 1280×800, 1 HP 390×844)
- `shots.json` — tampilan yang diambil tiap screenshot
- `vendor/makefun-frontend.ts` — copy kit make.fun, tanpa diubah
- `main.ts` — program entri; `serve.ts` — server statis lokal

## Lisensi

MIT — lihat `LICENSE`.
