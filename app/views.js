// DompetKeluarga v2 — tampilan: 6 halaman + mesin wawasan + perencana tabungan.
// Semua angka dihitung dari state; tidak ada angka tempelan di tampilan.
window.DK_FMT = (function () {
  "use strict";
  var nf = new Intl.NumberFormat("id-ID");
  function rp(n) { return "Rp " + nf.format(Math.round(n)); }
  function rpShort(n) {
    if (n >= 1000000) return "Rp " + (Math.round(n / 100000) / 10).toString().replace(".", ",") + " jt";
    if (n >= 1000) return "Rp " + Math.round(n / 1000) + " rb";
    return rp(n);
  }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  var BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  var BULAN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  function fmtDate(d) {
    var p = d.split("-");
    return parseInt(p[2], 10) + " " + BULAN[parseInt(p[1], 10) - 1] + " " + p[0];
  }
  function monthName(yearMonth, panjang) {
    var p = yearMonth.split("-");
    var name = panjang ? BULAN_PANJANG[parseInt(p[1], 10) - 1] : BULAN[parseInt(p[1], 10) - 1];
    return name + " " + p[0];
  }
  function addMonths(yearMonth, n) {
    var p = yearMonth.split("-");
    var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1 + n, 1);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }
  return { rp: rp, rpShort: rpShort, esc: esc, fmtDate: fmtDate, monthName: monthName, addMonths: addMonths };
})();

window.DK_VIEWS = (function () {
  "use strict";
  var F = window.DK_FMT;

  function statCard(label, value, sub, cls) {
    return '<div class="card stat ' + (cls || "") + '"><div class="label">' + label + '</div>' +
      '<div class="value num">' + value + '</div><div class="sub">' + sub + "</div></div>";
  }
  function deltaChip(diff, invert) {
    // invert=true: turun itu baik (pengeluaran). Naik baik untuk pemasukan/sisa.
    if (!diff) return '<span class="delta flat">sama seperti bulan lalu</span>';
    var good = invert ? diff < 0 : diff > 0;
    var arrow = diff > 0 ? "▲" : "▼";
    return '<span class="delta ' + (good ? "good" : "bad") + '">' + arrow + " " + F.rp(Math.abs(diff)) +
      " vs bulan lalu</span>";
  }
  function catChip(t) {
    var App = window.DK_APP;
    if (t.cat === "income") return '<span class="cat-chip"><i class="dot" style="background:#166534"></i>Pemasukan</span>';
    var c = App.catById(t.cat);
    return '<span class="cat-chip"><i class="dot" style="background:' + (c ? c.color : "#94a3b8") + '"></i>' + F.esc(c ? c.name : t.cat) + "</span>";
  }
  function txRow(t, withActions) {
    return "<tr><td>" + F.fmtDate(t.date) + "</td><td>" + F.esc(t.desc) + "</td><td>" + catChip(t) + "</td>" +
      '<td class="amt num ' + (t.cat === "income" ? "pos" : "neg") + '">' + (t.cat === "income" ? "+" : "−") + F.rp(t.amount) + "</td>" +
      (withActions ? '<td class="amt"><button type="button" class="btn ghost small" data-edit="' + t.id + '">Ubah</button> ' +
        '<button type="button" class="btn danger small" data-del="' + t.id + '">Hapus</button></td>' : "") + "</tr>";
  }
  function txTable(list, withActions) {
    if (!list.length) return '<p class="muted">Tidak ada transaksi yang cocok.</p>';
    return '<div style="overflow-x:auto"><table><thead><tr><th>Tanggal</th><th>Deskripsi</th><th>Kategori</th>' +
      '<th class="amt">Jumlah</th>' + (withActions ? "<th class='amt'>Aksi</th>" : "") + "</tr></thead><tbody>" +
      list.map(function (t) { return txRow(t, withActions); }).join("") + "</tbody></table></div>";
  }

  // ---------- wawasan: dihitung dari data bulan berjalan ----------
  function computeInsights() {
    var App = window.DK_APP;
    var t = App.totals(), prev = App.prevTotals(), bc = App.byCat();
    var out = [];
    var top = null;
    App.seed.categories.forEach(function (c) {
      var v = bc[c.id] || 0;
      if (!top || v > top.value) top = { name: c.name, value: v };
    });
    if (top && t.expense > 0) {
      out.push({ tone: "info", text: "<strong>" + F.esc(top.name) + "</strong> paling besar: " + F.rp(top.value) +
        " (" + Math.round((top.value / t.expense) * 100) + "% dari pengeluaran)." });
    }
    var tight = App.seed.categories.map(function (c) {
      var used = bc[c.id] || 0, b = App.budgetOf(c.id);
      return { name: c.name, used: used, budget: b, pct: b > 0 ? Math.round((used / b) * 100) : 0 };
    }).filter(function (r) { return r.pct >= 85; }).sort(function (a, b) { return b.pct - a.pct; });
    if (tight.length) {
      var first = tight[0];
      out.push({ tone: "warn", text: "<strong>" + tight.length + " kategori di atas 85%</strong>: " + F.esc(first.name) +
        " tinggal " + F.rp(Math.max(first.budget - first.used, 0)) + " (" + first.pct + "% terpakai)." });
    }
    var savePct = Math.round(t.rate * 100);
    out.push({ tone: savePct >= 20 ? "good" : "warn", text: "Tingkat tabungan <strong>" + savePct +
      "%</strong> dari pemasukan — " + (savePct >= 20 ? "di atas target 20%." : "di bawah target 20%.") });
    var dExp = t.expense - prev.expense;
    out.push({ tone: dExp <= 0 ? "good" : "warn", text: "Pengeluaran " +
      (dExp <= 0 ? "turun" : "naik") + " <strong>" + F.rp(Math.abs(dExp)) + "</strong> dibanding " +
      F.monthName(App.otherMonth(), true) + "." });
    var g1 = App.state.goals[0];
    if (g1) {
      var cover = (g1.saved / Math.max(t.expense, 1)).toFixed(1).replace(".", ",");
      out.push({ tone: "info", text: "Dana darurat " + F.rp(g1.saved) + " menutup <strong>" + cover +
        " bulan</strong> pengeluaran (target 6 bulan)." });
    }
    return out.slice(0, 4);
  }

  function insightsHTML() {
    var items = computeInsights().map(function (it) {
      return '<li class="insight ' + it.tone + '">' + it.text + "</li>";
    }).join("");
    return '<ul class="insights">' + items + "</ul>";
  }

  function goalsPreviewHTML() {
    var App = window.DK_APP;
    var top2 = App.state.goals.slice().sort(function (a, b) {
      return (b.saved / b.target) - (a.saved / a.target);
    }).slice(0, 2);
    return top2.map(function (g) {
      var pct = Math.min(Math.round((g.saved / g.target) * 100), 100);
      return '<div class="goal-mini"><div class="goal-mini-head"><strong>' + F.esc(g.name) + "</strong>" +
        '<span class="num">' + pct + "%</span></div>" +
        '<span class="bar"><i style="width:' + pct + '%"></i></span>' +
        '<div class="small muted"><span class="num">' + F.rp(g.saved) + "</span> dari <span class='num'>" + F.rp(g.target) + "</span></div></div>";
    }).join("") + '<p style="margin-top:10px"><a class="btn ghost small" href="#/tujuan">Lihat semua tujuan &rarr;</a></p>';
  }

  // ---------- dashboard ----------
  function renderDashboard() {
    var App = window.DK_APP;
    var t = App.totals(), prev = App.prevTotals(), bc = App.byCat();
    var budgetTotal = App.seed.categories.reduce(function (a, c) { return a + App.budgetOf(c.id); }, 0);
    var parts = App.seed.categories.map(function (c) {
      return { label: c.name, value: bc[c.id] || 0, color: c.color };
    }).filter(function (p) { return p.value > 0; }).sort(function (a, b) { return b.value - a.value; });
    var recent = App.monthTx().slice().sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 6);
    var savePct = Math.round(t.rate * 100);
    var budgetRows = App.seed.categories.map(function (c) {
      var used = bc[c.id] || 0, b = App.budgetOf(c.id), pct = b > 0 ? Math.round((used / b) * 100) : 0;
      var cls = pct > 100 ? "over" : pct >= 85 ? "warn" : "";
      return '<div class="budget-row"><i class="dot" style="background:' + c.color + '"></i>' +
        '<span class="bname">' + F.esc(c.name) + '</span>' +
        '<span class="bnums num">' + F.rp(used) + " / " + F.rp(b) + "</span>" +
        '<span class="bar ' + cls + '"><i style="width:' + Math.min(pct, 100) + '%"></i></span></div>';
    }).join("");
    App.view.innerHTML =
      "<h1>Halo, Keluarga Prasetyo</h1>" +
      '<p class="muted">Ringkasan anggaran <strong>' + F.monthName(App.state.month, true) + '</strong> — ' + F.esc(App.seed.household.members) + ".</p>" +
      '<div class="grid grid-3">' +
      statCard("Pemasukan", F.rp(t.income), deltaChip(t.income - prev.income, false), "good") +
      statCard("Pengeluaran", F.rp(t.expense), deltaChip(t.expense - prev.expense, true), "") +
      statCard("Sisa bulan ini", F.rp(t.left), "Tingkat tabungan " + savePct + "% " + deltaChip(t.left - prev.left, false), t.left >= 0 ? "good" : "bad") +
      "</div>" +
      '<div class="grid grid-dash" style="margin-top:16px">' +
      '<div class="card"><h2>Pengeluaran per kategori</h2><div class="donut-wrap">' +
      window.DK_CHARTS.donutSVG(parts, t.expense) + "</div>" +
      '<div class="legend">' + parts.slice(0, 5).map(function (p) {
        return '<span><i class="dot" style="background:' + p.color + '"></i>' + F.esc(p.label) + " " + F.rp(p.value) + "</span>";
      }).join("") + "</div></div>" +
      '<div class="card"><h2>Wawasan bulan ini</h2>' + insightsHTML() + "</div>" +
      "</div>" +
      '<div class="grid grid-dash" style="margin-top:16px">' +
      '<div class="card"><h2>Anggaran per kategori</h2>' + budgetRows +
      '<p style="margin-top:12px"><a class="btn ghost small" href="#/anggaran">Atur anggaran &rarr;</a></p></div>' +
      '<div><div class="card"><h2>Tujuan tabungan</h2>' + goalsPreviewHTML() + "</div>" +
      '<div class="card" style="margin-top:16px"><h2>Tagihan jatuh tempo</h2>' +
      App.seed.bills.map(function (b) {
        return '<div class="bill-row"><span>' + F.esc(b.name) + ' <span class="muted small">&middot; ' + F.esc(b.date) + "</span></span>" +
          '<strong class="num">' + F.rp(b.amount) + "</strong></div>";
      }).join("") +
      '<p class="small muted" style="margin-top:12px">Total tagihan Desember: <strong class="num">' +
      F.rp(App.seed.bills.reduce(function (a, b) { return a + b.amount; }, 0)) + "</strong></p></div></div>" +
      "</div>" +
      '<div class="card" style="margin-top:16px"><h2>Transaksi terbaru</h2>' + txTable(recent, false) +
      '<p style="margin-top:12px"><a class="btn ghost small" href="#/transaksi">Lihat semua transaksi &rarr;</a></p></div>';
  }

  // ---------- transaksi ----------
  var txFilter = { q: "", cat: "all", type: "all", sort: "new" };
  function renderTransactions() {
    var App = window.DK_APP;
    var list = App.monthTx().filter(function (t) {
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
    var t = App.totals();
    App.view.innerHTML =
      "<h1>Transaksi " + F.monthName(App.state.month, true) + "</h1>" +
      '<p class="muted">' + list.length + " transaksi &middot; pemasukan " + F.rp(t.income) + " &middot; pengeluaran " + F.rp(t.expense) + ".</p>" +
      '<div class="card"><div class="toolbar">' +
      '<div class="field grow"><label for="f-q">Cari deskripsi</label><input id="f-q" type="search" placeholder="cth: Super Indo" value="' + F.esc(txFilter.q) + '"></div>' +
      '<div class="field"><label for="f-cat">Kategori</label><select id="f-cat"><option value="all">Semua kategori</option>' +
      '<option value="income"' + (txFilter.cat === "income" ? " selected" : "") + '>Pemasukan</option>' +
      App.seed.categories.map(function (c) {
        return '<option value="' + c.id + '"' + (txFilter.cat === c.id ? " selected" : "") + ">" + F.esc(c.name) + "</option>";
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
    document.getElementById("f-q").addEventListener("input", function (e) { txFilter.q = e.target.value.toLowerCase(); App.rerenderKeepFocus("f-q"); });
    document.getElementById("f-cat").addEventListener("change", function (e) { txFilter.cat = e.target.value; App.render(); });
    document.getElementById("f-type").addEventListener("change", function (e) { txFilter.type = e.target.value; App.render(); });
    document.getElementById("f-sort").addEventListener("change", function (e) { txFilter.sort = e.target.value; App.render(); });
    document.getElementById("btn-add-tx").addEventListener("click", function () { App.openTxModal(null); });
  }

  // ---------- anggaran (baris kompak: 9 kategori muat satu layar) ----------
  function renderBudget() {
    var App = window.DK_APP;
    var bc = App.byCat(), t = App.totals();
    var budgetTotal = App.seed.categories.reduce(function (a, c) { return a + App.budgetOf(c.id); }, 0);
    var rows = App.seed.categories.map(function (c) {
      var used = bc[c.id] || 0, b = App.budgetOf(c.id), pct = b > 0 ? Math.round((used / b) * 100) : 0;
      var left = b - used;
      var pill = pct > 100 ? '<span class="pill bad">Lewat ' + F.rp(-left) + "</span>"
        : pct >= 85 ? '<span class="pill warn">' + pct + "% terpakai</span>"
        : '<span class="pill ok">Sisa ' + F.rp(left) + "</span>";
      var cls = pct > 100 ? "over" : pct >= 85 ? "warn" : "";
      return '<div class="budget-compact"><span class="bc-name"><i class="dot" style="background:' + c.color + '"></i>' +
        F.esc(c.name) + '</span><span class="bar ' + cls + '"><i style="width:' + Math.min(pct, 100) + '%"></i></span>' +
        '<span class="bc-nums num">' + F.rp(used) + " / " + F.rp(b) + "</span>" + pill +
        '<span class="bc-edit"><input id="bg-' + c.id + '" type="number" min="0" step="50000" value="' + b + '" aria-label="Anggaran ' + F.esc(c.name) + '"> ' +
        '<button type="button" class="btn ghost small" data-save-budget="' + c.id + '">Simpan</button></span></div>';
    }).join("");
    var needs = ["belanja", "makan", "transport", "rumah", "sekolah", "kesehatan", "cicilan"]
      .reduce(function (a, id) { return a + (bc[id] || 0); }, 0);
    var wants = (bc.hiburan || 0) + (bc.lain || 0);
    App.view.innerHTML =
      "<h1>Anggaran " + F.monthName(App.state.month, true) + "</h1>" +
      '<p class="muted">Total anggaran ' + F.rp(budgetTotal) + " &middot; terpakai " + F.rp(t.expense) + " (" +
      Math.round((t.expense / budgetTotal) * 100) + "%) &middot; pemasukan " + F.rp(t.income) + ".</p>" +
      '<div class="callout green" style="margin-bottom:16px"><strong>Aturan 50/30/20 bulan ini:</strong> kebutuhan ' +
      F.rp(needs) + " (" + Math.round((needs / t.income) * 100) + "%), keinginan " + F.rp(wants) + " (" +
      Math.round((wants / t.income) * 100) + "%), tabungan " + F.rp(t.left) + " (" + Math.round(t.rate * 100) +
      "%). Idealnya kebutuhan 50%, keinginan 30%, tabungan 20% — keluarga ini menabung di atas target.</div>" +
      '<div class="card">' + rows + "</div>" +
      '<p style="margin-top:12px"><a class="btn ghost" href="#/kalkulator">Buka kalkulator 50/30/20 &rarr;</a></p>';
  }

  // ---------- laporan ----------
  function renderReport() {
    var App = window.DK_APP;
    var t = App.totals(), bc = App.byCat();
    var other = App.otherMonth();
    function sumFor(m) {
      var inc = 0, exp = 0;
      App.state.transactions.forEach(function (x) {
        if (x.date.indexOf(m) !== 0) return;
        if (x.cat === "income") inc += x.amount; else exp += x.amount;
      });
      return { income: inc, expense: exp, left: inc - exp };
    }
    var a = sumFor(App.state.month), b = sumFor(other);
    function cmpRow(label, va, vb, lowerBetter) {
      var d = va - vb, pct = vb ? Math.round((d / vb) * 100) : 0;
      var good = lowerBetter ? d <= 0 : d >= 0;
      return "<tr><td>" + label + '</td><td class="amt num">' + F.rp(va) + '</td><td class="amt num">' + F.rp(vb) +
        '</td><td class="amt num ' + (good ? "pos" : "neg") + '">' + (d > 0 ? "+" : "") + F.rp(d) + " (" + (pct > 0 ? "+" : "") + pct + "%)</td></tr>";
    }
    var daily = {};
    App.monthTx().forEach(function (x) {
      if (x.cat === "income") return;
      var d = parseInt(x.date.split("-")[2], 10);
      daily[d] = (daily[d] || 0) + x.amount;
    });
    var maxDay = App.state.month === "2026-11" ? 30 : 31;
    var top = App.monthTx().filter(function (x) { return x.cat !== "income"; })
      .sort(function (x, y) { return y.amount - x.amount; }).slice(0, 5);
    var catRows = App.seed.categories.map(function (c) {
      return { c: c, v: bc[c.id] || 0 };
    }).filter(function (r) { return r.v > 0; }).sort(function (x, y) { return y.v - x.v; });
    var weeks = [[1, 7], [8, 14], [15, 21], [22, maxDay]].map(function (w, i) {
      var s = 0;
      App.monthTx().forEach(function (x) {
        if (x.cat === "income") return;
        var d = parseInt(x.date.split("-")[2], 10);
        if (d >= w[0] && d <= w[1]) s += x.amount;
      });
      return { label: "Minggu " + (i + 1) + " (" + w[0] + "–" + w[1] + ")", value: s };
    });
    App.view.innerHTML =
      "<h1>Laporan " + F.monthName(App.state.month, true) + "</h1>" +
      '<p class="muted">Perbandingan dengan ' + F.monthName(other, true) + ", rincian per kategori, dan pengeluaran terbesar.</p>" +
      '<div class="grid grid-2">' +
      '<div class="card"><h2>Bulan ini vs bulan lalu</h2><table><thead><tr><th></th><th class="amt">' + F.monthName(App.state.month) +
      '</th><th class="amt">' + F.monthName(other) + '</th><th class="amt">Selisih</th></tr></thead><tbody>' +
      cmpRow("Pemasukan", a.income, b.income, false) + cmpRow("Pengeluaran", a.expense, b.expense, true) + cmpRow("Sisa", a.left, b.left, false) +
      "</tbody></table></div>" +
      '<div class="card"><h2>Pengeluaran harian (kumulatif)</h2>' +
      window.DK_CHARTS.lineSVG(daily, maxDay, t.expense, App.state.month === "2026-11" ? "Nov" : "Okt") + "</div>" +
      "</div>" +
      '<div class="grid grid-2" style="margin-top:16px">' +
      '<div class="card"><h2>Pengeluaran per kategori</h2>' +
      window.DK_CHARTS.hbarsSVG(catRows.map(function (r) { return { label: r.c.name, value: r.v, color: r.c.color }; }), t.expense) +
      '<h2 style="margin-top:18px">Per minggu</h2><table><tbody>' +
      weeks.map(function (w) {
        return "<tr><td>" + w.label + '</td><td class="amt num">' + F.rp(w.value) + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<div class="card"><h2>5 pengeluaran terbesar</h2><table><thead><tr><th>Tanggal</th><th>Deskripsi</th><th class="amt">Jumlah</th></tr></thead><tbody>' +
      top.map(function (x) {
        return "<tr><td>" + F.fmtDate(x.date) + "</td><td>" + F.esc(x.desc) + '</td><td class="amt num">' + F.rp(x.amount) + "</td></tr>";
      }).join("") + "</tbody></table>" +
      '<p style="margin-top:14px"><button type="button" class="btn" id="btn-csv">Unduh laporan (CSV)</button></p></div>' +
      "</div>";
    document.getElementById("btn-csv").addEventListener("click", App.exportCSV);
  }

  // ---------- tujuan ----------
  function monthlySurplus() {
    var App = window.DK_APP;
    var total = 0, n = 0;
    App.seed.months.forEach(function (m) {
      var inc = 0, exp = 0;
      App.state.transactions.forEach(function (x) {
        if (x.date.indexOf(m) !== 0) return;
        if (x.cat === "income") inc += x.amount; else exp += x.amount;
      });
      total += inc - exp; n++;
    });
    return n ? Math.round(total / n) : 0;
  }
  function goalProjection(g) {
    var App = window.DK_APP;
    var left = g.target - g.saved;
    if (left <= 0) return { months: 0, when: "sudah tercapai" };
    var surplus = monthlySurplus();
    if (surplus <= 0) return { months: null, when: "belum bisa diproyeksi" };
    var months = Math.ceil(left / surplus);
    return { months: months, when: "sekitar " + F.monthName(F.addMonths(App.state.month, months), true) };
  }
  function renderGoals() {
    var App = window.DK_APP;
    var totalSaved = App.state.goals.reduce(function (a, g) { return a + g.saved; }, 0);
    var totalTarget = App.state.goals.reduce(function (a, g) { return a + g.target; }, 0);
    var surplus = monthlySurplus();
    App.view.innerHTML =
      "<h1>Tujuan &amp; Tabungan</h1>" +
      '<p class="muted">Total terkumpul <strong class="num">' + F.rp(totalSaved) + "</strong> dari target <strong class='num'>" +
      F.rp(totalTarget) + "</strong> (" + Math.round((totalSaved / totalTarget) * 100) +
      "%). Sisa bulanan rata-rata <strong class='num'>" + F.rp(surplus) + "</strong> — proyeksi di bawah memakai angka itu.</p>" +
      '<div class="card">' + App.state.goals.map(function (g) {
        var pct = Math.min(Math.round((g.saved / g.target) * 100), 100);
        var done = g.saved >= g.target;
        var proj = goalProjection(g);
        return '<div class="goal"><div class="goal-head"><strong>' + F.esc(g.name) + "</strong>" +
          (done ? '<span class="pill ok">Tercapai</span>' : '<span class="pill warn">' + pct + "%</span>") + "</div>" +
          '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
          '<div class="small muted"><span class="num">' + F.rp(g.saved) + "</span> dari <span class='num'>" + F.rp(g.target) +
          "</span> &middot; " + F.esc(g.note) + "</div>" +
          '<div class="small" style="margin-top:4px">' + (done ? "Target sudah tercapai — selamat!" :
            "Perkiraan tercapai: <strong>±" + proj.months + " bulan lagi</strong> (" + proj.when + ").") + "</div>" +
          '<div style="margin-top:8px"><button type="button" class="btn ghost small" data-add-funds="' + g.id + '">+ Tambah dana</button></div></div>';
      }).join("") + "</div>" +
      '<div class="card" style="margin-top:16px"><h2>Tujuan baru</h2>' +
      '<div class="form-grid"><div><label for="ng-name">Nama tujuan</label><input id="ng-name" type="text" placeholder="cth: Umroh keluarga"></div>' +
      '<div><label for="ng-target">Target (Rp)</label><input id="ng-target" type="number" min="100000" step="50000" placeholder="10000000"></div></div>' +
      '<p style="margin-top:12px"><button type="button" class="btn" id="btn-add-goal">Simpan tujuan baru</button></p></div>';
    document.getElementById("btn-add-goal").addEventListener("click", function () {
      var name = document.getElementById("ng-name").value.trim();
      var target = parseInt(document.getElementById("ng-target").value, 10);
      if (!name) { App.toast("Isi dulu nama tujuannya."); return; }
      if (!target || target <= 0) { App.toast("Target harus lebih dari Rp 0."); return; }
      App.state.goals.push({ id: "g" + Date.now(), name: name, target: target, saved: 0, note: "Tujuan baru" });
      App.save(); App.render(); App.toast("Tujuan “" + name + "” ditambahkan.");
    });
  }

  // ---------- kalkulator ----------
  function renderCalculator() {
    var App = window.DK_APP;
    var t = App.totals(), bc = App.byCat();
    var needs = ["belanja", "makan", "transport", "rumah", "sekolah", "kesehatan", "cicilan"]
      .reduce(function (a, id) { return a + (bc[id] || 0); }, 0);
    var wants = (bc.hiburan || 0) + (bc.lain || 0);
    var actualNeeds = t.income ? Math.round((needs / t.income) * 100) : 0;
    var actualWants = t.income ? Math.round((wants / t.income) * 100) : 0;
    var actualSave = Math.round(t.rate * 100);
    var emergency = App.state.goals[0];
    var sixMonths = t.expense * 6;
    var coverMonths = (emergency.saved / Math.max(t.expense, 1)).toFixed(1).replace(".", ",");
    App.view.innerHTML =
      "<h1>Kalkulator 50/30/20</h1>" +
      '<p class="muted">Aturan klasik: 50% kebutuhan, 30% keinginan, 20% tabungan. Geser pembagiannya, bandingkan dengan kondisi nyata, lalu rencanakan satu tujuan.</p>' +
      '<div class="card"><div class="form-grid"><div class="full"><label for="calc-income">Pemasukan bulanan (Rp)</label>' +
      '<input id="calc-income" type="number" min="0" step="100000" value="' + t.income + '"></div></div>' +
      '<div class="slider-row"><label for="calc-needs">Kebutuhan</label><input id="calc-needs" type="range" min="0" max="100" value="50"><output id="out-needs">50%</output></div>' +
      '<div class="slider-row"><label for="calc-wants">Keinginan</label><input id="calc-wants" type="range" min="0" max="100" value="30"><output id="out-wants">30%</output></div>' +
      '<div class="slider-row"><label>Tabungan</label><span></span><output id="out-save">20%</output></div>' +
      '<div id="calc-result" style="margin-top:14px"></div></div>' +
      '<div class="grid grid-2" style="margin-top:16px">' +
      '<div class="card"><h2>Perencana tabungan</h2>' +
      '<div class="form-grid"><div><label for="plan-goal">Tujuan</label><select id="plan-goal">' +
      App.state.goals.map(function (g) {
        return '<option value="' + g.id + '">' + F.esc(g.name) + " — kurang " + F.rp(Math.max(g.target - g.saved, 0)) + "</option>";
      }).join("") + '</select></div>' +
      '<div><label for="plan-monthly">Setoran per bulan (Rp)</label><input id="plan-monthly" type="number" min="50000" step="50000" value="1000000"></div></div>' +
      '<div id="plan-result" style="margin-top:12px"></div>' +
      '<p class="small muted">Sisa bulanan keluarga saat ini: <strong class="num">' + F.rp(t.left) + '</strong> — setoran di atas angka itu tidak realistis.</p></div>' +
      '<div class="card"><h2>Kondisi nyata ' + F.monthName(App.state.month) + '</h2>' +
      '<table><thead><tr><th>Kelompok</th><th class="amt">Nyata</th><th class="amt">Ideal</th><th class="amt">Penilaian</th></tr></thead><tbody>' +
      "<tr><td>Kebutuhan</td><td class='amt num'>" + actualNeeds + "%</td><td class='amt num'>50%</td><td class='amt'>" + (actualNeeds <= 50 ? '<span class="pill ok">Sesuai</span>' : '<span class="pill warn">Di atas ideal</span>') + "</td></tr>" +
      "<tr><td>Keinginan</td><td class='amt num'>" + actualWants + "%</td><td class='amt num'>30%</td><td class='amt'>" + (actualWants <= 30 ? '<span class="pill ok">Sesuai</span>' : '<span class="pill warn">Di atas ideal</span>') + "</td></tr>" +
      "<tr><td>Tabungan</td><td class='amt num'>" + actualSave + "%</td><td class='amt num'>20%</td><td class='amt'>" + (actualSave >= 20 ? '<span class="pill ok">Di atas target</span>' : '<span class="pill bad">Di bawah target</span>') + "</td></tr>" +
      "</tbody></table>" +
      '<p class="small muted" style="margin-top:10px">Dana darurat ' + F.rp(emergency.saved) + " menutup <strong>" + coverMonths +
      " bulan</strong> pengeluaran; 6 bulan penuh butuh " + F.rp(sixMonths) + ".</p></div>" +
      "</div>";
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
        statCard("Kebutuhan (" + n + "%)", F.rp((inc * n) / 100), "Belanja, makan, transport, rumah, sekolah, kesehatan, cicilan", "") +
        statCard("Keinginan (" + w + "%)", F.rp((inc * w) / 100), "Hiburan, jajan, dan lainnya", "") +
        statCard("Tabungan (" + s + "%)", F.rp((inc * s) / 100), "Dana darurat, DP rumah, pendidikan", "good") +
        "</div>";
    }
    function updatePlan() {
      var gid = document.getElementById("plan-goal").value;
      var monthly = parseInt(document.getElementById("plan-monthly").value, 10) || 0;
      var g = null;
      App.state.goals.forEach(function (x) { if (x.id === gid) g = x; });
      if (!g) return;
      var left = g.target - g.saved;
      var el = document.getElementById("plan-result");
      if (left <= 0) { el.innerHTML = '<p><span class="pill ok">Tercapai</span> — “' + F.esc(g.name) + '” sudah lunas.</p>'; return; }
      if (!monthly || monthly <= 0) { el.innerHTML = '<p class="muted">Isi setoran per bulan dulu.</p>'; return; }
      var months = Math.ceil(left / monthly);
      var warn = monthly > t.left ? ' <span class="pill warn">Melebihi sisa bulanan ' + F.rp(t.left) + "</span>" : "";
      el.innerHTML = "<p><strong>±" + months + " bulan</strong> lagi — sekitar <strong>" +
        F.monthName(F.addMonths(App.state.month, months), true) + "</strong>." + warn + "</p>" +
        '<p class="small muted">Kurang ' + F.rp(left) + " dengan setoran " + F.rp(monthly) + " per bulan.</p>";
    }
    ["calc-income", "calc-needs", "calc-wants"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", updateCalc);
    });
    document.getElementById("plan-goal").addEventListener("change", updatePlan);
    document.getElementById("plan-monthly").addEventListener("input", updatePlan);
    updateCalc();
    updatePlan();
  }

  return {
    statCard: statCard, deltaChip: deltaChip, catChip: catChip, txTable: txTable,
    computeInsights: computeInsights, monthlySurplus: monthlySurplus, goalProjection: goalProjection,
    renderDashboard: renderDashboard, renderTransactions: renderTransactions,
    renderBudget: renderBudget, renderReport: renderReport,
    renderGoals: renderGoals, renderCalculator: renderCalculator,
  };
})();
