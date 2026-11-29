// DompetKeluarga v2 — grafik SVG murni, tanpa library dan tanpa jaringan.
// Semua grafik dihitung dari transaksi; tidak ada angka yang ditulis tangan.
window.DK_CHARTS = (function () {
  "use strict";

  // Donat pengeluaran per kategori; lubang tengah berisi total belanja.
  function donutSVG(parts, total) {
    if (!parts.length || total <= 0) {
      return '<p class="muted">Belum ada pengeluaran bulan ini.</p>';
    }
    var r = 62, c = 2 * Math.PI * r, off = 0, segs = "";
    parts.forEach(function (p) {
      var frac = p.value / total;
      var len = Math.max(frac * c - 2, 0);
      segs += '<circle cx="90" cy="90" r="' + r + '" fill="none" stroke="' + p.color +
        '" stroke-width="26" stroke-dasharray="' + len.toFixed(1) + " " + (c - len).toFixed(1) +
        '" stroke-dashoffset="' + (-off).toFixed(1) + '" transform="rotate(-90 90 90)"/>';
      off += frac * c;
    });
    return '<svg class="chart donut" viewBox="0 0 180 180" role="img" aria-label="Pengeluaran per kategori">' + segs +
      '<text x="90" y="86" text-anchor="middle" font-size="14.5" font-weight="800" fill="#1c2b21">' +
      window.DK_FMT.rpShort(total) + '</text>' +
      '<text x="90" y="105" text-anchor="middle" font-size="10.5" fill="#4b5a50">total belanja</text></svg>';
  }

  // Bar ganda 6 bulan: pemasukan (hijau) vs pengeluaran (jingga).
  // Bulan yang ada transaksi dihitung dari transaksi, bukan dari ringkasan.
  function barsSVG(rows) {
    var max = 0;
    rows.forEach(function (r) { max = Math.max(max, r.income, r.expense); });
    max = Math.ceil(max / 5000000) * 5000000;
    var W = 560, H = 208, base = 178, bw = 26, gap = 34, x0 = 30, out = "";
    rows.forEach(function (r, i) {
      var x = x0 + i * (bw * 2 + gap);
      var hi = Math.round((r.income / max) * 138), he = Math.round((r.expense / max) * 138);
      out += '<rect x="' + x + '" y="' + (base - hi) + '" width="' + bw + '" height="' + hi + '" rx="4" fill="#166534"/>';
      out += '<rect x="' + (x + bw + 4) + '" y="' + (base - he) + '" width="' + bw + '" height="' + he + '" rx="4" fill="#d97706"/>';
      out += '<text x="' + (x + bw) + '" y="198" text-anchor="middle" font-size="12" fill="#4b5a50">' + r.month + "</text>";
    });
    out += '<line x1="8" y1="' + base + '" x2="552" y2="' + base + '" stroke="#e7e0d3" stroke-width="1"/>';
    out += '<text x="8" y="16" font-size="12" fill="#4b5a50">Juta rupiah</text>';
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Tren pemasukan dan pengeluaran 6 bulan">' + out + "</svg>" +
      '<div class="legend"><span><i class="dot" style="background:#166534"></i>Pemasukan</span>' +
      '<span><i class="dot" style="background:#d97706"></i>Pengeluaran</span></div>';
  }

  // Garis pengeluaran kumulatif harian dalam sebulan.
  function lineSVG(daily, maxDay, total, monthShort) {
    var pts = [], cum = 0, maxV = 1;
    for (var d = 1; d <= maxDay; d++) { cum += daily[d] || 0; pts.push(cum); maxV = Math.max(maxV, cum); }
    var W = 560, H = 180, padL = 46, padB = 24, iw = W - padL - 12, ih = H - 26 - padB;
    var xy = pts.map(function (v, i) {
      return (padL + (i / (maxDay - 1)) * iw).toFixed(1) + "," + (H - padB - (v / maxV) * ih).toFixed(1);
    }).join(" ");
    var area = padL + "," + (H - padB) + " " + xy + " " + (padL + iw).toFixed(1) + "," + (H - padB);
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Pengeluaran kumulatif harian">' +
      '<polygon points="' + area + '" fill="#e3f0e6"/>' +
      '<polyline points="' + xy + '" fill="none" stroke="#166534" stroke-width="2.5"/>' +
      '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - 12) + '" y2="' + (H - padB) + '" stroke="#e7e0d3"/>' +
      '<text x="4" y="18" font-size="11" fill="#4b5a50">' + window.DK_FMT.rpShort(maxV) + '</text>' +
      '<text x="' + padL + '" y="' + (H - 6) + '" font-size="11" fill="#4b5a50">1 ' + monthShort + '</text>' +
      '<text x="' + (W - 52) + '" y="' + (H - 6) + '" font-size="11" fill="#4b5a50">' + maxDay + " " + monthShort + "</text></svg>";
  }

  // Bar horizontal: bagian tiap kategori dari total pengeluaran.
  function hbarsSVG(rows, total) {
    if (!rows.length || total <= 0) return '<p class="muted">Belum ada pengeluaran bulan ini.</p>';
    var out = rows.map(function (r) {
      var pct = Math.round((r.value / total) * 100);
      return '<div class="hbar-row"><span class="hbar-name"><i class="dot" style="background:' + r.color + '"></i>' +
        window.DK_FMT.esc(r.label) + '</span><span class="hbar-bar"><i style="width:' + pct + '%;background:' + r.color + '"></i></span>' +
        '<span class="hbar-num num">' + pct + "% &middot; " + window.DK_FMT.rp(r.value) + "</span></div>";
    }).join("");
    return '<div class="hbars">' + out + "</div>";
  }

  return { donutSVG: donutSVG, barsSVG: barsSVG, lineSVG: lineSVG, hbarsSVG: hbarsSVG };
})();
