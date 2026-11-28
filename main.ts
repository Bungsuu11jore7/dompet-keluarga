// DompetKeluarga — program entri (Node 22, standard library only).
//
// Menyerahkan situs di app/ beserta screenshot-nya: menyalin app/ dan
// screenshots/ dari samping file ini ke direktori output, lalu menulis
// /output/dossier.json — ringkasan yang dibaca juri (screenshot, file
// dan byte saat pertama dimuat, dan sumber) — dengan library make.fun
// yang di-vendor. vendor/makefun-frontend.ts dibiarkan apa adanya:
// scorer mengharuskan dossier.json sama persis byte demi byte dengan
// yang ditulis copy library-nya sendiri.
//
// Output default-nya path absolut /output; kalau tidak bisa ditulis
// (mis. direktori kerja read-only), jatuh ke direktori temporer.
// Di luar container grader, MAKEFUN_OUTPUT_DIR menggantikan /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-frontend.ts";

const here = fileURLToPath(new URL(".", import.meta.url));

function resolveOut(): string {
  const wanted = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  try {
    mkdirSync(wanted, { recursive: true });
    return wanted;
  } catch {
    // /output tidak bisa ditulis: pakai direktori temporer, jangan crash.
    return mkdtempSync(join(tmpdir(), "dompetkeluarga-out-"));
  }
}

const out = resolveOut();
cpSync(join(here, "app"), join(out, "app"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}

// Batas yang sama dengan gate scorer (reference/gate.json): hanya
// text_max_bytes yang membentuk byte; sisanya menolak entri yang
// scorer akan tolak (lebih dari 4 screenshot atau satu di atas 256 KiB;
// lebih dari 993 file dan direktori di app/ atau 16 MiB file app/:
// app/ dihitung di samping batas 1000 entri /output sendiri, berikut
// screenshots/ dan dossier.json-nya).
writeFileSync(
  join(out, "dossier.json"),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  }),
);
console.log("DompetKeluarga diserahkan ke " + out);
