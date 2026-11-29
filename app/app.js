// DompetKeluarga v2 — state, router, dan modal. Tampilan di views.js, grafik di charts.js.
// Data tersimpan di localStorage; semua angka dihitung dari transaksi.
window.DK_APP = (function () {
  "use strict";
  var KEY = "dk-state-v2";
  var seed = window.DK_SEED;
  var F = window.DK_FMT;
  var V = window.DK_VIEWS;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function fresh() {
    return { month: "2026-11", transactions: clone(seed.transactions), goals: clone(seed.goals), budgets: {} };
  }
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
  var state = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* abaikan */ }
  }

  // ---------- hitungan ----------
  function catById(id) {
    for (var i = 0; i < seed.categories.length; i++) if (seed.categories[i].id === id) return seed.categories[i];
    return null;
  }
  function budgetOf(id) {
    var c = catById(id);
    if (!c) return 0;
    return state.budgets[id] != null ? state.budgets[id] : c.budget;
  }
  function monthTx(month) {
    var m = month || state.month;
    return state.transactions.filter(function (t) { return t.date.indexOf(m) === 0; });
  }
  function totalsFor(month) {
    var inc = 0, exp = 0;
    monthTx(month).forEach(function (t) { if (t.cat === "income") inc += t.amount; else exp += t.amount; });
    return { income: inc, expense: exp, left: inc - exp, rate: inc > 0 ? (inc - exp) / inc : 0 };
  }
  function totals() { return totalsFor(state.month); }
  function otherMonth() { return state.month === "2026-11" ? "2026-10" : "2026-11"; }
  function prevTotals() { return totalsFor(otherMonth()); }
  function byCat() {
    var out = {};
    monthTx().forEach(function (t) {
      if (t.cat === "income") return;
      out[t.cat] = (out[t.cat] || 0) + t.amount;
    });
    return out;
  }
  function monthLabel() { return seed.monthLabels[state.month] || state.month; }

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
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

  // ---------- modal ----------
  var view = document.getElementById("view");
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
      '<div><label for="tx-date">Tanggal</label><input id="tx-date" type="date" required value="' + F.esc(d.date) + '"></div>' +
      '<div><label for="tx-type">Jenis</label><select id="tx-type"><option value="out"' + (type === "out" ? " selected" : "") + '>Pengeluaran</option><option value="in"' + (type === "in" ? " selected" : "") + '>Pemasukan</option></select></div>' +
      '<div class="full"><label for="tx-desc">Deskripsi</label><input id="tx-desc" type="text" required maxlength="80" placeholder="cth: Belanja mingguan Super Indo" value="' + F.esc(d.desc) + '"></div>' +
      '<div><label for="tx-cat">Kategori</label><select id="tx-cat">' +
      seed.categories.map(function (c) {
        return '<option value="' + c.id + '"' + (d.cat === c.id ? " selected" : "") + ">" + F.esc(c.name) + "</option>";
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
      '<div class="modal-back" id="modal-back"><div class="modal" role="dialog" aria-modal="true"><h2>Tambah dana — ' + F.esc(goal.name) + "</h2>" +
      '<p class="muted">Terkumpul <strong class="num">' + F.rp(goal.saved) + "</strong> dari target <strong class='num'>" + F.rp(goal.target) + "</strong>.</p>" +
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
      toast(F.rp(amount) + " ditambahkan ke “" + goal.name + "”.");
    });
  }

  // ---------- router ----------
  var routes = {
    "": V.renderDashboard,
    "transaksi": V.renderTransactions,
    "anggaran": V.renderBudget,
    "laporan": V.renderReport,
    "tujuan": V.renderGoals,
    "kalkulator": V.renderCalculator,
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
  function rerenderKeepFocus(id) {
    var pos = null, el = document.getElementById(id);
    if (el) pos = el.selectionStart;
    render();
    var el2 = document.getElementById(id);
    if (el2) { el2.focus(); if (pos != null) { try { el2.setSelectionRange(pos, pos); } catch (e) {} } }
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
      var f = fresh();
      state.month = f.month; state.transactions = f.transactions; state.goals = f.goals; state.budgets = f.budgets;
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
      if (tx2 && window.confirm("Hapus transaksi “" + tx2.desc + "” (" + F.rp(tx2.amount) + ")?")) {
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
      toast("Anggaran “" + (catById(cat) || {}).name + "” diubah menjadi " + F.rp(v) + ".");
    } else if (el.hasAttribute("data-add-funds")) {
      var gid = el.getAttribute("data-add-funds"), g = null;
      state.goals.forEach(function (x) { if (x.id === gid) g = x; });
      if (g) openFundsModal(g);
    }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });

  // API dibagikan ke views.js SEBELUM render pertama, supaya render
  // yang membaca window.DK_APP tidak menemui undefined.
  var api = {
    get state() { return state; }, seed: seed, view: view,
    catById: catById, budgetOf: budgetOf, monthTx: monthTx,
    totals: totals, totalsFor: totalsFor, prevTotals: prevTotals, otherMonth: otherMonth,
    byCat: byCat, monthLabel: monthLabel, save: save, render: render,
    rerenderKeepFocus: rerenderKeepFocus, openTxModal: openTxModal,
    openFundsModal: openFundsModal, exportCSV: exportCSV, toast: toast,
  };
  window.DK_APP = api;
  render();
  return api;
})();
