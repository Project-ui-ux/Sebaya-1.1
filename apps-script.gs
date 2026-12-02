/**
 * Google Apps Script untuk SEBAYA — Tabel Otomatis Rapi, Berwarna & Terima Data.
 *
 * Cara pakai:
 * 1. Tempel seluruh kode ini ke Extensions -> Apps Script di Google Sheet, lalu Simpan.
 * 2. Klik tombol "Run" (Jalankan) pada fungsi setupTabelOtomatis di bagian atas
 *    -> semua tab & tabel rapi berwarna akan langsung dibuat otomatis.
 * 3. Klik Deploy -> Manage deployments -> Edit (ikon pensil) -> Version: New version -> Deploy.
 */

var SHEET_DEFS = {
  Semua_Log: {
    headers: ["Waktu", "Jenis", "User ID", "Peran", "Nama / Puskesmas", "Kontak / Email", "Detail (JSON)"],
    headerBg: "#6d4aa5",
    zebraBg: "#f3eef9",
    centerCols: [1, 2, 4],
    currencyCols: []
  },
  Login: {
    headers: ["Waktu", "User ID", "Peran", "Nama / Puskesmas", "Email"],
    headerBg: "#5c6bc0",
    zebraBg: "#eef0fa",
    centerCols: [1, 3],
    currencyCols: []
  },
  Riwayat: {
    headers: ["Waktu", "User ID", "Nama", "Email", "Kode/Inisial", "Usia", "Mulai Merokok", "Mengenal Dari", "Jenis Rokok", "Rerata/Hari", "Hari Ini"],
    headerBg: "#d85c8a",
    zebraBg: "#fdf0f5",
    centerCols: [1, 5, 6, 7, 10, 11],
    currencyCols: []
  },
  Keinginan: {
    headers: ["Waktu", "User ID", "Nama", "Email", "Skor Keinginan (0-10)"],
    headerBg: "#8e54b5",
    zebraBg: "#f6eefb",
    centerCols: [1, 5],
    currencyCols: []
  },
  Motivasi: {
    headers: ["Waktu", "User ID", "Nama", "Email", "Skor (1-7)", "Kategori", "Pilihan Dicentang"],
    headerBg: "#e08b2c",
    zebraBg: "#fef6ec",
    centerCols: [1, 5, 6],
    currencyCols: []
  },
  Hemat: {
    headers: ["Waktu", "User ID", "Nama", "Email", "Harga Bungkus", "Batang/Bungkus", "Rokok Sebelumnya", "Rokok Sekarang", "Hemat/Hari", "Tujuan Tabungan", "Target (Rp)", "Mulai Pantau"],
    headerBg: "#2e9b88",
    zebraBg: "#edf8f6",
    centerCols: [1, 6, 7, 8, 12],
    currencyCols: [5, 9, 11]
  },
  Terapi: {
    headers: ["Waktu", "User ID", "Nama", "Email", "Status Sesi"],
    headerBg: "#6a75ca",
    zebraBg: "#eff1fb",
    centerCols: [1, 5],
    currencyCols: []
  }
};

/**
 * Jalankan fungsi ini (klik Run) untuk langsung membuat & merapikan semua tabel di Google Sheet.
 */
function setupTabelOtomatis() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEET_DEFS).forEach(function (name) {
    var sheet = ensureTable(ss, name);
    styleTable(sheet, SHEET_DEFS[name]);
  });

  // Hapus Sheet1 bawaan jika masih kosong
  var defaultSheet = ss.getSheetByName("Sheet1");
  if (defaultSheet && defaultSheet.getLastRow() === 0 && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }

  SpreadsheetApp.flush();
}

/**
 * Jalankan fungsi ini untuk mengosongkan semua isi data (header & kerapian tabel tetap dipertahankan).
 */
function resetSemuaData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEET_DEFS).forEach(function (name) {
    var sheet = ensureTable(ss, name);
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      sheet.deleteRows(2, lastRow - 1);
    }
    styleTable(sheet, SHEET_DEFS[name]);
  });
  SpreadsheetApp.flush();
}

/**
 * Menambahkan menu "SEBAYA" di toolbar Google Sheet saat file dibuka.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("SEBAYA")
    .addItem("Buat / Rapikan Tabel Otomatis", "setupTabelOtomatis")
    .addItem("Reset / Kosongkan Semua Data", "resetSemuaData")
    .addToUi();
}

/**
 * Endpoint GET untuk cek status Web App atau mengambil data masyarakat untuk petugas.
 */
function doGet(e) {
  var action = e && e.parameter && e.parameter.action ? e.parameter.action : "";
  if (action === "getData") {
    return getMasyarakatData();
  }
  return ContentService.createTextOutput(
    JSON.stringify({ ok: true, message: "SEBAYA Google Sheet Web App aktif." })
  ).setMimeType(ContentService.MimeType.JSON);
}

function readSheetRows(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
}

function toTimestamp(val) {
  if (!val) return 0;
  if (val instanceof Date) return val.getTime();
  var s = String(val).trim();
  var m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
  if (m) {
    return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6])).getTime();
  }
  var ms = new Date(s).getTime();
  return isNaN(ms) ? 0 : ms;
}

function parseWaktuDate(isoStr) {
  var d = isoStr ? new Date(isoStr) : new Date();
  return isNaN(d.getTime()) ? new Date() : d;
}

function getMasyarakatData() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var map = {};

    function ensureUser(userId, name, contact) {
      var id = String(userId || "").trim();
      if (!id) return null;
      if (!map[id]) {
        map[id] = {
          userId: id,
          u: String(name || ""),
          contact: String(contact || ""),
          role: "masyarakat",
          profile: null,
          logs: [],
          money: null
        };
      }
      if (name) map[id].u = String(name);
      if (contact) map[id].contact = String(contact);
      return map[id];
    }

    readSheetRows(ss, "Login").forEach(function (r) {
      if (String(r[2] || "").trim() === "masyarakat") {
        ensureUser(r[1], r[3], r[4]);
      }
    });

    readSheetRows(ss, "Riwayat").forEach(function (r) {
      var u = ensureUser(r[1], r[2], r[3]);
      if (!u) return;
      u.profile = {
        alias: String(r[4] || ""),
        age: r[5] === "" ? "" : Number(r[5]),
        since: r[6] === "" ? "" : Number(r[6]),
        intro: String(r[7] || ""),
        type: String(r[8] || ""),
        avg: r[9] === "" ? "" : Number(r[9]),
        today: r[10] === "" ? "" : Number(r[10])
      };
      u.logs.push({ k: "b", t: toTimestamp(r[0]), v: Number(r[10]) || 0 });
    });

    readSheetRows(ss, "Keinginan").forEach(function (r) {
      var u = ensureUser(r[1], r[2], r[3]);
      if (!u) return;
      u.logs.push({ k: "c", t: toTimestamp(r[0]), v: Number(r[4]) || 0 });
    });

    readSheetRows(ss, "Motivasi").forEach(function (r) {
      var u = ensureUser(r[1], r[2], r[3]);
      if (!u) return;
      var sel = String(r[6] || "")
        .split(",")
        .map(function (x) { return Number(x.trim()); })
        .filter(function (n) { return !isNaN(n) && n > 0; });
      u.logs.push({ k: "m", t: toTimestamp(r[0]), v: Number(r[4]) || 0, sel: sel });
    });

    readSheetRows(ss, "Terapi").forEach(function (r) {
      var u = ensureUser(r[1], r[2], r[3]);
      if (!u) return;
      u.logs.push({ k: "t", t: toTimestamp(r[0]) });
    });

    readSheetRows(ss, "Hemat").forEach(function (r) {
      var u = ensureUser(r[1], r[2], r[3]);
      if (!u) return;
      u.money = {
        price: Number(r[4]) || 0,
        sticks: Number(r[5]) || 0,
        usual: Number(r[6]) || 0,
        now: Number(r[7]) || 0,
        dailySaving: Number(r[8]) || 0,
        goal: String(r[9] || ""),
        goalAmt: r[10] === "" ? "" : Number(r[10]),
        start: String(r[11] || "")
      };
    });

    var users = Object.keys(map).map(function (k) { return map[k]; });
    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, updatedAt: new Date().toISOString(), users: users })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Endpoint POST untuk menerima data dari aplikasi web SEBAYA.
 */
function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    var data = JSON.parse(raw);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var waktu = parseWaktuDate(data.timestamp);
    var d = data.detail || {};

    appendToTable(ss, "Semua_Log", [
      waktu,
      data.type || "",
      data.userId || "",
      data.role || "",
      data.userName || "",
      data.contact || "",
      JSON.stringify(d)
    ]);

    if (data.type === "login") {
      appendToTable(ss, "Login", [
        waktu,
        data.userId || "",
        data.role || "",
        data.userName || "",
        data.contact || ""
      ]);
    } else if (data.type === "riwayat") {
      appendToTable(ss, "Riwayat", [
        waktu,
        data.userId || "",
        data.userName || "",
        data.contact || "",
        d.alias || "",
        d.age ?? "",
        d.since ?? "",
        d.intro || "",
        d.type || "",
        d.avg ?? "",
        d.today ?? ""
      ]);
    } else if (data.type === "keinginan") {
      appendToTable(ss, "Keinginan", [
        waktu,
        data.userId || "",
        data.userName || "",
        data.contact || "",
        d.score ?? ""
      ]);
    } else if (data.type === "motivasi") {
      appendToTable(ss, "Motivasi", [
        waktu,
        data.userId || "",
        data.userName || "",
        data.contact || "",
        d.score ?? "",
        d.level || "",
        Array.isArray(d.selected) ? d.selected.join(", ") : ""
      ]);
    } else if (data.type === "hemat") {
      appendToTable(ss, "Hemat", [
        waktu,
        data.userId || "",
        data.userName || "",
        data.contact || "",
        d.price ?? "",
        d.sticks ?? "",
        d.usual ?? "",
        d.now ?? "",
        d.dailySaving ?? "",
        d.goal || "",
        d.goalAmt ?? "",
        d.start || ""
      ]);
    } else if (data.type === "terapi") {
      appendToTable(ss, "Terapi", [
        waktu,
        data.userId || "",
        data.userName || "",
        data.contact || "",
        d.completed ? "Selesai" : "Dimulai"
      ]);
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) })).setMimeType(ContentService.MimeType.JSON);
  }
}

function ensureTable(ss, sheetName) {
  var def = SHEET_DEFS[sheetName];
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(def.headers);
    styleTable(sheet, def);
  }
  return sheet;
}

function fitColumns(sheet, cols) {
  for (var c = 1; c <= cols; c++) {
    sheet.autoResizeColumn(c);
    var w = sheet.getColumnWidth(c);
    sheet.setColumnWidth(c, Math.min(Math.max(w + 20, 110), 340));
  }
  if (sheet.getMaxColumns() > cols) {
    sheet.deleteColumns(cols + 1, sheet.getMaxColumns() - cols);
  }
}

function styleTable(sheet, def) {
  var cols = def.headers.length;
  var lastRow = Math.max(sheet.getLastRow(), 1);

  sheet.setTabColor(def.headerBg);
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 34);

  var headerRange = sheet.getRange(1, 1, 1, cols);
  headerRange
    .setFontWeight("bold")
    .setBackground(def.headerBg)
    .setFontColor("#ffffff")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setWrap(true)
    .setBorder(true, true, true, true, true, true, "#ffffff", SpreadsheetApp.BorderStyle.SOLID);

  if (lastRow > 1) {
    for (var r = 2; r <= lastRow; r++) {
      styleDataRow(sheet, r, cols, def);
    }
  }

  fitColumns(sheet, cols);
}

function styleDataRow(sheet, rowNum, cols, def) {
  var bg = rowNum % 2 === 0 ? def.zebraBg : "#ffffff";
  var rowRange = sheet.getRange(rowNum, 1, 1, cols);
  sheet.setRowHeight(rowNum, 26);
  rowRange
    .setBackground(bg)
    .setFontColor("#30263b")
    .setHorizontalAlignment("left")
    .setVerticalAlignment("middle")
    .setWrap(true)
    .setBorder(true, true, true, true, true, true, "#e2d9ec", SpreadsheetApp.BorderStyle.SOLID);

  (def.centerCols || []).forEach(function (colIdx) {
    sheet.getRange(rowNum, colIdx).setHorizontalAlignment("center");
  });

  sheet.getRange(rowNum, 1).setNumberFormat("dd/MM/yyyy HH:mm:ss");

  (def.currencyCols || []).forEach(function (colIdx) {
    sheet.getRange(rowNum, colIdx)
      .setNumberFormat('"Rp "#,##0')
      .setHorizontalAlignment("right");
  });
}

function appendToTable(ss, sheetName, row) {
  var def = SHEET_DEFS[sheetName];
  var sheet = ensureTable(ss, sheetName);
  sheet.appendRow(row);
  styleDataRow(sheet, sheet.getLastRow(), def.headers.length, def);
  fitColumns(sheet, def.headers.length);
}
