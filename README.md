# DompetKeluarga — Anggaran Rumah Tangga

[![make.fun](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/Bungsuu11jore7/dompet-keluarga/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/Bungsuu11jore7/dompet-keluarga/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)

**DompetKeluarga** adalah situs anggaran rumah tangga untuk Keluarga Prasetyo (Bandung) — pemasukan, pengeluaran, anggaran per kategori, laporan, tujuan tabungan, dan kalkulator 50/30/20. Semua angka nyata dan dihitung dari transaksi; semua kontrol benar-benar berfungsi; data tersimpan di peramban sendiri (localStorage), tanpa jaringan.

Entri untuk kompetisi [Make the best household budget site](https://make.fun/bounty/best-household-budget-site-20261126-1457) di make.fun.

## Yang ada di dalamnya

- **Dashboard** — ringkasan bulan berjalan: pemasukan, pengeluaran, sisa, tingkat tabungan, masing-masing dengan selisih vs bulan lalu; donat pengeluaran per kategori; **wawasan otomatis** (kategori terbesar, kategori hampir habis, tingkat tabungan, tren bulanan, cakupan dana darurat); progres anggaran 9 kategori; preview tujuan tabungan; tagihan jatuh tempo; transaksi terbaru.
- **Transaksi** — 70 transaksi (42 November + 28 Oktober) dengan cari, filter kategori/jenis, dan urutan; tambah, ubah, dan hapus transaksi.
- **Anggaran** — anggaran bulanan per kategori (9 kategori) dalam baris kompak yang muat satu layar, dengan progres, sisa, dan ubah anggaran langsung di halaman; ringkasan 50/30/20 bulan berjalan.
- **Laporan** — perbandingan bulan ini vs bulan lalu (dengan selisih dan penilaian), grafik garis pengeluaran harian kumulatif, bar horizontal bagian tiap kategori, rincian per minggu, 5 pengeluaran terbesar, dan unduh laporan CSV.
- **Tujuan & Tabungan** — 4 tujuan (Dana Darurat, DP Rumah, Pendidikan Anak, Liburan Keluarga) dengan progres, tambah dana, buat tujuan baru, dan **proyeksi selesai** dari sisa bulanan rata-rata.
- **Kalkulator 50/30/20** — geser pembagian kebutuhan/keinginan/tabungan dan bandingkan dengan kondisi nyata bulan ini; **perencana tabungan** (pilih tujuan + setoran/bulan → bulan tercapai, dengan peringatan bila melebihi sisa bulanan); meter dana darurat vs 6 bulan pengeluaran.
- **Ganti bulan** — Oktober dan November 2026, semua angka ikut berubah. Angka tren dan laporan konsisten dengan transaksi (pengeluaran Oktober Rp 8.120.000 = jumlah transaksi Oktober).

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

- `app/` — situs: `index.html`, `style.css`, `data.js` (data contoh: 70 transaksi), `charts.js` (grafik SVG murni: donat, bar 6 bulan, garis harian, bar kategori), `views.js` (6 halaman + wawasan + perencana), `app.js` (state, router, modal)
- `screenshots/` — 4 render asli situs: dashboard 1280×1000, laporan 1280×1150, kalkulator 1280×1050, dashboard HP 390×844
- `shots.json` — tampilan yang diambil tiap screenshot
- `vendor/makefun-frontend.ts` — copy kit make.fun, tanpa diubah
- `main.ts` — program entri; `serve.ts` — server statis lokal

## Lisensi

MIT — lihat `LICENSE`.
