// DompetKeluarga — aplikasi anggaran rumah tangga, tanpa jaringan.
// Semua angka dihitung dari transaksi; state tersimpan di localStorage.
(function () {
  "use strict";
  var KEY = "dk-state-v1";
  var seed = window.DK_SEED;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.transactions && s.goals) return s;
      }
    } catch (e) { /* penyimpanan tidak tersedia: pakai data contoh */ }
    return fresh();
  }
  function fresh() {
    return {
      month: "2026-11",
      transactions: clone(seed.transactions),
      goals: clone(seed.goals),
      budgets: {},
    };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* abaikan */ }
  }
  var state = load();

  // ---------- util ----------
  var nf = new Intl.NumberFormat("id-ID");
  function rp(n) { return "Rp " + nf.format(Math.round(n)); }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function catById(id) {
    for (var i = 0; i < seed.categories.length; i++) if (seed.categories[i].id === id) return seed.categories[i];
    return null;
  }
  function budgetOf(id) {
    var c = catById(id);
    if (!c) return 0;
    return state.budgets[id] != null ? state.budgets[id] : c.budget;
  }
  function monthTx() {
    return state.transactions.filter(function (t) { return t.date.indexOf(state.month) === 0; });
  }
  function totals() {
    var inc = 0, exp = 0;
    monthTx().forEach(function (t) { if (t.cat === "income") inc += t.amount; else exp += t.amount; });
    return { income: inc, expense: exp, left: inc - exp, rate: inc > 0 ? (inc - exp) / inc : 0 };
  }
  function byCat() {
    var out = {};
    monthTx().forEach(function (t) {
      if (t.cat === "income") return;
      out[t.cat] = (out[t.cat] || 0) + t.amount;
    });
    return out;
  }
  function monthLabel() { return seed.monthLabels[state.month] || state.month; }
  function fmtDate(d) {
    var p = d.split("-");
    return parseInt(p[2], 10) + " " + ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"][parseInt(p[1], 10) - 1] + " " + p[0];
  }
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }

  // ---------- grafik SVG murni ----------
  function donutSVG(parts) {
    // parts: [{label, value, color}] — donat dengan lubang tengah berisi total.
    var total = parts.reduce(function (a, p) { return a + p.value; }, 0);
    if (total <= 0) return '<p class="muted">Belum ada pengeluaran bulan ini.</p>';
    var r = 74, c = 2 * Math.PI * r, off = 0, segs = "";
    parts.forEach(function (p) {
      var frac = p.value / total, len = Math.max(frac * c - 2, 0);
      segs += '<circle cx="100" cy="100" r="' + r + '" fill="none" stroke="' + p.color +
        '" stroke-width="30" stroke-dasharray="' + len.toFixed(1) + " " + (c - len).toFixed(1) +
        '" stroke-dashoffset="' + (-off).toFixed(1) + '" transform="rotate(-90 100 100)"/>';
      off += frac * c;
    });
    return '<svg class="chart" viewBox="0 0 200 200" role="img" aria-label="Pengeluaran per kategori">' + segs +
      '<text x="100" y="96" text-anchor="middle" font-size="15" font-weight="700" fill="#1c2b21">' + rp(total) + '</text>' +
      '<text x="100" y="116" text-anchor="middle" font-size="11" fill="#4b5a50">total belanja</text></svg>';
  }
  function barsSVG() {
    // Tren 6 bulan: pemasukan (hijau) vs pengeluaran (jingga). Bulan berjalan dihitung live.
    var cur = totals();
    var rows = seed.trend.map(function (t) {
      return { month: t.month, income: t.income, expense: t.expense == null ? cur.expense : t.expense };
    });
    var max = 0;
    rows.forEach(function (r) { max = Math.max(max, r.income, r.expense); });
    max = Math.ceil(max / 5000000) * 5000000;
    var W = 560, H = 220, base = 190, bw = 26, gap = 34, x0 = 28, out = "";
    rows.forEach(function (r, i) {
      var x = x0 + i * (bw * 2 + gap);
      var hi = Math.round((r.income / max) * 150), he = Math.round((r.expense / max) * 150);
      out += '<rect x="' + x + '" y="' + (base - hi) + '" width="' + bw + '" height="' + hi + '" rx="4" fill="#166534"/>';
      out += '<rect x="' + (x + bw + 4) + '" y="' + (base - he) + '" width="' + bw + '" height="' + he + '" rx="4" fill="#d97706"/>';
      out += '<text x="' + (x + bw) + '" y="208" text-anchor="middle" font-size="12" fill="#4b5a50">' + r.month + "</text>";
    });
    out += '<line x1="8" y1="' + base + '" x2="552" y2="' + base + '" stroke="#e7e0d3" stroke-width="1"/>';
    out += '<text x="8" y="18" font-size="12" fill="#4b5a50">Juta rupiah</text>';
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Tren pemasukan dan pengeluaran 6 bulan">' + out + "</svg>" +
      '<div class="legend"><span><i class="dot" style="background:#166534"></i>Pemasukan</span>' +
      '<span><i class="dot" style="background:#d97706"></i>Pengeluaran</span></div>';
  }
  function lineSVG() {
    // Pengeluaran harian bulan berjalan (kumulatif).
    var days = {};
    monthTx().forEach(function (t) {
      if (t.cat === "income") return;
      var d = parseInt(t.date.split("-")[2], 10);
      days[d] = (days[d] || 0) + t.amount;
    });
    var pts = [], cum = 0, maxDay = 31, maxV = 1;
    for (var d = 1; d <= maxDay; d++) { cum += days[d] || 0; pts.push(cum); maxV = Math.max(maxV, cum); }
    var W = 560, H = 190, padL = 44, padB = 24, iw = W - padL - 12, ih = H - 26 - padB;
    var xy = pts.map(function (v, i) {
      return (padL + (i / (maxDay - 1)) * iw).toFixed(1) + "," + (H - padB - (v / maxV) * ih).toFixed(1);
    }).join(" ");
    var area = padL + "," + (H - padB) + " " + xy + " " + (padL + iw).toFixed(1) + "," + (H - padB);
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Pengeluaran kumulatif harian">' +
      '<polygon points="' + area + '" fill="#e3f0e6"/>' +
      '<polyline points="' + xy + '" fill="none" stroke="#166534" stroke-width="2.5"/>' +
      '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - 12) + '" y2="' + (H - padB) + '" stroke="#e7e0d3"/>' +
      '<text x="4" y="20" font-size="11" fill="#4b5a50">' + rp(maxV) + '</text>' +
      '<text x="' + padL + '" y="' + (H - 6) + '" font-size="11" fill="#4b5a50">1 Nov</text>' +
      '<text x="' + (W - 52) + '" y="' + (H - 6) + '" font-size="11" fill="#4b5a50">30 Nov</text></svg>';
  }

  // ---------- tampilan ----------
  var view = document.getElementById("view");
  function statCard(label, value, sub, cls) {
    return '<div class="card stat ' + (cls || "") + '"><div class="label">' + label + '</div>' +
      '<div class="value num">' + value + '</div><div class="sub">' + sub + "</div></div>";
  }
  function catChip(t) {
    if (t.cat === "income") return '<span class="cat-chip"><i class="dot" style="background:#166534"></i>Pemasukan</span>';
    var c = catById(t.cat);
    return '<span class="cat-chip"><i class="dot" style="background:' + (c ? c.color : "#94a3b8") + '"></i>' + esc(c ? c.name : t.cat) + "</span>";
  }
  function txRow(t, withActions) {
    return "<tr><td>" + fmtDate(t.date) + "</td><td>" + esc(t.desc) + "</td><td>" + catChip(t) + "</td>" +
      '<td class="amt num ' + (t.cat === "income" ? "pos" : "neg") + '">' + (t.cat === "income" ? "+" : "−") + rp(t.amount) + "</td>" +
      (withActions ? '<td class="amt"><button type="button" class="btn ghost small" data-edit="' + t.id + '">Ubah</button> ' +
        '<button type="button" class="btn danger small" data-del="' + t.id + '">Hapus</button></td>' : "") + "</tr>";
  }
  function txTable(list, withActions) {
    if (!list.length) return '<p class="muted">Tidak ada transaksi yang cocok.</p>';
    return '<div style="overflow-x:auto"><table><thead><tr><th>Tanggal</th><th>Deskripsi</th><th>Kategori</th>' +
      '<th class="amt">Jumlah</th>' + (withActions ? "<th class='amt'>Aksi</th>" : "") + "</tr></thead><tbody>" +
      list.map(function (t) { return txRow(t, withActions); }).join("") + "</tbody></table></div>";
  }

  function renderDashboard() {
    var t = totals(), bc = byCat();
    var spent = t.expense, budgetTotal = seed.categories.reduce(function (a, c) { return a + budgetOf(c.id); }, 0);
    var parts = seed.categories.map(function (c) { return { label: c.name, value: bc[c.id] || 0, color: c.color }; })
      .filter(function (p) { return p.value > 0; }).sort(function (a, b) { return b.value - a.value; });
    var recent = monthTx().slice().sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 8);
    var savePct = Math.round(t.rate * 100);
    var budgetRows = seed.categories.map(function (c) {
      var used = bc[c.id] || 0, b = budgetOf(c.id), pct = b > 0 ? Math.round((used / b) * 100) : 0;
      var cls = pct > 100 ? "over" : pct >= 85 ? "warn" : "";
      return '<div class="budget-row"><i class="dot" style="background:' + c.color + '"></i>' +
        '<span class="bname">' + esc(c.name) + '</span>' +
        '<span class="bnums num">' + rp(used) + " / " + rp(b) + "</span>" +
        '<span class="bar ' + cls + '"><i style="width:' + Math.min(pct, 100) + '%"></i></span></div>';
    }).join("");
    view.innerHTML =
      "<h1>Halo, Keluarga Prasetyo</h1>" +
      '<p class="muted">Ringkasan anggaran <strong>' + monthLabel() + '</strong> — ' + esc(seed.household.members) + ".</p>" +
      '<div class="grid grid-3">' +
      statCard("Pemasukan", rp(t.income), "3 sumber: gaji Andi, gaji Sari, freelance", "good") +
      statCard("Pengeluaran", rp(t.expense), "dari anggaran " + rp(budgetTotal), "") +
      statCard("Sisa bulan ini", rp(t.left), "Tingkat tabungan " + savePct + "% dari pemasukan", t.left >= 0 ? "good" : "bad") +
      "</div>" +
      '<div class="grid grid-dash" style="margin-top:16px">' +
      '<div class="card"><h2>Pengeluaran per kategori</h2><div class="donut-wrap">' + donutSVG(parts) + "</div>" +
      '<div class="legend">' + parts.map(function (p) {
        return '<span><i class="dot" style="background:' + p.color + '"></i>' + esc(p.label) + " " + rp(p.value) + "</span>";
      }).join("") + "</div></div>" +
      '<div class="card"><h2>Anggaran per kategori</h2>' + budgetRows +
      '<p style="margin-top:12px"><a class="btn ghost small" href="#/anggaran">Atur anggaran &rarr;</a></p></div>' +
      "</div>" +
      '<div class="grid grid-dash" style="margin-top:16px">' +
      '<div class="card"><h2>Tren 6 bulan terakhir</h2>' + barsSVG() +
      '<p class="small muted">Pengeluaran November turun karena cicilan dan belanja lebih terkendali; selisihnya masuk tabungan DP rumah.</p></div>' +
      '<div class="card"><h2>Tagihan jatuh tempo</h2>' +
      seed.bills.map(function (b) {
        return '<div class="bill-row"><span>' + esc(b.name) + ' <span class="muted small">&middot; ' + esc(b.date) + "</span></span>" +
          '<strong class="num">' + rp(b.amount) + "</strong></div>";
      }).join("") +
      '<p class="small muted" style="margin-top:12px">Total tagihan Desember: <strong class="num">' +
      rp(seed.bills.reduce(function (a, b) { return a + b.amount; }, 0)) + "</strong></p></div>" +
      "</div>" +
      '<div class="card" style="margin-top:16px"><h2>Transaksi terbaru</h2>' + txTable(recent, false) +
      '<p style="margin-top:12px"><a class="btn ghost small" href="#/transaksi">Lihat semua transaksi &rarr;</a></p></div>';
  }

  var txFilter = { q: "", cat: "all", type: "all", sort: "new" };
  function renderTransactions() {
    var list = monthTx().filter(function (t) {
      if (txFilter.q && t.desc.toLowerCase().indexOf(txFilter.q) < 0) return false;
      if (txFilter.cat !== "all" && t.cat !== txFilter.cat) return false;
      if (txFilter.type === "in" && t.cat !== "income") return false;
      if (txFilter.type === "out" && t.cat === "income") return false;
      return true;
    });
    list.sort(function (a, b) {
      if (txFilter.sort === "old") return a.date.localeCompare(b.date);
      if (txFilter.sort === "big") return b.amount - a.amount;
      if (txFilter.sort === "small") return a.amount - b.amount;
      return b.date.localeCompare(a.date) || b.amount - a.amount;
    });
    var t = totals();
    view.innerHTML =
      "<h1>Transaksi " + monthLabel() + "</h1>" +
      '<p class="muted">' + list.length + " transaksi &middot; pemasukan " + rp(t.income) + " &middot; pengeluaran " + rp(t.expense) + ".</p>" +
      '<div class="card"><div class="toolbar">' +
      '<div class="field grow"><label for="f-q">Cari deskripsi</label><input id="f-q" type="search" placeholder="cth: Super Indo" value="' + esc(txFilter.q) + '"></div>' +
      '<div class="field"><label for="f-cat">Kategori</label><select id="f-cat"><option value="all">Semua kategori</option>' +
      '<option value="income"' + (txFilter.cat === "income" ? " selected" : "") + '>Pemasukan</option>' +
      seed.categories.map(function (c) {
        return '<option value="' + c.id + '"' + (txFilter.cat === c.id ? " selected" : "") + ">" + esc(c.name) + "</option>";
      }).join("") + "</select></div>" +
      '<div class="field"><label for="f-type">Jenis</label><select id="f-type">' +
      '<option value="all"' + (txFilter.type === "all" ? " selected" : "") + '>Semua</option>' +
      '<option value="in"' + (txFilter.type === "in" ? " selected" : "") + '>Pemasukan</option>' +
      '<option value="out"' + (txFilter.type === "out" ? " selected" : "") + '>Pengeluaran</option></select></div>' +
      '<div class="field"><label for="f-sort">Urutkan</label><select id="f-sort">' +
      '<option value="new"' + (txFilter.sort === "new" ? " selected" : "") + '>Terbaru</option>' +
      '<option value="old"' + (txFilter.sort === "old" ? " selected" : "") + '>Terlama</option>' +
      '<option value="big"' + (txFilter.sort === "big" ? " selected" : "") + '>Jumlah terbesar</option>' +
      '<option value="small"' + (txFilter.sort === "small" ? " selected" : "") + '>Jumlah terkecil</option></select></div>' +
      '<div><button type="button" class="btn" id="btn-add-tx">+ Tambah transaksi</button></div>' +
      "</div>" + txTable(list, true) + "</div>";
    document.getElementById("f-q").addEventListener("input", function (e) { txFilter.q = e.target.value.toLowerCase(); rerenderKeepFocus("f-q"); });
    document.getElementById("f-cat").addEventListener("change", function (e) { txFilter.cat = e.target.value; render(); });
    document.getElementById("f-type").addEventListener("change", function (e) { txFilter.type = e.target.value; render(); });
    document.getElementById("f-sort").addEventListener("change", function (e) { txFilter.sort = e.target.value; render(); });
    document.getElementById("btn-add-tx").addEventListener("click", function () { openTxModal(null); });
  }
  function rerenderKeepFocus(id) {
    var pos = null, el = document.getElementById(id);
    if (el) pos = el.selectionStart;
    render();
    var el2 = document.getElementById(id);
    if (el2) { el2.focus(); if (pos != null) { try { el2.setSelectionRange(pos, pos); } catch (e) {} } }
  }

  function renderBudget() {
    var bc = byCat(), t = totals();
    var budgetTotal = seed.categories.reduce(function (a, c) { return a + budgetOf(c.id); }, 0);
    var rows = seed.categories.map(function (c) {
      var used = bc[c.id] || 0, b = budgetOf(c.id), pct = b > 0 ? Math.round((used / b) * 100) : 0;
      var left = b - used;
      var pill = pct > 100 ? '<span class="pill bad">Lewat ' + rp(-left) + "</span>"
        : pct >= 85 ? '<span class="pill warn">' + pct + "% terpakai</span>"
        : '<span class="pill ok">Sisa ' + rp(left) + "</span>";
      var cls = pct > 100 ? "over" : pct >= 85 ? "warn" : "";
      return '<div class="budget-edit"><div class="be-top"><span class="bname"><i class="dot" style="background:' + c.color + '"></i>' +
        esc(c.name) + "</span>" + pill + "</div>" +
        '<div class="be-mid"><span class="bar ' + cls + '"><i style="width:' + Math.min(pct, 100) + '%"></i></span></div>' +
        '<div class="be-bottom"><span class="small muted num">' + rp(used) + " dari " + rp(b) + " (" + pct + "%)</span>" +
        '<span class="be-edit"><label class="small" for="bg-' + c.id + '">Ubah anggaran</label> ' +
        '<input id="bg-' + c.id + '" type="number" min="0" step="50000" value="' + b + '"> ' +
        '<button type="button" class="btn ghost small" data-save-budget="' + c.id + '">Simpan</button></span></div></div>';
    }).join("");
    var needs = ["belanja", "makan", "transport", "rumah", "sekolah", "kesehatan", "cicilan"]
      .reduce(function (a, id) { return a + (bc[id] || 0); }, 0);
    var wants = (bc.hiburan || 0) + (bc.lain || 0);
    view.innerHTML =
      "<h1>Anggaran " + monthLabel() + "</h1>" +
      '<p class="muted">Total anggaran ' + rp(budgetTotal) + " &middot; terpakai " + rp(t.expense) + " (" +
      Math.round((t.expense / budgetTotal) * 100) + "%) &middot; pemasukan " + rp(t.income) + ".</p>" +
      '<div class="callout green" style="margin-bottom:16px"><strong>Aturan 50/30/20 bulan ini:</strong> kebutuhan ' +
      rp(needs) + " (" + Math.round((needs / t.income) * 100) + "%), keinginan " + rp(wants) + " (" +
      Math.round((wants / t.income) * 100) + "%), tabungan " + rp(t.left) + " (" + Math.round(t.rate * 100) +
      "%). Idealnya kebutuhan 50%, keinginan 30%, tabungan 20% — keluarga ini menabung di atas target.</div>" +
      '<div class="card">' + rows + "</div>" +
      '<p style="margin-top:12px"><a class="btn ghost" href="#/kalkulator">Buka kalkulator 50/30/20 &rarr;</a></p>';
  }

  function renderReport() {
    var t = totals(), bc = byCat();
    var other = state.month === "2026-11" ? "2026-10" : "2026-11";
    function sumFor(m) {
      var inc = 0, exp = 0;
      state.transactions.forEach(function (x) {
        if (x.date.indexOf(m) !== 0) return;
        if (x.cat === "income") inc += x.amount; else exp += x.amount;
      });
      return { income: inc, expense: exp, left: inc - exp };
    }
    var a = sumFor(state.month), b = sumFor(other);
    function cmpRow(label, va, vb) {
      var d = va - vb, pct = vb ? Math.round((d / vb) * 100) : 0;
      return "<tr><td>" + label + '</td><td class="amt num">' + rp(va) + '</td><td class="amt num">' + rp(vb) +
        '</td><td class="amt num ' + (d <= 0 ? "pos" : "neg") + '">' + (d > 0 ? "+" : "") + rp(d) + " (" + (pct > 0 ? "+" : "") + pct + "%)</td></tr>";
    }
    var top = monthTx().filter(function (x) { return x.cat !== "income"; })
      .sort(function (x, y) { return y.amount - x.amount; }).slice(0, 5);
    var catRows = seed.categories.map(function (c) {
      return { c: c, v: bc[c.id] || 0 };
    }).sort(function (x, y) { return y.v - x.v; });
    view.innerHTML =
      "<h1>Laporan " + monthLabel() + "</h1>" +
      '<p class="muted">Perbandingan dengan ' + seed.monthLabels[other] + ", rincian per kategori, dan pengeluaran terbesar.</p>" +
      '<div class="grid grid-2">' +
      '<div class="card"><h2>Bulan ini vs bulan lalu</h2><table><thead><tr><th></th><th class="amt">' + monthLabel() +
      '</th><th class="amt">' + seed.monthLabels[other] + '</th><th class="amt">Selisih</th></tr></thead><tbody>' +
      cmpRow("Pemasukan", a.income, b.income) + cmpRow("Pengeluaran", a.expense, b.expense) + cmpRow("Sisa", a.left, b.left) +
      "</tbody></table></div>" +
      '<div class="card"><h2>Pengeluaran harian (kumulatif)</h2>' + lineSVG() + "</div>" +
      "</div>" +
      '<div class="grid grid-2" style="margin-top:16px">' +
      '<div class="card"><h2>Pengeluaran per kategori</h2><table><thead><tr><th>Kategori</th><th class="amt">Jumlah</th><th class="amt">Bagian</th></tr></thead><tbody>' +
      catRows.map(function (r) {
        return "<tr><td>" + catChip({ cat: r.c.id }) + '</td><td class="amt num">' + rp(r.v) + '</td><td class="amt num">' +
          (t.expense ? Math.round((r.v / t.expense) * 100) : 0) + "%</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<div class="card"><h2>5 pengeluaran terbesar</h2><table><thead><tr><th>Tanggal</th><th>Deskripsi</th><th class="amt">Jumlah</th></tr></thead><tbody>' +
      top.map(function (x) {
        return "<tr><td>" + fmtDate(x.date) + "</td><td>" + esc(x.desc) + '</td><td class="amt num">' + rp(x.amount) + "</td></tr>";
      }).join("") + "</tbody></table>" +
      '<p style="margin-top:14px"><button type="button" class="btn" id="btn-csv">Unduh laporan (CSV)</button></p></div>' +
      "</div>";
    document.getElementById("btn-csv").addEventListener("click", exportCSV);
  }
  function exportCSV() {
    var lines = ["tanggal,deskripsi,kategori,jenis,jumlah_rp"];
    monthTx().slice().sort(function (a, b) { return a.date.localeCompare(b.date); }).forEach(function (t) {
      var cat = t.cat === "income" ? "Pemasukan" : (catById(t.cat) || {}).name || t.cat;
      lines.push([t.date, '"' + t.desc.replace(/"/g, '""') + '"', '"' + cat + '"',
        t.cat === "income" ? "pemasukan" : "pengeluaran", t.amount].join(","));
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "dompetkeluarga-" + state.month + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast("Laporan CSV diunduh.");
  }

  function renderGoals() {
    var totalSaved = state.goals.reduce(function (a, g) { return a + g.saved; }, 0);
    var totalTarget = state.goals.reduce(function (a, g) { return a + g.target; }, 0);
    view.innerHTML =
      "<h1>Tujuan &amp; Tabungan</h1>" +
      '<p class="muted">Total terkumpul <strong class="num">' + rp(totalSaved) + "</strong> dari target <strong class='num'>" +
      rp(totalTarget) + "</strong> (" + Math.round((totalSaved / totalTarget) * 100) + "%).</p>" +
      '<div class="card">' + state.goals.map(function (g) {
        var pct = Math.min(Math.round((g.saved / g.target) * 100), 100);
        var done = g.saved >= g.target;
        return '<div class="goal"><div class="goal-head"><strong>' + esc(g.name) + "</strong>" +
          (done ? '<span class="pill ok">Tercapai</span>' : '<span class="pill warn">' + pct + "%</span>") + "</div>" +
          '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
          '<div class="small muted"><span class="num">' + rp(g.saved) + "</span> dari <span class='num'>" + rp(g.target) +
          "</span> &middot; " + esc(g.note) + "</div>" +
          '<div style="margin-top:8px"><button type="button" class="btn ghost small" data-add-funds="' + g.id + '">+ Tambah dana</button></div></div>';
      }).join("") + "</div>" +
      '<div class="card" style="margin-top:16px"><h2>Tujuan baru</h2>' +
      '<div class="form-grid"><div><label for="ng-name">Nama tujuan</label><input id="ng-name" type="text" placeholder="cth: Umroh keluarga"></div>' +
      '<div><label for="ng-target">Target (Rp)</label><input id="ng-target" type="number" min="100000" step="50000" placeholder="10000000"></div></div>' +
      '<p style="margin-top:12px"><button type="button" class="btn" id="btn-add-goal">Simpan tujuan baru</button></p></div>';
    document.getElementById("btn-add-goal").addEventListener("click", function () {
      var name = document.getElementById("ng-name").value.trim();
      var target = parseInt(document.getElementById("ng-target").value, 10);
      if (!name) { toast("Isi dulu nama tujuannya."); return; }
      if (!target || target <= 0) { toast("Target harus lebih dari Rp 0."); return; }
      state.goals.push({ id: "g" + Date.now(), name: name, target: target, saved: 0, note: "Tujuan baru" });
      save(); render(); toast("Tujuan “" + name + "” ditambahkan.");
    });
  }

  function renderCalculator() {
    var t = totals();
    var needs = ["belanja", "makan", "transport", "rumah", "sekolah", "kesehatan", "cicilan"]
      .reduce(function (a, id) { return a + ((byCat())[id] || 0); }, 0);
    var wants = ((byCat()).hiburan || 0) + ((byCat()).lain || 0);
    var actualNeeds = t.income ? Math.round((needs / t.income) * 100) : 0;
    var actualWants = t.income ? Math.round((wants / t.income) * 100) : 0;
    var actualSave = Math.round(t.rate * 100);
    view.innerHTML =
      "<h1>Kalkulator 50/30/20</h1>" +
      '<p class="muted">Aturan klasik: 50% kebutuhan, 30% keinginan, 20% tabungan. Geser pembagiannya dan bandingkan dengan kondisi nyata keluarga bulan ini.</p>' +
      '<div class="card"><div class="form-grid"><div class="full"><label for="calc-income">Pemasukan bulanan (Rp)</label>' +
      '<input id="calc-income" type="number" min="0" step="100000" value="' + t.income + '"></div></div>' +
      '<div class="slider-row"><label for="calc-needs">Kebutuhan</label><input id="calc-needs" type="range" min="0" max="100" value="50"><output id="out-needs">50%</output></div>' +
      '<div class="slider-row"><label for="calc-wants">Keinginan</label><input id="calc-wants" type="range" min="0" max="100" value="30"><output id="out-wants">30%</output></div>' +
      '<div class="slider-row"><label>Tabungan</label><span></span><output id="out-save">20%</output></div>' +
      '<div id="calc-result" style="margin-top:14px"></div></div>' +
      '<div class="card" style="margin-top:16px"><h2>Kondisi nyata ' + monthLabel() + '</h2>' +
      '<table><thead><tr><th>Kelompok</th><th class="amt">Nyata</th><th class="amt">Ideal 50/30/20</th><th class="amt">Penilaian</th></tr></thead><tbody>' +
      "<tr><td>Kebutuhan</td><td class='amt num'>" + actualNeeds + "%</td><td class='amt num'>50%</td><td class='amt'>" + (actualNeeds <= 50 ? '<span class="pill ok">Sesuai</span>' : '<span class="pill warn">Di atas ideal</span>') + "</td></tr>" +
      "<tr><td>Keinginan</td><td class='amt num'>" + actualWants + "%</td><td class='amt num'>30%</td><td class='amt'>" + (actualWants <= 30 ? '<span class="pill ok">Sesuai</span>' : '<span class="pill warn">Di atas ideal</span>') + "</td></tr>" +
      "<tr><td>Tabungan</td><td class='amt num'>" + actualSave + "%</td><td class='amt num'>20%</td><td class='amt'>" + (actualSave >= 20 ? '<span class="pill ok">Di atas target</span>' : '<span class="pill bad">Di bawah target</span>') + "</td></tr>" +
      "</tbody></table>" +
      '<p class="small muted" style="margin-top:10px">Kebutuhan = belanja, makan, transport, listrik/air/internet, sekolah, kesehatan, cicilan. Keinginan = hiburan dan lainnya.</p></div>';
    function updateCalc() {
      var inc = parseInt(document.getElementById("calc-income").value, 10) || 0;
      var n = parseInt(document.getElementById("calc-needs").value, 10);
      var w = parseInt(document.getElementById("calc-wants").value, 10);
      if (n + w > 100) { w = 100 - n; document.getElementById("calc-wants").value = w; }
      var s = 100 - n - w;
      document.getElementById("out-needs").textContent = n + "%";
      document.getElementById("out-wants").textContent = w + "%";
      document.getElementById("out-save").textContent = s + "%";
      document.getElementById("calc-result").innerHTML =
        '<div class="grid grid-3">' +
        statCard("Kebutuhan (" + n + "%)", rp((inc * n) / 100), "Belanja, makan, transport, rumah, sekolah, kesehatan, cicilan", "") +
        statCard("Keinginan (" + w + "%)", rp((inc * w) / 100), "Hiburan, jajan, dan lainnya", "") +
        statCard("Tabungan (" + s + "%)", rp((inc * s) / 100), "Dana darurat, DP rumah, pendidikan", "good") +
        "</div>";
    }
    ["calc-income", "calc-needs", "calc-wants"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", updateCalc);
    });
    updateCalc();
  }

  // ---------- modal transaksi ----------
  var modalRoot = document.getElementById("modal-root");
  function closeModal() { modalRoot.innerHTML = ""; }
  function openTxModal(existing) {
    var isEdit = !!existing;
    var d = existing || { date: state.month + "-28", desc: "", cat: "belanja", amount: "" };
    var type = d.cat === "income" ? "in" : "out";
    modalRoot.innerHTML =
      '<div class="modal-back" id="modal-back"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
      '<h2 id="modal-title">' + (isEdit ? "Ubah transaksi" : "Tambah transaksi") + "</h2>" +
      '<form id="tx-form"><div class="form-grid">' +
      '<div><label for="tx-date">Tanggal</label><input id="tx-date" type="date" required value="' + esc(d.date) + '"></div>' +
      '<div><label for="tx-type">Jenis</label><select id="tx-type"><option value="out"' + (type === "out" ? " selected" : "") + '>Pengeluaran</option><option value="in"' + (type === "in" ? " selected" : "") + '>Pemasukan</option></select></div>' +
      '<div class="full"><label for="tx-desc">Deskripsi</label><input id="tx-desc" type="text" required maxlength="80" placeholder="cth: Belanja mingguan Super Indo" value="' + esc(d.desc) + '"></div>' +
      '<div><label for="tx-cat">Kategori</label><select id="tx-cat">' +
      seed.categories.map(function (c) {
        return '<option value="' + c.id + '"' + (d.cat === c.id ? " selected" : "") + ">" + esc(c.name) + "</option>";
      }).join("") + "</select></div>" +
      '<div><label for="tx-amount">Jumlah (Rp)</label><input id="tx-amount" type="number" min="1000" step="500" required placeholder="100000" value="' + (d.amount || "") + '"></div>' +
      '</div><div class="actions"><button type="button" class="btn ghost" id="tx-cancel">Batal</button>' +
      '<button type="submit" class="btn">' + (isEdit ? "Simpan perubahan" : "Simpan transaksi") + "</button></div></form></div></div>";
    document.getElementById("modal-back").addEventListener("click", function (e) { if (e.target.id === "modal-back") closeModal(); });
    document.getElementById("tx-cancel").addEventListener("click", closeModal);
    document.getElementById("tx-type").addEventListener("change", function (e) {
      document.getElementById("tx-cat").disabled = e.target.value === "in";
    });
    if (type === "in") document.getElementById("tx-cat").disabled = true;
    document.getElementById("tx-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var typeVal = document.getElementById("tx-type").value;
      var amount = parseInt(document.getElementById("tx-amount").value, 10);
      var desc = document.getElementById("tx-desc").value.trim();
      var date = document.getElementById("tx-date").value;
      if (!desc || !date || !amount || amount <= 0) { toast("Lengkapi semua isian dengan benar."); return; }
      if (isEdit) {
        existing.date = date; existing.desc = desc;
        existing.cat = typeVal === "in" ? "income" : document.getElementById("tx-cat").value;
        existing.amount = amount;
        toast("Transaksi diubah.");
      } else {
        state.transactions.push({
          id: "u" + Date.now(), date: date, desc: desc,
          cat: typeVal === "in" ? "income" : document.getElementById("tx-cat").value, amount: amount,
        });
        toast("Transaksi “" + desc + "” ditambahkan.");
      }
      save(); closeModal(); render();
    });
  }
  function openFundsModal(goal) {
    modalRoot.innerHTML =
      '<div class="modal-back" id="modal-back"><div class="modal" role="dialog" aria-modal="true"><h2>Tambah dana — ' + esc(goal.name) + "</h2>" +
      '<p class="muted">Terkumpul <strong class="num">' + rp(goal.saved) + "</strong> dari target <strong class='num'>" + rp(goal.target) + "</strong>.</p>" +
      '<form id="fund-form"><label for="fund-amount">Jumlah (Rp)</label>' +
      '<input id="fund-amount" type="number" min="10000" step="10000" required placeholder="500000">' +
      '<div class="actions"><button type="button" class="btn ghost" id="fund-cancel">Batal</button>' +
      '<button type="submit" class="btn">Tambah dana</button></div></form></div></div>';
    document.getElementById("modal-back").addEventListener("click", function (e) { if (e.target.id === "modal-back") closeModal(); });
    document.getElementById("fund-cancel").addEventListener("click", closeModal);
    document.getElementById("fund-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var amount = parseInt(document.getElementById("fund-amount").value, 10);
      if (!amount || amount <= 0) { toast("Jumlah harus lebih dari Rp 0."); return; }
      goal.saved += amount;
      save(); closeModal(); render();
      toast(rp(amount) + " ditambahkan ke “" + goal.name + "”.");
    });
  }

  // ---------- router ----------
  var routes = {
    "": renderDashboard,
    "transaksi": renderTransactions,
    "anggaran": renderBudget,
    "laporan": renderReport,
    "tujuan": renderGoals,
    "kalkulator": renderCalculator,
  };
  function render() {
    var hash = (location.hash || "#/").replace(/^#\/?/, "");
    var fn = routes[hash] || routes[""];
    document.querySelectorAll(".mainnav a").forEach(function (a) {
      a.classList.toggle("active", (a.getAttribute("data-route") || "") === hash);
    });
    document.querySelectorAll(".month-switch button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-month") === state.month);
    });
    fn();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", render);
  document.querySelectorAll(".month-switch button").forEach(function (b) {
    b.addEventListener("click", function () {
      state.month = b.getAttribute("data-month");
      save(); render();
      toast("Menampilkan " + monthLabel() + ".");
    });
  });
  document.getElementById("btn-reset").addEventListener("click", function () {
    if (window.confirm("Kembalikan semua data ke contoh awal? Perubahan Anda akan hilang.")) {
      state = fresh();
      save(); render();
      toast("Data contoh dikembalikan.");
    }
  });
  view.addEventListener("click", function (e) {
    var el = e.target.closest("[data-edit],[data-del],[data-save-budget],[data-add-funds]");
    if (!el) return;
    if (el.hasAttribute("data-edit")) {
      var tx = null;
      state.transactions.forEach(function (x) { if (x.id === el.getAttribute("data-edit")) tx = x; });
      if (tx) openTxModal(tx);
    } else if (el.hasAttribute("data-del")) {
      var id = el.getAttribute("data-del"), tx2 = null;
      state.transactions.forEach(function (x) { if (x.id === id) tx2 = x; });
      if (tx2 && window.confirm("Hapus transaksi “" + tx2.desc + "” (" + rp(tx2.amount) + ")?")) {
        state.transactions = state.transactions.filter(function (x) { return x.id !== id; });
        save(); render(); toast("Transaksi dihapus.");
      }
    } else if (el.hasAttribute("data-save-budget")) {
      var cat = el.getAttribute("data-save-budget");
      var input = document.getElementById("bg-" + cat);
      var v = parseInt(input.value, 10);
      if (isNaN(v) || v < 0) { toast("Anggaran harus angka 0 atau lebih."); return; }
      state.budgets[cat] = v;
      save(); render();
      toast("Anggaran “" + (catById(cat) || {}).name + "” diubah menjadi " + rp(v) + ".");
    } else if (el.hasAttribute("data-add-funds")) {
      var gid = el.getAttribute("data-add-funds"), g = null;
      state.goals.forEach(function (x) { if (x.id === gid) g = x; });
      if (g) openFundsModal(g);
    }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });
  render();
})();
