/**
 * Tagor Pro - Backend Controller & API (code.gs)
 * Standar ZettBOT:
 * - Index-Based Column Mapping (konstanta COL) - kebal terhadap ubahan teks header.
 * - Penomoran kode sekuensial (MAX + 1) diproteksi LockService.
 * - Search, Filter & Pagination (Limit & Offset) murni di backend.
 * - Semua tanggal diformat menjadi String agar aman melewati google.script.run.
 */

var COL = {
  Barang: {
    KODE: 0, NAMA: 1, BARCODE: 2, KATEGORI: 3, SATUAN: 4,
    STOK_AWAL: 5, STOK_TERKINI: 6, STOK_MIN: 7, HARGA_BELI: 8, HARGA_JUAL: 9,
    SUPPLIER: 10, FOTO_URL: 11, STATUS: 12, HARGA_RESELLER: 13
  },
  Jasa: {
    KODE: 0, NAMA: 1, KATEGORI: 2, SATUAN: 3, HARGA_JUAL: 4,
    MODAL: 5, LABA: 6, STATUS: 7, HARGA_RESELLER: 8
  },
  Penjualan: {
    NO_TRANSAKSI: 0, TANGGAL: 1, ID_PELANGGAN: 2, NAMA_PELANGGAN: 3, RINGKASAN: 4,
    TOTAL: 5, HPP: 6, LABA: 7, METODE: 8, BAYAR: 9,
    KEMBALIAN: 10, PETUGAS: 11, SUMBER: 12, ID_ORDER: 13
  },
  DetailPenjualan: {
    NO_TRANSAKSI: 0, TANGGAL: 1, TIPE: 2, KODE_ITEM: 3, NAMA_ITEM: 4,
    QTY: 5, HARGA: 6, HPP: 7, SUBTOTAL: 8, LABA: 9
  },
  Order: {
    ID_ORDER: 0, TANGGAL: 1, ID_PELANGGAN: 2, NAMA_PELANGGAN: 3, NO_HP: 4,
    ITEMS_JSON: 5, RINGKASAN: 6, TOTAL_ESTIMASI: 7, METODE: 8, CATATAN: 9,
    STATUS: 10, NO_TRANSAKSI: 11
  },
  Pembelian: {
    NO_PEMBELIAN: 0, TANGGAL: 1, ID_SUPPLIER: 2, NAMA_SUPPLIER: 3, KODE_BARANG: 4,
    NAMA_BARANG: 5, QTY: 6, HARGA_BELI: 7, TOTAL: 8, METODE: 9,
    NO_FAKTUR: 10, CATATAN: 11
  },
  Stok: {
    ID_MUTASI: 0, TANGGAL: 1, KODE_BARANG: 2, NAMA_BARANG: 3, JENIS: 4,
    QTY: 5, STOK_SEBELUM: 6, STOK_SESUDAH: 7, REFERENSI: 8, KETERANGAN: 9, PETUGAS: 10
  },
  Biaya: {
    NO_BIAYA: 0, TANGGAL: 1, KATEGORI: 2, KETERANGAN: 3, JUMLAH: 4,
    METODE: 5, PETUGAS: 6
  },
  Keuangan: {
    ID_KAS: 0, TANGGAL: 1, TIPE: 2, KATEGORI: 3, KETERANGAN: 4,
    NOMINAL: 5, METODE: 6, REFERENSI: 7, PETUGAS: 8
  },
  Pelanggan: {
    ID: 0, NAMA: 1, NO_HP: 2, ALAMAT: 3, JENIS: 4, TOTAL_BELANJA: 5, TERAKHIR_ORDER: 6
  },
  Supplier: {
    ID: 0, NAMA: 1, KONTAK: 2, ALAMAT: 3, BARANG: 4, CATATAN: 5
  },
  Reseller: {
    ID: 0, NAMA: 1, NO_HP: 2, ALAMAT: 3, CATATAN: 4, TOTAL_BELANJA: 5, STATUS: 6
  },
  Pengguna: {
    ID: 0, USERNAME: 1, PASSWORD_HASH: 2, NAMA: 3, ROLE: 4, NO_HP: 5, STATUS: 6
  },
  Pengaturan: {
    KUNCI: 0, NILAI: 1, KETERANGAN: 2
  }
};

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Tagor Pro - Toko Fotocopy & ATK')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
}

/* ============================================================================
 * HELPER UMUM & KEAMANAN
 * ============================================================================ */

function getTz_() {
  return Session.getScriptTimeZone() || 'Asia/Jakarta';
}

function nowDateTimeStr_() {
  return Utilities.formatDate(new Date(), getTz_(), 'yyyy-MM-dd HH:mm:ss');
}

function todayDateStr_() {
  return Utilities.formatDate(new Date(), getTz_(), 'yyyy-MM-dd');
}

function fmtDateTime_(val) {
  if (val === null || val === undefined || val === '') return '';
  if (Object.prototype.toString.call(val) === '[object Date]') {
    if (isNaN(val.getTime())) return '';
    return Utilities.formatDate(val, getTz_(), 'yyyy-MM-dd HH:mm:ss');
  }
  return String(val).trim();
}

function fmtDateOnly_(val) {
  var s = fmtDateTime_(val);
  return s.length >= 10 ? s.substring(0, 10) : s;
}

function str_(val) {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function num_(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  var cleaned = String(val || '').replace(/[^0-9.-]/g, '');
  var n = Number(cleaned);
  return isNaN(n) ? 0 : n;
}

function ensureDatabaseReady_() {
  var ss = getTagorSpreadsheet_();
  if (!ss.getSheetByName(SHEET_NAMES.MASTER_BARANG) || !ss.getSheetByName(SHEET_NAMES.PENGATURAN) || !ss.getSheetByName(SHEET_NAMES.RESELLER)) {
    setupDatabase();
  }
  return ss;
}

function getSheetRows_(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    setupDatabase();
    sheet = ss.getSheetByName(sheetName);
  }
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol === 0) return [];
  return sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
}

function generateSeqId_(sheet, colIndex, prefix, useDate) {
  var lastRow = sheet.getLastRow();
  var datePart = useDate ? Utilities.formatDate(new Date(), getTz_(), 'yyyyMMdd') : '';
  var fullPrefix = useDate ? (prefix + '-' + datePart + '-') : prefix;
  var maxSeq = 0;

  if (lastRow > 1) {
    var vals = sheet.getRange(2, colIndex + 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < vals.length; i++) {
      var code = str_(vals[i][0]);
      if (code.indexOf(fullPrefix) === 0) {
        var suffix = code.substring(fullPrefix.length);
        var parsed = parseInt(suffix, 10);
        if (!isNaN(parsed) && parsed > maxSeq) {
          maxSeq = parsed;
        }
      }
    }
  }
  var nextNum = maxSeq + 1;
  var padded = ('000' + nextNum).slice(-3);
  return fullPrefix + padded;
}

function getSession_(token) {
  if (!token) return null;
  var cached = CacheService.getScriptCache().get('TAGOR_SESS_' + str_(token));
  if (!cached) return null;
  try {
    return JSON.parse(cached);
  } catch (e) {
    return null;
  }
}

function requireAdmin_(token) {
  var sess = getSession_(token);
  if (!sess || sess.role !== 'Admin') {
    throw new Error('Akses ditolak: Anda harus login sebagai Admin untuk melakukan aksi ini.');
  }
  return sess;
}

function getSettingsMap_(ss) {
  var rows = getSheetRows_(ss, SHEET_NAMES.PENGATURAN);
  var map = {
    NamaToko: 'Tagor Pro Fotocopy & ATK',
    AlamatToko: '',
    TeleponWA: '',
    InfoRekening: '',
    GambarQRIS: '',
    LogoToko: '',
    CatatanStruk: 'Terima kasih telah berbelanja!'
  };
  for (var i = 0; i < rows.length; i++) {
    var k = str_(rows[i][COL.Pengaturan.KUNCI]);
    if (k) map[k] = str_(rows[i][COL.Pengaturan.NILAI]);
  }
  return map;
}

/* ============================================================================
 * AUTENTIKASI & PENGGUNA
 * ============================================================================ */

function loginUser(username, password) {
  var ss = ensureDatabaseReady_();
  var u = str_(username).toLowerCase();
  var pHash = hashPassword_(str_(password));
  if (!u || !str_(password)) {
    return { success: false, message: 'Username dan password wajib diisi.' };
  }

  var rows = getSheetRows_(ss, SHEET_NAMES.PENGGUNA);
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (str_(row[COL.Pengguna.USERNAME]).toLowerCase() === u && str_(row[COL.Pengguna.PASSWORD_HASH]) === pHash) {
      if (str_(row[COL.Pengguna.STATUS]) !== 'Aktif') {
        return { success: false, message: 'Akun Anda sedang dinonaktifkan oleh Admin.' };
      }
      var token = Utilities.getUuid();
      var userObj = {
        idUser: str_(row[COL.Pengguna.ID]),
        username: str_(row[COL.Pengguna.USERNAME]),
        nama: str_(row[COL.Pengguna.NAMA]),
        role: str_(row[COL.Pengguna.ROLE]),
        noHP: str_(row[COL.Pengguna.NO_HP])
      };
      CacheService.getScriptCache().put('TAGOR_SESS_' + token, JSON.stringify(userObj), 21600);
      return { success: true, token: token, user: userObj };
    }
  }
  return { success: false, message: 'Username atau password salah.' };
}

function logoutUser(token) {
  if (token) {
    CacheService.getScriptCache().remove('TAGOR_SESS_' + str_(token));
  }
  return { success: true };
}

function registerCustomer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var username = str_(payload.username).toLowerCase();
    var password = str_(payload.password);
    var nama = str_(payload.nama);
    var noHP = str_(payload.noHP);

    if (!username || !password || !nama) {
      return { success: false, message: 'Nama, username, dan password wajib diisi.' };
    }
    if (password.length < 4) {
      return { success: false, message: 'Password minimal 4 karakter.' };
    }

    var userSheet = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    var rows = getSheetRows_(ss, SHEET_NAMES.PENGGUNA);
    for (var i = 0; i < rows.length; i++) {
      if (str_(rows[i][COL.Pengguna.USERNAME]).toLowerCase() === username) {
        return { success: false, message: 'Username sudah terpakai, silakan pilih yang lain.' };
      }
    }

    var newId = generateSeqId_(userSheet, COL.Pengguna.ID, 'USR', false);
    userSheet.appendRow([
      newId, username, hashPassword_(password), nama, 'Pelanggan', noHP, 'Aktif'
    ]);

    // Sinkronkan ke sheet Pelanggan jika belum ada
    upsertCustomerRecord_(ss, nama, noHP, str_(payload.alamat), 'Perorangan', 0);

    var token = Utilities.getUuid();
    var userObj = { idUser: newId, username: username, nama: nama, role: 'Pelanggan', noHP: noHP };
    CacheService.getScriptCache().put('TAGOR_SESS_' + token, JSON.stringify(userObj), 21600);
    return { success: true, token: token, user: userObj };
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * BOOTSTRAP, POLLING NOTIFIKASI & KATALOG
 * ============================================================================ */

function getBootstrapData(token) {
  var ss = ensureDatabaseReady_();
  var session = getSession_(token);
  var settings = getSettingsMap_(ss);

  var jasaRows = getSheetRows_(ss, SHEET_NAMES.DAFTAR_JASA);
  var jasaList = [];
  for (var i = 0; i < jasaRows.length; i++) {
    if (str_(jasaRows[i][COL.Jasa.STATUS]) === 'Aktif') {
      jasaList.push({
        tipe: 'Jasa',
        kode: str_(jasaRows[i][COL.Jasa.KODE]),
        nama: str_(jasaRows[i][COL.Jasa.NAMA]),
        kategori: str_(jasaRows[i][COL.Jasa.KATEGORI]),
        satuan: str_(jasaRows[i][COL.Jasa.SATUAN]),
        harga: num_(jasaRows[i][COL.Jasa.HARGA_JUAL]),
        hargaReseller: num_(jasaRows[i][COL.Jasa.HARGA_RESELLER]),
        hpp: num_(jasaRows[i][COL.Jasa.MODAL]),
        stok: 999999,
        status: str_(jasaRows[i][COL.Jasa.STATUS])
      });
    }
  }

  var pendingCount = 0;
  if (session && session.role === 'Admin') {
    var orderRows = getSheetRows_(ss, SHEET_NAMES.ORDER_PELANGGAN);
    for (var j = 0; j < orderRows.length; j++) {
      if (str_(orderRows[j][COL.Order.STATUS]) === 'Menunggu') pendingCount++;
    }
  }

  var webAppUrl = '';
  try {
    webAppUrl = ScriptApp.getService().getUrl() || '';
  } catch (e) {}

  return {
    success: true,
    session: session,
    settings: settings,
    services: jasaList,
    pendingOrderCount: pendingCount,
    webAppUrl: webAppUrl
  };
}

function checkNewOrders(token) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  var rows = getSheetRows_(ss, SHEET_NAMES.ORDER_PELANGGAN);
  var pending = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var r = rows[i];
    if (str_(r[COL.Order.STATUS]) === 'Menunggu') {
      pending.push({
        idOrder: str_(r[COL.Order.ID_ORDER]),
        tanggal: fmtDateTime_(r[COL.Order.TANGGAL]),
        namaPelanggan: str_(r[COL.Order.NAMA_PELANGGAN]),
        noHP: str_(r[COL.Order.NO_HP]),
        ringkasan: str_(r[COL.Order.RINGKASAN]),
        total: num_(r[COL.Order.TOTAL_ESTIMASI]),
        metode: str_(r[COL.Order.METODE])
      });
    }
  }
  return {
    success: true,
    count: pending.length,
    latestOrderId: pending.length > 0 ? pending[0].idOrder : '',
    pendingOrders: pending
  };
}

function getCatalogPage(params) {
  var ss = ensureDatabaseReady_();
  params = params || {};
  var search = str_(params.search).toLowerCase();
  var category = str_(params.category);
  var itemType = str_(params.itemType) || 'Semua'; // 'Barang', 'Jasa', 'Semua'
  var activeOnly = params.activeOnly !== false;
  var limit = Math.max(1, Math.min(100, num_(params.limit) || 24));
  var offset = Math.max(0, num_(params.offset));

  var allItems = [];
  var catSet = {};

  if (itemType === 'Semua' || itemType === 'Barang') {
    var bRows = getSheetRows_(ss, SHEET_NAMES.MASTER_BARANG);
    for (var i = 0; i < bRows.length; i++) {
      var r = bRows[i];
      var status = str_(r[COL.Barang.STATUS]) || 'Aktif';
      if (activeOnly && status !== 'Aktif') continue;
      var kat = str_(r[COL.Barang.KATEGORI]) || 'ATK';
      catSet[kat] = true;
      allItems.push({
        tipe: 'Barang',
        kode: str_(r[COL.Barang.KODE]),
        nama: str_(r[COL.Barang.NAMA]),
        barcode: str_(r[COL.Barang.BARCODE]),
        kategori: kat,
        satuan: str_(r[COL.Barang.SATUAN]),
        stokAwal: num_(r[COL.Barang.STOK_AWAL]),
        stok: num_(r[COL.Barang.STOK_TERKINI]),
        stokMin: num_(r[COL.Barang.STOK_MIN]),
        hargaBeli: num_(r[COL.Barang.HARGA_BELI]),
        harga: num_(r[COL.Barang.HARGA_JUAL]),
        hargaReseller: num_(r[COL.Barang.HARGA_RESELLER]),
        supplier: str_(r[COL.Barang.SUPPLIER]),
        fotoUrl: str_(r[COL.Barang.FOTO_URL]),
        status: status
      });
    }
  }

  if (itemType === 'Semua' || itemType === 'Jasa') {
    var jRows = getSheetRows_(ss, SHEET_NAMES.DAFTAR_JASA);
    for (var j = 0; j < jRows.length; j++) {
      var jr = jRows[j];
      var jStatus = str_(jr[COL.Jasa.STATUS]) || 'Aktif';
      if (activeOnly && jStatus !== 'Aktif') continue;
      var jKat = str_(jr[COL.Jasa.KATEGORI]) || 'Jasa';
      catSet[jKat] = true;
      allItems.push({
        tipe: 'Jasa',
        kode: str_(jr[COL.Jasa.KODE]),
        nama: str_(jr[COL.Jasa.NAMA]),
        barcode: str_(jr[COL.Jasa.KODE]),
        kategori: jKat,
        satuan: str_(jr[COL.Jasa.SATUAN]),
        stokAwal: 999999,
        stok: 999999,
        stokMin: 0,
        hargaBeli: num_(jr[COL.Jasa.MODAL]),
        harga: num_(jr[COL.Jasa.HARGA_JUAL]),
        hargaReseller: num_(jr[COL.Jasa.HARGA_RESELLER]),
        supplier: 'Layanan Toko',
        fotoUrl: '',
        status: jStatus
      });
    }
  }

  var filtered = [];
  for (var k = 0; k < allItems.length; k++) {
    var it = allItems[k];
    if (category && category !== 'Semua' && it.kategori !== category) continue;
    if (search) {
      var hay = (it.kode + ' ' + it.nama + ' ' + it.barcode + ' ' + it.kategori).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    filtered.push(it);
  }

  var pageItems = filtered.slice(offset, offset + limit);
  var categories = ['Semua'];
  for (var key in catSet) {
    if (catSet.hasOwnProperty(key)) categories.push(key);
  }

  return {
    success: true,
    items: pageItems,
    total: filtered.length,
    hasMore: (offset + limit) < filtered.length,
    categories: categories
  };
}

function findItemByBarcode(code) {
  var ss = ensureDatabaseReady_();
  var q = str_(code).toLowerCase();
  if (!q) return { success: false, message: 'Kode barcode kosong.' };

  var bRows = getSheetRows_(ss, SHEET_NAMES.MASTER_BARANG);
  for (var i = 0; i < bRows.length; i++) {
    var r = bRows[i];
    if (str_(r[COL.Barang.BARCODE]).toLowerCase() === q || str_(r[COL.Barang.KODE]).toLowerCase() === q) {
      return {
        success: true,
        item: {
          tipe: 'Barang',
          kode: str_(r[COL.Barang.KODE]),
          nama: str_(r[COL.Barang.NAMA]),
          barcode: str_(r[COL.Barang.BARCODE]),
          kategori: str_(r[COL.Barang.KATEGORI]),
          satuan: str_(r[COL.Barang.SATUAN]),
          stok: num_(r[COL.Barang.STOK_TERKINI]),
          stokMin: num_(r[COL.Barang.STOK_MIN]),
          hargaBeli: num_(r[COL.Barang.HARGA_BELI]),
          harga: num_(r[COL.Barang.HARGA_JUAL]),
          hargaReseller: num_(r[COL.Barang.HARGA_RESELLER]),
          fotoUrl: str_(r[COL.Barang.FOTO_URL]),
          status: str_(r[COL.Barang.STATUS])
        }
      };
    }
  }

  var jRows = getSheetRows_(ss, SHEET_NAMES.DAFTAR_JASA);
  for (var j = 0; j < jRows.length; j++) {
    var jr = jRows[j];
    if (str_(jr[COL.Jasa.KODE]).toLowerCase() === q) {
      return {
        success: true,
        item: {
          tipe: 'Jasa',
          kode: str_(jr[COL.Jasa.KODE]),
          nama: str_(jr[COL.Jasa.NAMA]),
          barcode: str_(jr[COL.Jasa.KODE]),
          kategori: str_(jr[COL.Jasa.KATEGORI]),
          satuan: str_(jr[COL.Jasa.SATUAN]),
          stok: 999999,
          hargaBeli: num_(jr[COL.Jasa.MODAL]),
          harga: num_(jr[COL.Jasa.HARGA_JUAL]),
          hargaReseller: num_(jr[COL.Jasa.HARGA_RESELLER]),
          fotoUrl: '',
          status: str_(jr[COL.Jasa.STATUS])
        }
      };
    }
  }

  return { success: false, message: 'Produk/jasa dengan kode "' + str_(code) + '" tidak ditemukan.' };
}

/* ============================================================================
 * DASHBOARD ANALITIK (ADMIN)
 * ============================================================================ */

function getDashboardData(token) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  var tz = getTz_();
  var todayStr = todayDateStr_();
  var monthPrefix = todayStr.substring(0, 7);

  var salesRows = getSheetRows_(ss, SHEET_NAMES.PENJUALAN);
  var omzetHariIni = 0;
  var transaksiHariIni = 0;
  var keuntunganHariIni = 0;
  var omzetBulanIni = 0;
  var labaKotorBulanIni = 0;

  // Siapkan 7 hari terakhir untuk grafik
  var chartMap = {};
  var chartDates = [];
  var now = new Date();
  for (var d = 6; d >= 0; d--) {
    var dt = new Date(now.getTime() - d * 86400000);
    var dStr = Utilities.formatDate(dt, tz, 'yyyy-MM-dd');
    var label = Utilities.formatDate(dt, tz, 'dd/MM');
    chartDates.push(dStr);
    chartMap[dStr] = { date: dStr, label: label, omzet: 0, laba: 0, count: 0 };
  }

  var recentTransactions = [];
  for (var i = salesRows.length - 1; i >= 0; i--) {
    var r = salesRows[i];
    var tglFull = fmtDateTime_(r[COL.Penjualan.TANGGAL]);
    var tgl = tglFull.substring(0, 10);
    var total = num_(r[COL.Penjualan.TOTAL]);
    var laba = num_(r[COL.Penjualan.LABA]);

    if (tgl === todayStr) {
      omzetHariIni += total;
      transaksiHariIni++;
      keuntunganHariIni += laba;
    }
    if (tgl.indexOf(monthPrefix) === 0) {
      omzetBulanIni += total;
      labaKotorBulanIni += laba;
    }
    if (chartMap[tgl]) {
      chartMap[tgl].omzet += total;
      chartMap[tgl].laba += laba;
      chartMap[tgl].count += 1;
    }
    if (recentTransactions.length < 8) {
      recentTransactions.push({
        noTransaksi: str_(r[COL.Penjualan.NO_TRANSAKSI]),
        tanggal: tglFull,
        namaPelanggan: str_(r[COL.Penjualan.NAMA_PELANGGAN]),
        ringkasan: str_(r[COL.Penjualan.RINGKASAN]),
        total: total,
        laba: laba,
        metode: str_(r[COL.Penjualan.METODE]),
        sumber: str_(r[COL.Penjualan.SUMBER])
      });
    }
  }

  // Biaya bulan ini
  var biayaRows = getSheetRows_(ss, SHEET_NAMES.BIAYA);
  var biayaBulanIni = 0;
  for (var b = 0; b < biayaRows.length; b++) {
    var bTgl = fmtDateOnly_(biayaRows[b][COL.Biaya.TANGGAL]);
    if (bTgl.indexOf(monthPrefix) === 0) {
      biayaBulanIni += num_(biayaRows[b][COL.Biaya.JUMLAH]);
    }
  }

  // Stok hampir habis
  var barangRows = getSheetRows_(ss, SHEET_NAMES.MASTER_BARANG);
  var lowStock = [];
  for (var m = 0; m < barangRows.length; m++) {
    var br = barangRows[m];
    if (str_(br[COL.Barang.STATUS]) !== 'Aktif') continue;
    var stok = num_(br[COL.Barang.STOK_TERKINI]);
    var minStok = num_(br[COL.Barang.STOK_MIN]);
    if (stok <= minStok) {
      lowStock.push({
        kode: str_(br[COL.Barang.KODE]),
        nama: str_(br[COL.Barang.NAMA]),
        stok: stok,
        stokMin: minStok,
        satuan: str_(br[COL.Barang.SATUAN])
      });
    }
  }

  // Order masuk menunggu
  var orderRows = getSheetRows_(ss, SHEET_NAMES.ORDER_PELANGGAN);
  var pendingOrders = [];
  for (var o = orderRows.length - 1; o >= 0; o--) {
    var or = orderRows[o];
    if (str_(or[COL.Order.STATUS]) === 'Menunggu') {
      pendingOrders.push({
        idOrder: str_(or[COL.Order.ID_ORDER]),
        tanggal: fmtDateTime_(or[COL.Order.TANGGAL]),
        namaPelanggan: str_(or[COL.Order.NAMA_PELANGGAN]),
        noHP: str_(or[COL.Order.NO_HP]),
        ringkasan: str_(or[COL.Order.RINGKASAN]),
        total: num_(or[COL.Order.TOTAL_ESTIMASI]),
        metode: str_(or[COL.Order.METODE]),
        catatan: str_(or[COL.Order.CATATAN]),
        itemsJson: str_(or[COL.Order.ITEMS_JSON])
      });
    }
  }

  var salesChart = [];
  for (var c = 0; c < chartDates.length; c++) {
    salesChart.push(chartMap[chartDates[c]]);
  }

  return {
    success: true,
    metrics: {
      omzetHariIni: omzetHariIni,
      transaksiHariIni: transaksiHariIni,
      keuntunganHariIni: keuntunganHariIni,
      omzetBulanIni: omzetBulanIni,
      labaBersihBulanIni: labaKotorBulanIni - biayaBulanIni,
      jumlahStokMenipis: lowStock.length,
      jumlahOrderMenunggu: pendingOrders.length
    },
    lowStock: lowStock,
    salesChart: salesChart,
    recentTransactions: recentTransactions,
    pendingOrders: pendingOrders
  };
}

/* ============================================================================
 * PRODUK, FOTO DRIVE & LAYANAN JASA (ADMIN ONLY UNTUK EDIT)
 * ============================================================================ */

function getNextProductCodePreview(token) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  var sheet = ss.getSheetByName(SHEET_NAMES.MASTER_BARANG);
  var nextKode = generateSeqId_(sheet, COL.Barang.KODE, 'BRG', false);
  var digits = nextKode.replace(/[^0-9]/g, '');
  var nextBarcode = '8991001' + ('00000' + digits).slice(-5);
  return { success: true, kode: nextKode, barcode: nextBarcode };
}

function saveProduct(token, payload) {
  var sess = requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var sheet = ss.getSheetByName(SHEET_NAMES.MASTER_BARANG);
    var nama = str_(payload.nama);
    if (!nama) return { success: false, message: 'Nama barang wajib diisi.' };

    var kodeInput = str_(payload.kode);
    var isEdit = Boolean(payload.isEdit && kodeInput);
    var kategori = str_(payload.kategori) || 'ATK';
    var satuan = str_(payload.satuan) || 'Pcs';
    var stokTerkini = Math.max(0, num_(payload.stok));
    var stokMin = Math.max(0, num_(payload.stokMin));
    var hargaBeli = Math.max(0, num_(payload.hargaBeli));
    var hargaJual = Math.max(0, num_(payload.hargaJual));
    var hargaReseller = Math.max(0, num_(payload.hargaReseller));
    var supplier = str_(payload.supplier);
    var fotoUrl = str_(payload.fotoUrl);
    var status = str_(payload.status) || 'Aktif';
    var barcode = str_(payload.barcode);

    var rows = getSheetRows_(ss, SHEET_NAMES.MASTER_BARANG);

    if (isEdit) {
      var targetRowIdx = -1;
      var prevStok = 0;
      for (var i = 0; i < rows.length; i++) {
        if (str_(rows[i][COL.Barang.KODE]) === kodeInput) {
          targetRowIdx = i + 2;
          prevStok = num_(rows[i][COL.Barang.STOK_TERKINI]);
          break;
        }
      }
      if (targetRowIdx === -1) {
        return { success: false, message: 'Produk tidak ditemukan untuk diperbarui.' };
      }
      if (!barcode) barcode = rows[targetRowIdx - 2][COL.Barang.BARCODE] || ('8991001' + ('00000' + kodeInput.replace(/[^0-9]/g, '')).slice(-5));
      var stokAwalOld = num_(rows[targetRowIdx - 2][COL.Barang.STOK_AWAL]);

      sheet.getRange(targetRowIdx, 1, 1, 14).setValues([[
        kodeInput, nama, barcode, kategori, satuan,
        stokAwalOld, stokTerkini, stokMin, hargaBeli, hargaJual,
        supplier, fotoUrl, status, hargaReseller
      ]]);

      if (stokTerkini !== prevStok) {
        appendStockHistory_(ss, kodeInput, nama, 'Penyesuaian', Math.abs(stokTerkini - prevStok), prevStok, stokTerkini, 'EDIT-PRODUK', 'Penyesuaian stok saat edit produk', sess.nama);
      }

      return { success: true, kode: kodeInput, message: 'Produk berhasil diperbarui.' };
    } else {
      var newKode = generateSeqId_(sheet, COL.Barang.KODE, 'BRG', false);
      if (!barcode) {
        var digits = newKode.replace(/[^0-9]/g, '');
        barcode = '8991001' + ('00000' + digits).slice(-5);
      }
      sheet.appendRow([
        newKode, nama, barcode, kategori, satuan,
        stokTerkini, stokTerkini, stokMin, hargaBeli, hargaJual,
        supplier, fotoUrl, status, hargaReseller
      ]);

      if (stokTerkini > 0) {
        appendStockHistory_(ss, newKode, nama, 'Masuk', stokTerkini, 0, stokTerkini, 'STOK-AWAL', 'Stok awal produk baru', sess.nama);
      }
      return { success: true, kode: newKode, message: 'Produk baru berhasil ditambahkan.' };
    }
  } finally {
    lock.releaseLock();
  }
}

function deleteProduct(token, kodeBarang) {
  requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var sheet = ss.getSheetByName(SHEET_NAMES.MASTER_BARANG);
    var rows = getSheetRows_(ss, SHEET_NAMES.MASTER_BARANG);
    var target = str_(kodeBarang);
    for (var i = 0; i < rows.length; i++) {
      if (str_(rows[i][COL.Barang.KODE]) === target) {
        sheet.deleteRow(i + 2);
        return { success: true, message: 'Produk ' + target + ' berhasil dihapus.' };
      }
    }
    return { success: false, message: 'Produk tidak ditemukan.' };
  } finally {
    lock.releaseLock();
  }
}

function uploadImageToDrive(token, base64Data, fileName, mimeType) {
  requireAdmin_(token);
  if (!base64Data) return { success: false, message: 'Data gambar kosong.' };
  var cleanBase64 = String(base64Data).replace(/^data:[^;]+;base64,/, '');
  var bytes = Utilities.base64Decode(cleanBase64);
  var blob = Utilities.newBlob(bytes, mimeType || 'image/jpeg', fileName || ('tagor_' + Date.now() + '.jpg'));

  var folderName = 'Tagor Pro Assets';
  var folders = DriveApp.getFoldersByName(folderName);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
  var file = folder.createFile(blob);

  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    // Fallback jika kebijakan domain membatasi sharing publik
  }

  var fileId = file.getId();
  var thumbUrl = 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w800';
  return { success: true, url: thumbUrl, fileId: fileId };
}

function getPublicImageBase64(imageUrl) {
  var ss = ensureDatabaseReady_();
  var settings = getSettingsMap_(ss);
  var reqUrl = str_(imageUrl);
  if (!reqUrl) return { success: false, message: 'URL gambar kosong.' };

  // Whitelist hanya gambar resmi toko (QRIS / Logo) dari Pengaturan
  if (reqUrl !== str_(settings.GambarQRIS) && reqUrl !== str_(settings.LogoToko)) {
    return { success: false, message: 'Akses gambar tidak diizinkan.' };
  }

  var match = reqUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/) || reqUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (!match || !match[1]) {
    return { success: false, isExternalUrl: true, url: reqUrl };
  }

  try {
    var file = DriveApp.getFileById(match[1]);
    var blob = file.getBlob();
    return {
      success: true,
      mimeType: blob.getContentType() || 'image/png',
      fileName: file.getName() || 'QRIS_TagorPro.png',
      base64: Utilities.base64Encode(blob.getBytes())
    };
  } catch (e) {
    return { success: false, isExternalUrl: true, url: reqUrl, message: e.message };
  }
}

function saveService(token, payload) {
  requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var sheet = ss.getSheetByName(SHEET_NAMES.DAFTAR_JASA);
    var nama = str_(payload.nama);
    if (!nama) return { success: false, message: 'Nama layanan/jasa wajib diisi.' };

    var kode = str_(payload.kode);
    var kategori = str_(payload.kategori) || 'Fotocopy';
    var satuan = str_(payload.satuan) || 'Lembar';
    var hargaJual = Math.max(0, num_(payload.harga));
    var hargaReseller = Math.max(0, num_(payload.hargaReseller));
    var modal = Math.max(0, num_(payload.modal));
    var laba = hargaJual - modal;
    var status = str_(payload.status) || 'Aktif';

    var rows = getSheetRows_(ss, SHEET_NAMES.DAFTAR_JASA);
    if (payload.isEdit && kode) {
      for (var i = 0; i < rows.length; i++) {
        if (str_(rows[i][COL.Jasa.KODE]) === kode) {
          sheet.getRange(i + 2, 1, 1, 9).setValues([[
            kode, nama, kategori, satuan, hargaJual, modal, laba, status, hargaReseller
          ]]);
          return { success: true, kode: kode, message: 'Harga layanan jasa diperbarui.' };
        }
      }
      return { success: false, message: 'Layanan jasa tidak ditemukan.' };
    } else {
      var newKode = generateSeqId_(sheet, COL.Jasa.KODE, 'JS', false);
      sheet.appendRow([newKode, nama, kategori, satuan, hargaJual, modal, laba, status, hargaReseller]);
      return { success: true, kode: newKode, message: 'Layanan jasa baru ditambahkan.' };
    }
  } finally {
    lock.releaseLock();
  }
}

function deleteService(token, kodeJasa) {
  requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var sheet = ss.getSheetByName(SHEET_NAMES.DAFTAR_JASA);
    var rows = getSheetRows_(ss, SHEET_NAMES.DAFTAR_JASA);
    for (var i = 0; i < rows.length; i++) {
      if (str_(rows[i][COL.Jasa.KODE]) === str_(kodeJasa)) {
        sheet.deleteRow(i + 2);
        return { success: true, message: 'Layanan jasa dihapus.' };
      }
    }
    return { success: false, message: 'Layanan jasa tidak ditemukan.' };
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * ORDER PELANGGAN & KASIR / POS TRANSAKSI
 * ============================================================================ */

function submitCustomerOrder(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var nama = str_(payload.namaPelanggan);
    var noHP = str_(payload.noHP);
    var metode = str_(payload.metodeBayar) || 'Tunai';
    var catatan = str_(payload.catatan);
    var priceTier = str_(payload.priceTier) === 'Reseller' ? 'Reseller' : 'Normal';
    var rawItems = payload.items || [];

    if (!nama || !noHP) {
      return { success: false, message: 'Nama dan No. WhatsApp/HP wajib diisi.' };
    }
    if (!rawItems.length) {
      return { success: false, message: 'Keranjang belanja masih kosong.' };
    }

    // Validasi harga & stok aktual di server agar aman
    var barangMap = buildBarangMap_(ss);
    var jasaMap = buildJasaMap_(ss);
    var cleanItems = [];
    var ringkasanParts = [];
    var totalEstimasi = 0;

    for (var i = 0; i < rawItems.length; i++) {
      var req = rawItems[i];
      var qty = Math.max(1, num_(req.qty));
      var kode = str_(req.kode);
      var tipe = str_(req.tipe);

      if (tipe === 'Barang' && barangMap[kode]) {
        var b = barangMap[kode];
        if (b.stok < qty) {
          return { success: false, message: 'Stok "' + b.nama + '" tidak mencukupi (sisa ' + b.stok + ').' };
        }
        var bHarga = (priceTier === 'Reseller' && b.hargaReseller > 0) ? b.hargaReseller : b.hargaJual;
        cleanItems.push({ tipe: 'Barang', kode: b.kode, nama: b.nama, qty: qty, harga: bHarga, hpp: b.hargaBeli, tier: priceTier });
        ringkasanParts.push(b.nama + ' (' + qty + 'x)');
        totalEstimasi += qty * bHarga;
      } else if (tipe === 'Jasa' && jasaMap[kode]) {
        var j = jasaMap[kode];
        var jHarga = (priceTier === 'Reseller' && j.hargaReseller > 0) ? j.hargaReseller : j.hargaJual;
        cleanItems.push({ tipe: 'Jasa', kode: j.kode, nama: j.nama, qty: qty, harga: jHarga, hpp: j.modal, tier: priceTier });
        ringkasanParts.push(j.nama + ' (' + qty + 'x)');
        totalEstimasi += qty * jHarga;
      }
    }

    if (!cleanItems.length) {
      return { success: false, message: 'Item pesanan tidak valid.' };
    }

    var idPelanggan = upsertCustomerRecord_(ss, nama, noHP, '', priceTier === 'Reseller' ? 'Reseller' : 'Perorangan', 0);
    var orderSheet = ss.getSheetByName(SHEET_NAMES.ORDER_PELANGGAN);
    var idOrder = generateSeqId_(orderSheet, COL.Order.ID_ORDER, 'ORD', true);
    var nowStr = nowDateTimeStr_();
    var ringkasan = (priceTier === 'Reseller' ? '[RESELLER] ' : '') + ringkasanParts.join(', ');

    orderSheet.appendRow([
      idOrder, nowStr, idPelanggan, nama, noHP,
      JSON.stringify(cleanItems), ringkasan, totalEstimasi, metode, catatan,
      'Menunggu', ''
    ]);

    return {
      success: true,
      order: {
        idOrder: idOrder,
        tanggal: nowStr,
        namaPelanggan: nama,
        noHP: noHP,
        ringkasan: ringkasan,
        total: totalEstimasi,
        metode: metode,
        status: 'Menunggu'
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function trackCustomerOrders(query) {
  var ss = ensureDatabaseReady_();
  var q = str_(query).toLowerCase();
  if (!q) return { success: true, orders: [] };

  var rows = getSheetRows_(ss, SHEET_NAMES.ORDER_PELANGGAN);
  var matched = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var r = rows[i];
    var idOrd = str_(r[COL.Order.ID_ORDER]).toLowerCase();
    var hp = str_(r[COL.Order.NO_HP]).toLowerCase();
    var nama = str_(r[COL.Order.NAMA_PELANGGAN]).toLowerCase();
    if (idOrd === q || hp.indexOf(q) !== -1 || nama === q) {
      matched.push({
        idOrder: str_(r[COL.Order.ID_ORDER]),
        tanggal: fmtDateTime_(r[COL.Order.TANGGAL]),
        namaPelanggan: str_(r[COL.Order.NAMA_PELANGGAN]),
        noHP: str_(r[COL.Order.NO_HP]),
        ringkasan: str_(r[COL.Order.RINGKASAN]),
        total: num_(r[COL.Order.TOTAL_ESTIMASI]),
        metode: str_(r[COL.Order.METODE]),
        catatan: str_(r[COL.Order.CATATAN]),
        status: str_(r[COL.Order.STATUS]),
        noTransaksi: str_(r[COL.Order.NO_TRANSAKSI])
      });
    }
    if (matched.length >= 20) break;
  }
  return { success: true, orders: matched };
}

function getCustomerRecentOrders(orderIds, noHP) {
  var ss = ensureDatabaseReady_();
  var idsMap = {};
  if (orderIds && orderIds.length) {
    for (var k = 0; k < orderIds.length; k++) {
      var oid = str_(orderIds[k]).toLowerCase();
      if (oid) idsMap[oid] = true;
    }
  }
  var hp = str_(noHP).toLowerCase();
  if (!hp && Object.keys(idsMap).length === 0) {
    return { success: true, orders: [] };
  }

  var rows = getSheetRows_(ss, SHEET_NAMES.ORDER_PELANGGAN);
  var matched = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var r = rows[i];
    var idOrd = str_(r[COL.Order.ID_ORDER]);
    var rHp = str_(r[COL.Order.NO_HP]).toLowerCase();
    if (idsMap[idOrd.toLowerCase()] || (hp && rHp === hp)) {
      matched.push({
        idOrder: idOrd,
        tanggal: fmtDateTime_(r[COL.Order.TANGGAL]),
        namaPelanggan: str_(r[COL.Order.NAMA_PELANGGAN]),
        noHP: str_(r[COL.Order.NO_HP]),
        ringkasan: str_(r[COL.Order.RINGKASAN]),
        total: num_(r[COL.Order.TOTAL_ESTIMASI]),
        metode: str_(r[COL.Order.METODE]),
        catatan: str_(r[COL.Order.CATATAN]),
        status: str_(r[COL.Order.STATUS]),
        noTransaksi: str_(r[COL.Order.NO_TRANSAKSI])
      });
    }
    if (matched.length >= 20) break;
  }
  return { success: true, orders: matched };
}

function getOrdersPage(token, params) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  params = params || {};
  var statusFilter = str_(params.status);
  var search = str_(params.search).toLowerCase();
  var limit = Math.max(1, Math.min(100, num_(params.limit) || 20));
  var offset = Math.max(0, num_(params.offset));

  var rows = getSheetRows_(ss, SHEET_NAMES.ORDER_PELANGGAN);
  var list = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var r = rows[i];
    var st = str_(r[COL.Order.STATUS]);
    if (statusFilter && statusFilter !== 'Semua' && st !== statusFilter) continue;
    var item = {
      idOrder: str_(r[COL.Order.ID_ORDER]),
      tanggal: fmtDateTime_(r[COL.Order.TANGGAL]),
      idPelanggan: str_(r[COL.Order.ID_PELANGGAN]),
      namaPelanggan: str_(r[COL.Order.NAMA_PELANGGAN]),
      noHP: str_(r[COL.Order.NO_HP]),
      itemsJson: str_(r[COL.Order.ITEMS_JSON]),
      ringkasan: str_(r[COL.Order.RINGKASAN]),
      total: num_(r[COL.Order.TOTAL_ESTIMASI]),
      metode: str_(r[COL.Order.METODE]),
      catatan: str_(r[COL.Order.CATATAN]),
      status: st,
      noTransaksi: str_(r[COL.Order.NO_TRANSAKSI])
    };
    if (search) {
      var hay = (item.idOrder + ' ' + item.namaPelanggan + ' ' + item.noHP + ' ' + item.ringkasan).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    list.push(item);
  }
  return {
    success: true,
    items: list.slice(offset, offset + limit),
    total: list.length,
    hasMore: (offset + limit) < list.length
  };
}

function updateOrderStatus(token, idOrder, newStatus) {
  requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var sheet = ss.getSheetByName(SHEET_NAMES.ORDER_PELANGGAN);
    var rows = getSheetRows_(ss, SHEET_NAMES.ORDER_PELANGGAN);
    for (var i = 0; i < rows.length; i++) {
      if (str_(rows[i][COL.Order.ID_ORDER]) === str_(idOrder)) {
        sheet.getRange(i + 2, COL.Order.STATUS + 1).setValue(str_(newStatus));
        return { success: true, message: 'Status order ' + idOrder + ' diubah menjadi ' + newStatus };
      }
    }
    return { success: false, message: 'Order tidak ditemukan.' };
  } finally {
    lock.releaseLock();
  }
}

function processPosTransaction(token, payload) {
  var sess = requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var items = payload.items || [];
    if (!items.length) return { success: false, message: 'Keranjang kasir masih kosong.' };

    var metode = str_(payload.metodeBayar) || 'Tunai';
    var idPelanggan = str_(payload.idPelanggan) || 'PL000';
    var namaPelanggan = str_(payload.namaPelanggan) || 'Umum';
    var noHP = str_(payload.noHP);
    var idOrderTerkait = str_(payload.idOrderTerkait);
    var priceTier = str_(payload.priceTier) === 'Reseller' ? 'Reseller' : 'Normal';
    var idReseller = str_(payload.idReseller);
    var sumberOrder = idOrderTerkait ? 'Online' : 'Kasir';

    var barangSheet = ss.getSheetByName(SHEET_NAMES.MASTER_BARANG);
    var barangMap = buildBarangMap_(ss);
    var jasaMap = buildJasaMap_(ss);

    var totalPenjualan = 0;
    var totalHPP = 0;
    var detailRows = [];
    var ringkasanParts = [];
    var stockUpdates = [];
    var nowStr = nowDateTimeStr_();

    // Validasi seluruh item dan stok sebelum menulis
    for (var i = 0; i < items.length; i++) {
      var req = items[i];
      var tipe = str_(req.tipe);
      var kode = str_(req.kode);
      var qty = Math.max(1, num_(req.qty));
      var hargaUnit = num_(req.harga);
      var hppUnit = 0;
      var namaItem = str_(req.nama);

      if (tipe === 'Barang') {
        var b = barangMap[kode];
        if (!b) return { success: false, message: 'Barang ' + kode + ' tidak ditemukan.' };
        if (b.stok < qty) {
          return { success: false, message: 'Stok "' + b.nama + '" kurang (tersedia: ' + b.stok + ', diminta: ' + qty + ').' };
        }
        namaItem = b.nama;
        if (priceTier === 'Reseller') {
          hargaUnit = b.hargaReseller > 0 ? b.hargaReseller : b.hargaJual;
        } else {
          hargaUnit = b.hargaJual;
        }
        hppUnit = b.hargaBeli;
        stockUpdates.push({ rowNum: b.rowNum, kode: b.kode, nama: b.nama, qty: qty, prevStok: b.stok, newStok: b.stok - qty });
        b.stok -= qty;
      } else {
        var j = jasaMap[kode];
        if (j) {
          namaItem = j.nama;
          if (priceTier === 'Reseller') {
            hargaUnit = j.hargaReseller > 0 ? j.hargaReseller : j.hargaJual;
          } else {
            hargaUnit = j.hargaJual;
          }
          hppUnit = j.modal;
        } else {
          hppUnit = Math.round(hargaUnit * 0.4);
        }
      }

      var subtotal = qty * hargaUnit;
      var subHpp = qty * hppUnit;
      var subLaba = subtotal - subHpp;
      totalPenjualan += subtotal;
      totalHPP += subHpp;
      ringkasanParts.push(namaItem + ' (' + qty + 'x)');
      detailRows.push([
        '', nowStr, tipe, kode, namaItem, qty, hargaUnit, subHpp, subtotal, subLaba
      ]);
    }

    var bayarDiterima = metode === 'Tunai' ? num_(payload.bayarDiterima) : totalPenjualan;
    if (metode === 'Tunai' && bayarDiterima < totalPenjualan) {
      return { success: false, message: 'Uang pembayaran tunai kurang dari total belanja.' };
    }
    var kembalian = metode === 'Tunai' ? Math.max(0, bayarDiterima - totalPenjualan) : 0;
    var labaKotor = totalPenjualan - totalHPP;

    var salesSheet = ss.getSheetByName(SHEET_NAMES.PENJUALAN);
    var noTransaksi = generateSeqId_(salesSheet, COL.Penjualan.NO_TRANSAKSI, 'PJ', true);
    var ringkasan = ringkasanParts.join(', ');

    // 1. Tulis header Penjualan
    salesSheet.appendRow([
      noTransaksi, nowStr, idPelanggan, namaPelanggan, ringkasan,
      totalPenjualan, totalHPP, labaKotor, metode, bayarDiterima,
      kembalian, sess.nama, sumberOrder, idOrderTerkait
    ]);

    // 2. Tulis DetailPenjualan
    for (var d = 0; d < detailRows.length; d++) {
      detailRows[d][0] = noTransaksi;
    }
    var detailSheet = ss.getSheetByName(SHEET_NAMES.DETAIL_PENJUALAN);
    detailSheet.getRange(detailSheet.getLastRow() + 1, 1, detailRows.length, 10).setValues(detailRows);

    // 3. Kurangi stok MasterBarang & catat RiwayatStok
    for (var s = 0; s < stockUpdates.length; s++) {
      var su = stockUpdates[s];
      barangSheet.getRange(su.rowNum, COL.Barang.STOK_TERKINI + 1).setValue(su.newStok);
      appendStockHistory_(ss, su.kode, su.nama, 'Keluar', su.qty, su.prevStok, su.newStok, noTransaksi, 'Penjualan kasir ' + noTransaksi, sess.nama);
    }

    // 4. Catat Kas Masuk di Keuangan
    appendFinanceRecord_(ss, 'Kas Masuk', 'Penjualan', 'Penjualan ' + noTransaksi + ' (' + namaPelanggan + ')', totalPenjualan, metode, noTransaksi, sess.nama);

    // 5. Update total belanja pelanggan atau mitra reseller
    if (idReseller) {
      var resSheet = ss.getSheetByName(SHEET_NAMES.RESELLER);
      var resRows = getSheetRows_(ss, SHEET_NAMES.RESELLER);
      for (var rs = 0; rs < resRows.length; rs++) {
        if (str_(resRows[rs][COL.Reseller.ID]) === idReseller) {
          var prevResTot = num_(resRows[rs][COL.Reseller.TOTAL_BELANJA]);
          resSheet.getRange(rs + 2, COL.Reseller.TOTAL_BELANJA + 1).setValue(prevResTot + totalPenjualan);
          break;
        }
      }
    } else if (namaPelanggan && namaPelanggan !== 'Umum') {
      idPelanggan = upsertCustomerRecord_(ss, namaPelanggan, noHP, '', 'Perorangan', totalPenjualan);
    }

    // 6. Jika berasal dari OrderPelanggan, tandai Selesai & tautkan NoTransaksi
    if (idOrderTerkait) {
      var ordSheet = ss.getSheetByName(SHEET_NAMES.ORDER_PELANGGAN);
      var ordRows = getSheetRows_(ss, SHEET_NAMES.ORDER_PELANGGAN);
      for (var o = 0; o < ordRows.length; o++) {
        if (str_(ordRows[o][COL.Order.ID_ORDER]) === idOrderTerkait) {
          ordSheet.getRange(o + 2, COL.Order.STATUS + 1).setValue('Selesai');
          ordSheet.getRange(o + 2, COL.Order.NO_TRANSAKSI + 1).setValue(noTransaksi);
          if (!noHP) noHP = str_(ordRows[o][COL.Order.NO_HP]);
          break;
        }
      }
    }

    var receiptItems = [];
    for (var r = 0; r < detailRows.length; r++) {
      receiptItems.push({
        nama: detailRows[r][4],
        qty: detailRows[r][5],
        harga: detailRows[r][6],
        subtotal: detailRows[r][8]
      });
    }

    var receiptObj = {
      noTransaksi: noTransaksi,
      tanggal: nowStr,
      namaPelanggan: namaPelanggan,
      noHP: noHP,
      petugas: sess.nama,
      metodeBayar: metode,
      total: totalPenjualan,
      bayar: bayarDiterima,
      kembalian: kembalian,
      items: receiptItems
    };

    // Buat file Nota PDF resmi di Google Drive (tahan gagal jika izin Drive terbatas)
    try {
      var pdfInfo = buildReceiptPdfFile_(ss, receiptObj);
      receiptObj.pdfUrl = pdfInfo.pdfUrl;
      receiptObj.pdfDownloadUrl = pdfInfo.pdfDownloadUrl;
      receiptObj.pdfBase64 = pdfInfo.pdfBase64;
    } catch (pdfErr) {
      receiptObj.pdfError = pdfErr.message;
    }

    return {
      success: true,
      receipt: receiptObj
    };
  } finally {
    lock.releaseLock();
  }
}

function getSalesPage(token, params) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  params = params || {};
  var search = str_(params.search).toLowerCase();
  var metode = str_(params.metode);
  var dateFrom = str_(params.dateFrom);
  var dateTo = str_(params.dateTo);
  var limit = Math.max(1, Math.min(100, num_(params.limit) || 20));
  var offset = Math.max(0, num_(params.offset));

  var rows = getSheetRows_(ss, SHEET_NAMES.PENJUALAN);
  var list = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var r = rows[i];
    var tglFull = fmtDateTime_(r[COL.Penjualan.TANGGAL]);
    var tgl = tglFull.substring(0, 10);
    if (dateFrom && tgl < dateFrom) continue;
    if (dateTo && tgl > dateTo) continue;
    var mtd = str_(r[COL.Penjualan.METODE]);
    if (metode && metode !== 'Semua' && mtd !== metode) continue;

    var rec = {
      noTransaksi: str_(r[COL.Penjualan.NO_TRANSAKSI]),
      tanggal: tglFull,
      idPelanggan: str_(r[COL.Penjualan.ID_PELANGGAN]),
      namaPelanggan: str_(r[COL.Penjualan.NAMA_PELANGGAN]),
      ringkasan: str_(r[COL.Penjualan.RINGKASAN]),
      total: num_(r[COL.Penjualan.TOTAL]),
      hpp: num_(r[COL.Penjualan.HPP]),
      laba: num_(r[COL.Penjualan.LABA]),
      metode: mtd,
      bayar: num_(r[COL.Penjualan.BAYAR]),
      kembalian: num_(r[COL.Penjualan.KEMBALIAN]),
      petugas: str_(r[COL.Penjualan.PETUGAS]),
      sumber: str_(r[COL.Penjualan.SUMBER])
    };
    if (search) {
      var hay = (rec.noTransaksi + ' ' + rec.namaPelanggan + ' ' + rec.ringkasan).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    list.push(rec);
  }
  return {
    success: true,
    items: list.slice(offset, offset + limit),
    total: list.length,
    hasMore: (offset + limit) < list.length
  };
}

function getSaleReceipt(token, noTransaksi) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  var target = str_(noTransaksi);
  var salesRows = getSheetRows_(ss, SHEET_NAMES.PENJUALAN);
  var header = null;
  for (var i = 0; i < salesRows.length; i++) {
    if (str_(salesRows[i][COL.Penjualan.NO_TRANSAKSI]) === target) {
      var r = salesRows[i];
      header = {
        noTransaksi: target,
        tanggal: fmtDateTime_(r[COL.Penjualan.TANGGAL]),
        namaPelanggan: str_(r[COL.Penjualan.NAMA_PELANGGAN]),
        noHP: '',
        petugas: str_(r[COL.Penjualan.PETUGAS]),
        metodeBayar: str_(r[COL.Penjualan.METODE]),
        total: num_(r[COL.Penjualan.TOTAL]),
        bayar: num_(r[COL.Penjualan.BAYAR]),
        kembalian: num_(r[COL.Penjualan.KEMBALIAN]),
        items: []
      };
      break;
    }
  }
  if (!header) return { success: false, message: 'Transaksi tidak ditemukan.' };

  var detailRows = getSheetRows_(ss, SHEET_NAMES.DETAIL_PENJUALAN);
  for (var d = 0; d < detailRows.length; d++) {
    if (str_(detailRows[d][COL.DetailPenjualan.NO_TRANSAKSI]) === target) {
      header.items.push({
        nama: str_(detailRows[d][COL.DetailPenjualan.NAMA_ITEM]),
        qty: num_(detailRows[d][COL.DetailPenjualan.QTY]),
        harga: num_(detailRows[d][COL.DetailPenjualan.HARGA]),
        subtotal: num_(detailRows[d][COL.DetailPenjualan.SUBTOTAL])
      });
    }
  }

  // Lengkapi No. HP pelanggan dari sheet Pelanggan / Reseller bila ada
  if (!header.noHP && header.namaPelanggan && header.namaPelanggan !== 'Umum') {
    var pelRows = getSheetRows_(ss, SHEET_NAMES.PELANGGAN);
    for (var p = 0; p < pelRows.length; p++) {
      if (str_(pelRows[p][COL.Pelanggan.NAMA]).toLowerCase() === header.namaPelanggan.toLowerCase()) {
        header.noHP = str_(pelRows[p][COL.Pelanggan.NO_HP]);
        break;
      }
    }
    if (!header.noHP) {
      var resRows = getSheetRows_(ss, SHEET_NAMES.RESELLER);
      for (var rs = 0; rs < resRows.length; rs++) {
        if (str_(resRows[rs][COL.Reseller.NAMA]).toLowerCase() === header.namaPelanggan.toLowerCase()) {
          header.noHP = str_(resRows[rs][COL.Reseller.NO_HP]);
          break;
        }
      }
    }
  }
  try {
    var pdfInfo = buildReceiptPdfFile_(ss, header);
    header.pdfUrl = pdfInfo.pdfUrl;
    header.pdfDownloadUrl = pdfInfo.pdfDownloadUrl;
    header.pdfBase64 = pdfInfo.pdfBase64;
  } catch (pdfErr) {
    header.pdfError = pdfErr.message;
  }
  return { success: true, receipt: header };
}

function generateReceiptPdf(token, noTransaksi) {
  requireAdmin_(token);
  var res = getSaleReceipt(token, noTransaksi);
  if (!res.success) return res;
  if (res.receipt && res.receipt.pdfError && !res.receipt.pdfBase64) {
    return { success: false, message: 'Gagal membuat PDF di Drive: ' + res.receipt.pdfError };
  }
  return {
    success: true,
    noTransaksi: res.receipt.noTransaksi,
    pdfUrl: res.receipt.pdfUrl,
    pdfDownloadUrl: res.receipt.pdfDownloadUrl,
    pdfBase64: res.receipt.pdfBase64
  };
}

function buildReceiptPdfFile_(ss, rec) {
  var settings = getSettingsMap_(ss);
  var fmtRp = function (v) {
    var neg = v < 0 ? '-' : '';
    var abs = Math.abs(Math.round(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return neg + 'Rp ' + abs;
  };

  var itemRows = '';
  for (var i = 0; i < rec.items.length; i++) {
    var it = rec.items[i];
    itemRows += '<tr>' +
      '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;">' + (i + 1) + '</td>' +
      '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;">' + escHtml_(it.nama) + '</td>' +
      '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:center;">' + it.qty + '</td>' +
      '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">' + fmtRp(it.harga) + '</td>' +
      '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:bold;">' + fmtRp(it.subtotal) + '</td>' +
    '</tr>';
  }

  var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' +
    'body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:28px;font-size:12px;}' +
    '.box{border:1px solid #cbd5e1;border-radius:10px;padding:20px;}' +
    'h1{margin:0;font-size:20px;color:#059669;}' +
    '.meta{font-size:11px;color:#475569;margin-top:4px;}' +
    'table.items{width:100%;border-collapse:collapse;margin:12px 0;}' +
    'table.items th{background:#059669;color:#fff;padding:8px;text-align:left;font-size:11px;}' +
    '.totals{margin-top:12px;text-align:right;font-size:13px;line-height:1.7;}' +
    '.foot{margin-top:18px;padding-top:10px;border-top:1px dashed #cbd5e1;text-align:center;color:#64748b;font-size:11px;}' +
    '</style></head><body><div class="box">' +
    '<table style="width:100%;border-bottom:2px solid #059669;margin-bottom:14px;"><tr>' +
      '<td style="vertical-align:top;padding-bottom:10px;"><h1>' + escHtml_(settings.NamaToko) + '</h1><div class="meta">' + escHtml_(settings.AlamatToko) + '<br/>Kontak / WA: ' + escHtml_(settings.TeleponWA) + '</div></td>' +
      '<td style="vertical-align:top;text-align:right;padding-bottom:10px;"><strong>NOTA PEMBAYARAN</strong><br/>No: <strong>' + escHtml_(rec.noTransaksi) + '</strong><br/>Tgl: ' + escHtml_(rec.tanggal) + '</td>' +
    '</tr></table>' +
    '<div style="margin-bottom:10px;">Pelanggan: <strong>' + escHtml_(rec.namaPelanggan) + '</strong>' + (rec.noHP ? ' (' + escHtml_(rec.noHP) + ')' : '') + ' &bull; Metode: <strong>' + escHtml_(rec.metodeBayar) + '</strong> &bull; Petugas: ' + escHtml_(rec.petugas) + '</div>' +
    '<table class="items"><thead><tr><th>No</th><th>Barang / Layanan</th><th style="text-align:center;">Qty</th><th style="text-align:right;">Harga</th><th style="text-align:right;">Subtotal</th></tr></thead>' +
    '<tbody>' + itemRows + '</tbody></table>' +
    '<div class="totals">' +
      '<div style="font-size:15px;color:#059669;"><strong>TOTAL BAYAR: ' + fmtRp(rec.total) + '</strong></div>' +
      '<div>Diterima: ' + fmtRp(rec.bayar) + ' &bull; Kembalian: ' + fmtRp(rec.kembalian) + '</div>' +
    '</div>' +
    '<div class="foot">' + escHtml_(settings.CatatanStruk) + '</div>' +
    '</div></body></html>';

  var pdfBlob = Utilities.newBlob(html, 'text/html', 'nota.html').getAs('application/pdf');
  pdfBlob.setName('Nota_' + rec.noTransaksi + '.pdf');

  var rootFolders = DriveApp.getFoldersByName('Tagor Pro Assets');
  var rootFolder = rootFolders.hasNext() ? rootFolders.next() : DriveApp.createFolder('Tagor Pro Assets');
  var subFolders = rootFolder.getFoldersByName('Nota PDF');
  var pdfFolder = subFolders.hasNext() ? subFolders.next() : rootFolder.createFolder('Nota PDF');

  var file = pdfFolder.createFile(pdfBlob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {}

  var fileId = file.getId();
  return {
    pdfUrl: 'https://drive.google.com/file/d/' + fileId + '/view?usp=sharing',
    pdfDownloadUrl: 'https://drive.google.com/uc?export=download&id=' + fileId,
    pdfBase64: Utilities.base64Encode(pdfBlob.getBytes())
  };
}

/* ============================================================================
 * INVENTARIS / STOK & PEMBELIAN
 * ============================================================================ */

function getStockInventoryPage(token, params) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  params = params || {};
  var search = str_(params.search).toLowerCase();
  var jenis = str_(params.jenis);
  var limit = Math.max(1, Math.min(100, num_(params.limit) || 20));
  var offset = Math.max(0, num_(params.offset));

  // Ringkasan status stok semua barang
  var barangRows = getSheetRows_(ss, SHEET_NAMES.MASTER_BARANG);
  var stockItems = [];
  var lowCount = 0;
  for (var i = 0; i < barangRows.length; i++) {
    var b = barangRows[i];
    var stok = num_(b[COL.Barang.STOK_TERKINI]);
    var minStok = num_(b[COL.Barang.STOK_MIN]);
    var stBadge = stok <= 0 ? 'HABIS' : (stok <= minStok ? 'MENIPIS' : 'AMAN');
    if (stok <= minStok) lowCount++;
    stockItems.push({
      kode: str_(b[COL.Barang.KODE]),
      nama: str_(b[COL.Barang.NAMA]),
      kategori: str_(b[COL.Barang.KATEGORI]),
      satuan: str_(b[COL.Barang.SATUAN]),
      stokAwal: num_(b[COL.Barang.STOK_AWAL]),
      stok: stok,
      stokMin: minStok,
      statusStok: stBadge
    });
  }

  // Riwayat mutasi stok (pagination & search backend)
  var histRows = getSheetRows_(ss, SHEET_NAMES.RIWAYAT_STOK);
  var history = [];
  for (var h = histRows.length - 1; h >= 0; h--) {
    var hr = histRows[h];
    var hj = str_(hr[COL.Stok.JENIS]);
    if (jenis && jenis !== 'Semua' && hj !== jenis) continue;
    var rec = {
      idMutasi: str_(hr[COL.Stok.ID_MUTASI]),
      tanggal: fmtDateTime_(hr[COL.Stok.TANGGAL]),
      kodeBarang: str_(hr[COL.Stok.KODE_BARANG]),
      namaBarang: str_(hr[COL.Stok.NAMA_BARANG]),
      jenis: hj,
      qty: num_(hr[COL.Stok.QTY]),
      stokSebelum: num_(hr[COL.Stok.STOK_SEBELUM]),
      stokSesudah: num_(hr[COL.Stok.STOK_SESUDAH]),
      referensi: str_(hr[COL.Stok.REFERENSI]),
      keterangan: str_(hr[COL.Stok.KETERANGAN]),
      petugas: str_(hr[COL.Stok.PETUGAS])
    };
    if (search) {
      var hay = (rec.idMutasi + ' ' + rec.kodeBarang + ' ' + rec.namaBarang + ' ' + rec.referensi + ' ' + rec.keterangan).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    history.push(rec);
  }

  return {
    success: true,
    stockItems: stockItems,
    lowCount: lowCount,
    history: history.slice(offset, offset + limit),
    totalHistory: history.length,
    hasMore: (offset + limit) < history.length
  };
}

function adjustStock(token, payload) {
  var sess = requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var kode = str_(payload.kodeBarang);
    var jenis = str_(payload.jenis); // 'Masuk' | 'Keluar'
    var qty = Math.max(1, num_(payload.qty));
    var ket = str_(payload.keterangan) || ('Mutasi stok manual (' + jenis + ')');

    var sheet = ss.getSheetByName(SHEET_NAMES.MASTER_BARANG);
    var barangMap = buildBarangMap_(ss);
    var b = barangMap[kode];
    if (!b) return { success: false, message: 'Barang tidak ditemukan.' };

    var prevStok = b.stok;
    var newStok = jenis === 'Keluar' ? (prevStok - qty) : (prevStok + qty);
    if (newStok < 0) return { success: false, message: 'Stok keluar melebihi stok tersedia (' + prevStok + ').' };

    sheet.getRange(b.rowNum, COL.Barang.STOK_TERKINI + 1).setValue(newStok);
    appendStockHistory_(ss, b.kode, b.nama, jenis, qty, prevStok, newStok, 'MANUAL', ket, sess.nama);

    return { success: true, newStok: newStok, message: 'Stok ' + b.nama + ' berhasil diperbarui menjadi ' + newStok + '.' };
  } finally {
    lock.releaseLock();
  }
}

function getPurchasesPage(token, params) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  params = params || {};
  var search = str_(params.search).toLowerCase();
  var limit = Math.max(1, Math.min(100, num_(params.limit) || 20));
  var offset = Math.max(0, num_(params.offset));

  var rows = getSheetRows_(ss, SHEET_NAMES.PEMBELIAN);
  var list = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var r = rows[i];
    var rec = {
      noPembelian: str_(r[COL.Pembelian.NO_PEMBELIAN]),
      tanggal: fmtDateTime_(r[COL.Pembelian.TANGGAL]),
      idSupplier: str_(r[COL.Pembelian.ID_SUPPLIER]),
      namaSupplier: str_(r[COL.Pembelian.NAMA_SUPPLIER]),
      kodeBarang: str_(r[COL.Pembelian.KODE_BARANG]),
      namaBarang: str_(r[COL.Pembelian.NAMA_BARANG]),
      qty: num_(r[COL.Pembelian.QTY]),
      hargaBeli: num_(r[COL.Pembelian.HARGA_BELI]),
      total: num_(r[COL.Pembelian.TOTAL]),
      metode: str_(r[COL.Pembelian.METODE]),
      noFaktur: str_(r[COL.Pembelian.NO_FAKTUR]),
      catatan: str_(r[COL.Pembelian.CATATAN])
    };
    if (search) {
      var hay = (rec.noPembelian + ' ' + rec.namaSupplier + ' ' + rec.namaBarang + ' ' + rec.noFaktur).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    list.push(rec);
  }
  return {
    success: true,
    items: list.slice(offset, offset + limit),
    total: list.length,
    hasMore: (offset + limit) < list.length
  };
}

function savePurchase(token, payload) {
  var sess = requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var kodeBarang = str_(payload.kodeBarang);
    var qty = Math.max(1, num_(payload.qty));
    var hargaBeli = Math.max(0, num_(payload.hargaBeli));
    var total = qty * hargaBeli;
    var idSupplier = str_(payload.idSupplier);
    var namaSupplier = str_(payload.namaSupplier) || 'Umum';
    var metode = str_(payload.metodeBayar) || 'Tunai';
    var noFaktur = str_(payload.noFaktur);
    var catatan = str_(payload.catatan);
    var catatKas = payload.catatKas !== false;

    var barangSheet = ss.getSheetByName(SHEET_NAMES.MASTER_BARANG);
    var barangMap = buildBarangMap_(ss);
    var b = barangMap[kodeBarang];
    if (!b) return { success: false, message: 'Pilih barang ATK yang valid.' };

    var pbSheet = ss.getSheetByName(SHEET_NAMES.PEMBELIAN);
    var noPembelian = generateSeqId_(pbSheet, COL.Pembelian.NO_PEMBELIAN, 'PB', true);
    var nowStr = nowDateTimeStr_();

    pbSheet.appendRow([
      noPembelian, nowStr, idSupplier, namaSupplier, b.kode,
      b.nama, qty, hargaBeli, total, metode, noFaktur, catatan
    ]);

    // Tambah stok MasterBarang & update harga beli terbaru
    var prevStok = b.stok;
    var newStok = prevStok + qty;
    barangSheet.getRange(b.rowNum, COL.Barang.STOK_TERKINI + 1).setValue(newStok);
    if (hargaBeli > 0) {
      barangSheet.getRange(b.rowNum, COL.Barang.HARGA_BELI + 1).setValue(hargaBeli);
    }

    appendStockHistory_(ss, b.kode, b.nama, 'Masuk', qty, prevStok, newStok, noPembelian, 'Pembelian dari ' + namaSupplier, sess.nama);

    if (catatKas && total > 0) {
      appendFinanceRecord_(ss, 'Kas Keluar', 'Pembelian Stok', 'Pembelian ' + b.nama + ' (' + qty + ' ' + b.satuan + ')', total, metode, noPembelian, sess.nama);
    }

    return { success: true, noPembelian: noPembelian, message: 'Pembelian ' + noPembelian + ' disimpan & stok bertambah.' };
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * KEUANGAN & BIAYA OPERASIONAL
 * ============================================================================ */

function getFinancePage(token, params) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  params = params || {};
  var search = str_(params.search).toLowerCase();
  var tipe = str_(params.tipe);
  var dateFrom = str_(params.dateFrom);
  var dateTo = str_(params.dateTo);
  var limit = Math.max(1, Math.min(100, num_(params.limit) || 25));
  var offset = Math.max(0, num_(params.offset));

  var kasRows = getSheetRows_(ss, SHEET_NAMES.KEUANGAN);
  var totalKasMasuk = 0;
  var totalKasKeluar = 0;
  var totalModal = 0;
  var list = [];

  for (var i = kasRows.length - 1; i >= 0; i--) {
    var r = kasRows[i];
    var tglFull = fmtDateTime_(r[COL.Keuangan.TANGGAL]);
    var tgl = tglFull.substring(0, 10);
    if (dateFrom && tgl < dateFrom) continue;
    if (dateTo && tgl > dateTo) continue;

    var tp = str_(r[COL.Keuangan.TIPE]);
    var nom = num_(r[COL.Keuangan.NOMINAL]);
    if (tp === 'Kas Masuk') totalKasMasuk += nom;
    else if (tp === 'Kas Keluar') totalKasKeluar += nom;
    else if (tp === 'Modal Usaha') totalModal += nom;

    if (tipe && tipe !== 'Semua' && tp !== tipe) continue;

    var rec = {
      idKas: str_(r[COL.Keuangan.ID_KAS]),
      tanggal: tglFull,
      tipe: tp,
      kategori: str_(r[COL.Keuangan.KATEGORI]),
      keterangan: str_(r[COL.Keuangan.KETERANGAN]),
      nominal: nom,
      metode: str_(r[COL.Keuangan.METODE]),
      referensi: str_(r[COL.Keuangan.REFERENSI]),
      petugas: str_(r[COL.Keuangan.PETUGAS])
    };
    if (search) {
      var hay = (rec.idKas + ' ' + rec.kategori + ' ' + rec.keterangan + ' ' + rec.referensi).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    list.push(rec);
  }

  // Hitung Laba Rugi dari Penjualan & Biaya sesuai filter tanggal
  var salesRows = getSheetRows_(ss, SHEET_NAMES.PENJUALAN);
  var totalPenjualan = 0;
  var totalHPP = 0;
  for (var s = 0; s < salesRows.length; s++) {
    var sTgl = fmtDateOnly_(salesRows[s][COL.Penjualan.TANGGAL]);
    if (dateFrom && sTgl < dateFrom) continue;
    if (dateTo && sTgl > dateTo) continue;
    totalPenjualan += num_(salesRows[s][COL.Penjualan.TOTAL]);
    totalHPP += num_(salesRows[s][COL.Penjualan.HPP]);
  }

  var biayaRows = getSheetRows_(ss, SHEET_NAMES.BIAYA);
  var totalBiayaOps = 0;
  for (var b = 0; b < biayaRows.length; b++) {
    var bTgl = fmtDateOnly_(biayaRows[b][COL.Biaya.TANGGAL]);
    if (dateFrom && bTgl < dateFrom) continue;
    if (dateTo && bTgl > dateTo) continue;
    totalBiayaOps += num_(biayaRows[b][COL.Biaya.JUMLAH]);
  }

  var labaKotor = totalPenjualan - totalHPP;
  var labaBersih = labaKotor - totalBiayaOps;
  var saldoKas = totalModal + totalKasMasuk - totalKasKeluar;

  return {
    success: true,
    summary: {
      totalModal: totalModal,
      totalKasMasuk: totalKasMasuk,
      totalKasKeluar: totalKasKeluar,
      saldoKas: saldoKas,
      totalPenjualan: totalPenjualan,
      totalHPP: totalHPP,
      labaKotor: labaKotor,
      totalBiayaOps: totalBiayaOps,
      labaBersih: labaBersih
    },
    items: list.slice(offset, offset + limit),
    total: list.length,
    hasMore: (offset + limit) < list.length
  };
}

function saveFinanceEntry(token, payload) {
  var sess = requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var tipe = str_(payload.tipe); // 'Kas Masuk' | 'Kas Keluar' | 'Modal Usaha' | 'Biaya Operasional'
    var kategori = str_(payload.kategori) || tipe;
    var keterangan = str_(payload.keterangan);
    var nominal = Math.max(0, num_(payload.nominal));
    var metode = str_(payload.metodeBayar) || 'Tunai';

    if (nominal <= 0 || !keterangan) {
      return { success: false, message: 'Keterangan dan nominal wajib diisi (> 0).' };
    }

    if (tipe === 'Biaya Operasional') {
      var biayaSheet = ss.getSheetByName(SHEET_NAMES.BIAYA);
      var noBiaya = generateSeqId_(biayaSheet, COL.Biaya.NO_BIAYA, 'BY', true);
      biayaSheet.appendRow([noBiaya, nowDateTimeStr_(), kategori, keterangan, nominal, metode, sess.nama]);
      appendFinanceRecord_(ss, 'Kas Keluar', 'Biaya Operasional - ' + kategori, keterangan, nominal, metode, noBiaya, sess.nama);
      return { success: true, id: noBiaya, message: 'Biaya operasional ' + noBiaya + ' dicatat.' };
    } else {
      var idKas = appendFinanceRecord_(ss, tipe, kategori, keterangan, nominal, metode, 'MANUAL', sess.nama);
      return { success: true, id: idKas, message: 'Catatan keuangan ' + idKas + ' tersimpan.' };
    }
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * LAPORAN & EKSPOR PDF NATIVE
 * ============================================================================ */

function getReportData(token, params) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  params = params || {};
  var mode = str_(params.mode) || 'Harian'; // 'Harian' | 'Bulanan' | 'Terlaris' | 'LabaRugi'
  var dateFrom = str_(params.dateFrom);
  var dateTo = str_(params.dateTo);

  var salesRows = getSheetRows_(ss, SHEET_NAMES.PENJUALAN);
  var detailRows = getSheetRows_(ss, SHEET_NAMES.DETAIL_PENJUALAN);
  var biayaRows = getSheetRows_(ss, SHEET_NAMES.BIAYA);

  var rows = [];
  var summary = {};

  if (mode === 'Harian') {
    var byDay = {};
    var sumOmzet = 0;
    var sumLaba = 0;
    var sumTrx = 0;
    for (var i = 0; i < salesRows.length; i++) {
      var r = salesRows[i];
      var d = fmtDateOnly_(r[COL.Penjualan.TANGGAL]);
      if (dateFrom && d < dateFrom) continue;
      if (dateTo && d > dateTo) continue;
      if (!byDay[d]) byDay[d] = { tanggal: d, jumlahTransaksi: 0, omzet: 0, hpp: 0, labaKotor: 0 };
      byDay[d].jumlahTransaksi += 1;
      byDay[d].omzet += num_(r[COL.Penjualan.TOTAL]);
      byDay[d].hpp += num_(r[COL.Penjualan.HPP]);
      byDay[d].labaKotor += num_(r[COL.Penjualan.LABA]);
      sumTrx += 1;
      sumOmzet += num_(r[COL.Penjualan.TOTAL]);
      sumLaba += num_(r[COL.Penjualan.LABA]);
    }
    var keys = Object.keys(byDay).sort().reverse();
    for (var k = 0; k < keys.length; k++) rows.push(byDay[keys[k]]);
    summary = { totalTransaksi: sumTrx, totalOmzet: sumOmzet, totalLabaKotor: sumLaba };
  } else if (mode === 'Bulanan') {
    var byMonth = {};
    var mOmzet = 0;
    var mLaba = 0;
    var mTrx = 0;
    for (var m = 0; m < salesRows.length; m++) {
      var sr = salesRows[m];
      var sd = fmtDateOnly_(sr[COL.Penjualan.TANGGAL]);
      if (dateFrom && sd < dateFrom) continue;
      if (dateTo && sd > dateTo) continue;
      var ym = sd.substring(0, 7);
      if (!byMonth[ym]) byMonth[ym] = { bulan: ym, jumlahTransaksi: 0, omzet: 0, hpp: 0, labaKotor: 0 };
      byMonth[ym].jumlahTransaksi += 1;
      byMonth[ym].omzet += num_(sr[COL.Penjualan.TOTAL]);
      byMonth[ym].hpp += num_(sr[COL.Penjualan.HPP]);
      byMonth[ym].labaKotor += num_(sr[COL.Penjualan.LABA]);
      mTrx += 1;
      mOmzet += num_(sr[COL.Penjualan.TOTAL]);
      mLaba += num_(sr[COL.Penjualan.LABA]);
    }
    var mKeys = Object.keys(byMonth).sort().reverse();
    for (var mk = 0; mk < mKeys.length; mk++) rows.push(byMonth[mKeys[mk]]);
    summary = { totalTransaksi: mTrx, totalOmzet: mOmzet, totalLabaKotor: mLaba };
  } else if (mode === 'Terlaris') {
    var byItem = {};
    for (var di = 0; di < detailRows.length; di++) {
      var dr = detailRows[di];
      var dd = fmtDateOnly_(dr[COL.DetailPenjualan.TANGGAL]);
      if (dateFrom && dd < dateFrom) continue;
      if (dateTo && dd > dateTo) continue;
      var kode = str_(dr[COL.DetailPenjualan.KODE_ITEM]);
      var nama = str_(dr[COL.DetailPenjualan.NAMA_ITEM]);
      var tipe = str_(dr[COL.DetailPenjualan.TIPE]);
      var key = tipe + '|' + kode;
      if (!byItem[key]) byItem[key] = { kode: kode, nama: nama, tipe: tipe, qtyTerjual: 0, omzet: 0, laba: 0 };
      byItem[key].qtyTerjual += num_(dr[COL.DetailPenjualan.QTY]);
      byItem[key].omzet += num_(dr[COL.DetailPenjualan.SUBTOTAL]);
      byItem[key].laba += num_(dr[COL.DetailPenjualan.LABA]);
    }
    for (var ik in byItem) {
      if (byItem.hasOwnProperty(ik)) rows.push(byItem[ik]);
    }
    rows.sort(function (a, b) { return b.qtyTerjual - a.qtyTerjual; });
    summary = { totalVarianTerjual: rows.length };
  } else if (mode === 'LabaRugi') {
    var lrOmzet = 0;
    var lrHPP = 0;
    for (var li = 0; li < salesRows.length; li++) {
      var lrd = fmtDateOnly_(salesRows[li][COL.Penjualan.TANGGAL]);
      if (dateFrom && lrd < dateFrom) continue;
      if (dateTo && lrd > dateTo) continue;
      lrOmzet += num_(salesRows[li][COL.Penjualan.TOTAL]);
      lrHPP += num_(salesRows[li][COL.Penjualan.HPP]);
    }
    var lrBiaya = 0;
    var biayaGroup = {};
    for (var bi = 0; bi < biayaRows.length; bi++) {
      var brd = fmtDateOnly_(biayaRows[bi][COL.Biaya.TANGGAL]);
      if (dateFrom && brd < dateFrom) continue;
      if (dateTo && brd > dateTo) continue;
      var bKat = str_(biayaRows[bi][COL.Biaya.KATEGORI]) || 'Operasional';
      var bJml = num_(biayaRows[bi][COL.Biaya.JUMLAH]);
      lrBiaya += bJml;
      biayaGroup[bKat] = (biayaGroup[bKat] || 0) + bJml;
    }
    var lrKotor = lrOmzet - lrHPP;
    var lrBersih = lrKotor - lrBiaya;
    rows.push({ pos: 'Pendapatan Penjualan (ATK & Jasa)', jenis: 'Pendapatan', nilai: lrOmzet });
    rows.push({ pos: 'Harga Pokok Penjualan / Modal (HPP)', jenis: 'HPP', nilai: -lrHPP });
    rows.push({ pos: 'Laba Kotor', jenis: 'Subtotal', nilai: lrKotor });
    for (var bg in biayaGroup) {
      if (biayaGroup.hasOwnProperty(bg)) {
        rows.push({ pos: 'Biaya Operasional: ' + bg, jenis: 'Beban', nilai: -biayaGroup[bg] });
      }
    }
    rows.push({ pos: 'Total Biaya Operasional', jenis: 'Subtotal', nilai: -lrBiaya });
    rows.push({ pos: 'Laba Bersih', jenis: 'Total', nilai: lrBersih });
    summary = { omzet: lrOmzet, hpp: lrHPP, labaKotor: lrKotor, biayaOperasional: lrBiaya, labaBersih: lrBersih };
  }

  return { success: true, mode: mode, rows: rows, summary: summary };
}

function exportReportPdf(token, params) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  var settings = getSettingsMap_(ss);
  var data = getReportData(token, params);
  var mode = data.mode;
  var dateFrom = str_(params.dateFrom) || 'Semua';
  var dateTo = str_(params.dateTo) || 'Semua';

  var fmtRp = function (v) {
    var neg = v < 0 ? '-' : '';
    var abs = Math.abs(Math.round(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return neg + 'Rp ' + abs;
  };

  var tableHead = '';
  var tableBody = '';
  if (mode === 'Harian') {
    tableHead = '<tr><th>Tanggal</th><th>Transaksi</th><th>Omzet</th><th>HPP</th><th>Laba Kotor</th></tr>';
    for (var i = 0; i < data.rows.length; i++) {
      var r = data.rows[i];
      tableBody += '<tr><td>' + r.tanggal + '</td><td class="num">' + r.jumlahTransaksi + '</td><td class="num">' + fmtRp(r.omzet) + '</td><td class="num">' + fmtRp(r.hpp) + '</td><td class="num">' + fmtRp(r.labaKotor) + '</td></tr>';
    }
  } else if (mode === 'Bulanan') {
    tableHead = '<tr><th>Bulan</th><th>Transaksi</th><th>Omzet</th><th>HPP</th><th>Laba Kotor</th></tr>';
    for (var m = 0; m < data.rows.length; m++) {
      var mr = data.rows[m];
      tableBody += '<tr><td>' + mr.bulan + '</td><td class="num">' + mr.jumlahTransaksi + '</td><td class="num">' + fmtRp(mr.omzet) + '</td><td class="num">' + fmtRp(mr.hpp) + '</td><td class="num">' + fmtRp(mr.labaKotor) + '</td></tr>';
    }
  } else if (mode === 'Terlaris') {
    tableHead = '<tr><th>Kode</th><th>Nama Produk / Jasa</th><th>Tipe</th><th>Qty Terjual</th><th>Omzet</th><th>Laba</th></tr>';
    for (var t = 0; t < data.rows.length; t++) {
      var tr = data.rows[t];
      tableBody += '<tr><td>' + escHtml_(tr.kode) + '</td><td>' + escHtml_(tr.nama) + '</td><td>' + escHtml_(tr.tipe) + '</td><td class="num">' + tr.qtyTerjual + '</td><td class="num">' + fmtRp(tr.omzet) + '</td><td class="num">' + fmtRp(tr.laba) + '</td></tr>';
    }
  } else {
    tableHead = '<tr><th>Pos Keuangan</th><th>Kategori</th><th>Nilai</th></tr>';
    for (var l = 0; l < data.rows.length; l++) {
      var lr = data.rows[l];
      var cls = (lr.jenis === 'Total' || lr.jenis === 'Subtotal') ? ' class="bold"' : '';
      tableBody += '<tr' + cls + '><td>' + escHtml_(lr.pos) + '</td><td>' + escHtml_(lr.jenis) + '</td><td class="num">' + fmtRp(lr.nilai) + '</td></tr>';
    }
  }

  var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' +
    'body{font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#1e293b;margin:24px;}' +
    'h1{margin:0;font-size:18px;color:#059669;}' +
    '.meta{margin:4px 0 16px;color:#475569;font-size:10px;}' +
    'table{width:100%;border-collapse:collapse;margin-top:8px;}' +
    'th{background:#059669;color:#fff;text-align:left;padding:7px 8px;font-size:10px;}' +
    'td{border-bottom:1px solid #e2e8f0;padding:6px 8px;}' +
    '.num{text-align:right;} .bold td{font-weight:bold;background:#f1f5f9;}' +
    '</style></head><body>' +
    '<h1>' + escHtml_(settings.NamaToko) + ' - Laporan ' + escHtml_(mode) + '</h1>' +
    '<div class="meta">' + escHtml_(settings.AlamatToko) + ' | Periode: ' + escHtml_(dateFrom) + ' s/d ' + escHtml_(dateTo) + ' | Dicetak: ' + nowDateTimeStr_() + '</div>' +
    '<table><thead>' + tableHead + '</thead><tbody>' + (tableBody || '<tr><td colspan="6">Tidak ada data pada periode ini.</td></tr>') + '</tbody></table>' +
    '</body></html>';

  var pdfBlob = Utilities.newBlob(html, 'text/html', 'report.html').getAs('application/pdf');
  var filename = 'Laporan_' + mode + '_TagorPro_' + todayDateStr_() + '.pdf';
  return {
    success: true,
    filename: filename,
    base64: Utilities.base64Encode(pdfBlob.getBytes())
  };
}

function escHtml_(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* ============================================================================
 * PELANGGAN, SUPPLIER, PENGATURAN & PENGGUNA
 * ============================================================================ */

function getCustomersPage(token, params) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  params = params || {};
  var search = str_(params.search).toLowerCase();
  var limit = Math.max(1, Math.min(100, num_(params.limit) || 25));
  var offset = Math.max(0, num_(params.offset));

  var rows = getSheetRows_(ss, SHEET_NAMES.PELANGGAN);
  var list = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var r = rows[i];
    var rec = {
      id: str_(r[COL.Pelanggan.ID]),
      nama: str_(r[COL.Pelanggan.NAMA]),
      noHP: str_(r[COL.Pelanggan.NO_HP]),
      alamat: str_(r[COL.Pelanggan.ALAMAT]),
      jenis: str_(r[COL.Pelanggan.JENIS]),
      totalBelanja: num_(r[COL.Pelanggan.TOTAL_BELANJA]),
      terakhirOrder: fmtDateOnly_(r[COL.Pelanggan.TERAKHIR_ORDER])
    };
    if (search) {
      var hay = (rec.id + ' ' + rec.nama + ' ' + rec.noHP + ' ' + rec.jenis).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    list.push(rec);
  }
  return { success: true, items: list.slice(offset, offset + limit), total: list.length, hasMore: (offset + limit) < list.length };
}

function getCustomerHistory(token, idPelanggan, namaPelanggan) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  var salesRows = getSheetRows_(ss, SHEET_NAMES.PENJUALAN);
  var history = [];
  var idP = str_(idPelanggan);
  var nmP = str_(namaPelanggan).toLowerCase();

  for (var i = salesRows.length - 1; i >= 0; i--) {
    var r = salesRows[i];
    if ((idP && str_(r[COL.Penjualan.ID_PELANGGAN]) === idP) || (nmP && str_(r[COL.Penjualan.NAMA_PELANGGAN]).toLowerCase() === nmP)) {
      history.push({
        noTransaksi: str_(r[COL.Penjualan.NO_TRANSAKSI]),
        tanggal: fmtDateTime_(r[COL.Penjualan.TANGGAL]),
        ringkasan: str_(r[COL.Penjualan.RINGKASAN]),
        total: num_(r[COL.Penjualan.TOTAL]),
        metode: str_(r[COL.Penjualan.METODE])
      });
    }
  }
  return { success: true, history: history };
}

function saveCustomer(token, payload) {
  requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var sheet = ss.getSheetByName(SHEET_NAMES.PELANGGAN);
    var nama = str_(payload.nama);
    if (!nama) return { success: false, message: 'Nama pelanggan wajib diisi.' };
    var noHP = str_(payload.noHP);
    var alamat = str_(payload.alamat);
    var jenis = str_(payload.jenis) || 'Perorangan';
    var id = str_(payload.id);

    var rows = getSheetRows_(ss, SHEET_NAMES.PELANGGAN);
    if (payload.isEdit && id) {
      for (var i = 0; i < rows.length; i++) {
        if (str_(rows[i][COL.Pelanggan.ID]) === id) {
          sheet.getRange(i + 2, 1, 1, 5).setValues([[id, nama, noHP, alamat, jenis]]);
          return { success: true, id: id, message: 'Data pelanggan diperbarui.' };
        }
      }
    }
    var newId = generateSeqId_(sheet, COL.Pelanggan.ID, 'PL', false);
    sheet.appendRow([newId, nama, noHP, alamat, jenis, 0, todayDateStr_()]);
    return { success: true, id: newId, message: 'Pelanggan baru ditambahkan.' };
  } finally {
    lock.releaseLock();
  }
}

function deleteCustomer(token, id) {
  requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var sheet = ss.getSheetByName(SHEET_NAMES.PELANGGAN);
    var rows = getSheetRows_(ss, SHEET_NAMES.PELANGGAN);
    for (var i = 0; i < rows.length; i++) {
      if (str_(rows[i][COL.Pelanggan.ID]) === str_(id)) {
        sheet.deleteRow(i + 2);
        return { success: true, message: 'Pelanggan dihapus.' };
      }
    }
    return { success: false, message: 'Pelanggan tidak ditemukan.' };
  } finally {
    lock.releaseLock();
  }
}

function getSuppliersPage(token, params) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  params = params || {};
  var search = str_(params.search).toLowerCase();
  var limit = Math.max(1, Math.min(100, num_(params.limit) || 25));
  var offset = Math.max(0, num_(params.offset));

  var rows = getSheetRows_(ss, SHEET_NAMES.SUPPLIER);
  var list = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var r = rows[i];
    var rec = {
      id: str_(r[COL.Supplier.ID]),
      nama: str_(r[COL.Supplier.NAMA]),
      kontak: str_(r[COL.Supplier.KONTAK]),
      alamat: str_(r[COL.Supplier.ALAMAT]),
      barangDisuplai: str_(r[COL.Supplier.BARANG]),
      catatan: str_(r[COL.Supplier.CATATAN])
    };
    if (search) {
      var hay = (rec.id + ' ' + rec.nama + ' ' + rec.barangDisuplai + ' ' + rec.kontak).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    list.push(rec);
  }
  return { success: true, items: list.slice(offset, offset + limit), total: list.length, hasMore: (offset + limit) < list.length };
}

function saveSupplier(token, payload) {
  requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var sheet = ss.getSheetByName(SHEET_NAMES.SUPPLIER);
    var nama = str_(payload.nama);
    if (!nama) return { success: false, message: 'Nama supplier wajib diisi.' };
    var kontak = str_(payload.kontak);
    var alamat = str_(payload.alamat);
    var barang = str_(payload.barangDisuplai);
    var catatan = str_(payload.catatan);
    var id = str_(payload.id);

    var rows = getSheetRows_(ss, SHEET_NAMES.SUPPLIER);
    if (payload.isEdit && id) {
      for (var i = 0; i < rows.length; i++) {
        if (str_(rows[i][COL.Supplier.ID]) === id) {
          sheet.getRange(i + 2, 1, 1, 6).setValues([[id, nama, kontak, alamat, barang, catatan]]);
          return { success: true, id: id, message: 'Data supplier diperbarui.' };
        }
      }
    }
    var newId = generateSeqId_(sheet, COL.Supplier.ID, 'SP', false);
    sheet.appendRow([newId, nama, kontak, alamat, barang, catatan]);
    return { success: true, id: newId, message: 'Supplier baru ditambahkan.' };
  } finally {
    lock.releaseLock();
  }
}

function deleteSupplier(token, id) {
  requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var sheet = ss.getSheetByName(SHEET_NAMES.SUPPLIER);
    var rows = getSheetRows_(ss, SHEET_NAMES.SUPPLIER);
    for (var i = 0; i < rows.length; i++) {
      if (str_(rows[i][COL.Supplier.ID]) === str_(id)) {
        sheet.deleteRow(i + 2);
        return { success: true, message: 'Supplier dihapus.' };
      }
    }
    return { success: false, message: 'Supplier tidak ditemukan.' };
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * RESELLER & HARGA RESELLER (ADMIN)
 * ============================================================================ */

function getResellersPage(token, params) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  params = params || {};
  var search = str_(params.search).toLowerCase();
  var limit = Math.max(1, Math.min(100, num_(params.limit) || 50));
  var offset = Math.max(0, num_(params.offset));

  var rows = getSheetRows_(ss, SHEET_NAMES.RESELLER);
  var list = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var r = rows[i];
    var rec = {
      id: str_(r[COL.Reseller.ID]),
      nama: str_(r[COL.Reseller.NAMA]),
      noHP: str_(r[COL.Reseller.NO_HP]),
      alamat: str_(r[COL.Reseller.ALAMAT]),
      catatan: str_(r[COL.Reseller.CATATAN]),
      totalBelanja: num_(r[COL.Reseller.TOTAL_BELANJA]),
      status: str_(r[COL.Reseller.STATUS]) || 'Aktif'
    };
    if (search) {
      var hay = (rec.id + ' ' + rec.nama + ' ' + rec.noHP + ' ' + rec.alamat).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    list.push(rec);
  }
  return { success: true, items: list.slice(offset, offset + limit), total: list.length, hasMore: (offset + limit) < list.length };
}

function saveReseller(token, payload) {
  requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var sheet = ss.getSheetByName(SHEET_NAMES.RESELLER);
    var nama = str_(payload.nama);
    if (!nama) return { success: false, message: 'Nama reseller wajib diisi.' };
    var noHP = str_(payload.noHP);
    var alamat = str_(payload.alamat);
    var catatan = str_(payload.catatan);
    var status = str_(payload.status) || 'Aktif';
    var id = str_(payload.id);

    var rows = getSheetRows_(ss, SHEET_NAMES.RESELLER);
    if (payload.isEdit && id) {
      for (var i = 0; i < rows.length; i++) {
        if (str_(rows[i][COL.Reseller.ID]) === id) {
          var prevTotal = num_(rows[i][COL.Reseller.TOTAL_BELANJA]);
          sheet.getRange(i + 2, 1, 1, 7).setValues([[id, nama, noHP, alamat, catatan, prevTotal, status]]);
          return { success: true, id: id, message: 'Data reseller diperbarui.' };
        }
      }
    }
    var newId = generateSeqId_(sheet, COL.Reseller.ID, 'RS', false);
    sheet.appendRow([newId, nama, noHP, alamat, catatan, 0, status]);
    return { success: true, id: newId, message: 'Reseller baru ditambahkan.' };
  } finally {
    lock.releaseLock();
  }
}

function deleteReseller(token, id) {
  requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var sheet = ss.getSheetByName(SHEET_NAMES.RESELLER);
    var rows = getSheetRows_(ss, SHEET_NAMES.RESELLER);
    for (var i = 0; i < rows.length; i++) {
      if (str_(rows[i][COL.Reseller.ID]) === str_(id)) {
        sheet.deleteRow(i + 2);
        return { success: true, message: 'Reseller dihapus.' };
      }
    }
    return { success: false, message: 'Reseller tidak ditemukan.' };
  } finally {
    lock.releaseLock();
  }
}

function updateResellerPrices(token, updates) {
  requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    updates = updates || [];
    if (!updates.length) return { success: false, message: 'Tidak ada perubahan harga untuk disimpan.' };

    var barangSheet = ss.getSheetByName(SHEET_NAMES.MASTER_BARANG);
    var jasaSheet = ss.getSheetByName(SHEET_NAMES.DAFTAR_JASA);
    var barangMap = buildBarangMap_(ss);
    var jasaMap = buildJasaMap_(ss);
    var updatedCount = 0;

    for (var i = 0; i < updates.length; i++) {
      var u = updates[i];
      var hargaRes = Math.max(0, num_(u.hargaReseller));
      var kode = str_(u.kode);
      if (str_(u.tipe) === 'Barang' && barangMap[kode]) {
        barangSheet.getRange(barangMap[kode].rowNum, COL.Barang.HARGA_RESELLER + 1).setValue(hargaRes);
        updatedCount++;
      } else if (str_(u.tipe) === 'Jasa' && jasaMap[kode]) {
        jasaSheet.getRange(jasaMap[kode].rowNum, COL.Jasa.HARGA_RESELLER + 1).setValue(hargaRes);
        updatedCount++;
      }
    }
    return { success: true, updatedCount: updatedCount, message: updatedCount + ' harga reseller berhasil diperbarui.' };
  } finally {
    lock.releaseLock();
  }
}

function saveSettings(token, settingsObj) {
  requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var sheet = ss.getSheetByName(SHEET_NAMES.PENGATURAN);
    var rows = getSheetRows_(ss, SHEET_NAMES.PENGATURAN);
    var rowMap = {};
    for (var i = 0; i < rows.length; i++) {
      rowMap[str_(rows[i][COL.Pengaturan.KUNCI])] = i + 2;
    }

    var keys = ['NamaToko', 'AlamatToko', 'TeleponWA', 'InfoRekening', 'GambarQRIS', 'LogoToko', 'CatatanStruk'];
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k];
      if (settingsObj.hasOwnProperty(key)) {
        if (rowMap[key]) {
          sheet.getRange(rowMap[key], COL.Pengaturan.NILAI + 1).setValue(str_(settingsObj[key]));
        } else {
          sheet.appendRow([key, str_(settingsObj[key]), '']);
        }
      }
    }
    return { success: true, settings: getSettingsMap_(ss), message: 'Pengaturan toko berhasil disimpan.' };
  } finally {
    lock.releaseLock();
  }
}

function getUsersPage(token, params) {
  requireAdmin_(token);
  var ss = ensureDatabaseReady_();
  params = params || {};
  var search = str_(params.search).toLowerCase();
  var rows = getSheetRows_(ss, SHEET_NAMES.PENGGUNA);
  var list = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var rec = {
      id: str_(r[COL.Pengguna.ID]),
      username: str_(r[COL.Pengguna.USERNAME]),
      nama: str_(r[COL.Pengguna.NAMA]),
      role: str_(r[COL.Pengguna.ROLE]),
      noHP: str_(r[COL.Pengguna.NO_HP]),
      status: str_(r[COL.Pengguna.STATUS])
    };
    if (search) {
      var hay = (rec.username + ' ' + rec.nama + ' ' + rec.role + ' ' + rec.noHP).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    list.push(rec);
  }
  return { success: true, items: list, total: list.length };
}

function saveUser(token, payload) {
  requireAdmin_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ensureDatabaseReady_();
    var sheet = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    var username = str_(payload.username).toLowerCase();
    var nama = str_(payload.nama);
    var role = str_(payload.role) === 'Admin' ? 'Admin' : 'Pelanggan';
    var noHP = str_(payload.noHP);
    var status = str_(payload.status) || 'Aktif';
    var password = str_(payload.password);
    var id = str_(payload.id);

    if (!username || !nama) return { success: false, message: 'Username dan nama wajib diisi.' };

    var rows = getSheetRows_(ss, SHEET_NAMES.PENGGUNA);
    if (payload.isEdit && id) {
      for (var i = 0; i < rows.length; i++) {
        if (str_(rows[i][COL.Pengguna.ID]) === id) {
          var finalHash = password ? hashPassword_(password) : str_(rows[i][COL.Pengguna.PASSWORD_HASH]);
          sheet.getRange(i + 2, 1, 1, 7).setValues([[id, username, finalHash, nama, role, noHP, status]]);
          return { success: true, id: id, message: 'Data pengguna diperbarui.' };
        }
      }
      return { success: false, message: 'Pengguna tidak ditemukan.' };
    } else {
      if (!password) return { success: false, message: 'Password wajib diisi untuk akun baru.' };
      for (var j = 0; j < rows.length; j++) {
        if (str_(rows[j][COL.Pengguna.USERNAME]).toLowerCase() === username) {
          return { success: false, message: 'Username sudah ada.' };
        }
      }
      var newId = generateSeqId_(sheet, COL.Pengguna.ID, 'USR', false);
      sheet.appendRow([newId, username, hashPassword_(password), nama, role, noHP, status]);
      return { success: true, id: newId, message: 'Pengguna baru ditambahkan.' };
    }
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * INTERNAL SHEET WRITERS
 * ============================================================================ */

function buildBarangMap_(ss) {
  var rows = getSheetRows_(ss, SHEET_NAMES.MASTER_BARANG);
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var kode = str_(r[COL.Barang.KODE]);
    if (!kode) continue;
    map[kode] = {
      rowNum: i + 2,
      kode: kode,
      nama: str_(r[COL.Barang.NAMA]),
      barcode: str_(r[COL.Barang.BARCODE]),
      satuan: str_(r[COL.Barang.SATUAN]),
      stok: num_(r[COL.Barang.STOK_TERKINI]),
      hargaBeli: num_(r[COL.Barang.HARGA_BELI]),
      hargaJual: num_(r[COL.Barang.HARGA_JUAL]),
      hargaReseller: num_(r[COL.Barang.HARGA_RESELLER])
    };
  }
  return map;
}

function buildJasaMap_(ss) {
  var rows = getSheetRows_(ss, SHEET_NAMES.DAFTAR_JASA);
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var kode = str_(r[COL.Jasa.KODE]);
    if (!kode) continue;
    map[kode] = {
      rowNum: i + 2,
      kode: kode,
      nama: str_(r[COL.Jasa.NAMA]),
      satuan: str_(r[COL.Jasa.SATUAN]),
      hargaJual: num_(r[COL.Jasa.HARGA_JUAL]),
      hargaReseller: num_(r[COL.Jasa.HARGA_RESELLER]),
      modal: num_(r[COL.Jasa.MODAL])
    };
  }
  return map;
}

function appendStockHistory_(ss, kodeBarang, namaBarang, jenis, qty, sebelum, sesudah, ref, ket, petugas) {
  var sheet = ss.getSheetByName(SHEET_NAMES.RIWAYAT_STOK);
  var idMutasi = generateSeqId_(sheet, COL.Stok.ID_MUTASI, 'STK', true);
  sheet.appendRow([
    idMutasi, nowDateTimeStr_(), kodeBarang, namaBarang, jenis,
    qty, sebelum, sesudah, ref, ket, petugas
  ]);
  return idMutasi;
}

function appendFinanceRecord_(ss, tipe, kategori, keterangan, nominal, metode, ref, petugas) {
  var sheet = ss.getSheetByName(SHEET_NAMES.KEUANGAN);
  var idKas = generateSeqId_(sheet, COL.Keuangan.ID_KAS, 'KAS', true);
  sheet.appendRow([
    idKas, nowDateTimeStr_(), tipe, kategori, keterangan,
    nominal, metode, ref, petugas
  ]);
  return idKas;
}

function upsertCustomerRecord_(ss, nama, noHP, alamat, jenis, addBelanja) {
  var sheet = ss.getSheetByName(SHEET_NAMES.PELANGGAN);
  var rows = getSheetRows_(ss, SHEET_NAMES.PELANGGAN);
  var hpClean = str_(noHP);
  var nmLower = str_(nama).toLowerCase();
  var today = todayDateStr_();

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var matchHP = hpClean && str_(r[COL.Pelanggan.NO_HP]) === hpClean;
    var matchName = !hpClean && str_(r[COL.Pelanggan.NAMA]).toLowerCase() === nmLower;
    if (matchHP || matchName) {
      var prevTotal = num_(r[COL.Pelanggan.TOTAL_BELANJA]);
      sheet.getRange(i + 2, COL.Pelanggan.TOTAL_BELANJA + 1).setValue(prevTotal + num_(addBelanja));
      sheet.getRange(i + 2, COL.Pelanggan.TERAKHIR_ORDER + 1).setValue(today);
      return str_(r[COL.Pelanggan.ID]);
    }
  }

  var newId = generateSeqId_(sheet, COL.Pelanggan.ID, 'PL', false);
  sheet.appendRow([newId, str_(nama), hpClean, str_(alamat), jenis || 'Perorangan', num_(addBelanja), today]);
  return newId;
}

