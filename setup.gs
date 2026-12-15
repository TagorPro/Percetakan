/**
 * Tagor Pro - Database Setup & Safe Migration (setup.gs)
 * Standar ZettBOT:
 * - Tanpa karakter underscore (_) pada nama tab sheet.
 * - Idempoten & Non-destruktif (tidak menghapus/membersihkan sheet yang sudah ada).
 * - Penambahan kolom baru otomatis ditaruh di posisi paling kanan.
 * - Data contoh awal hanya diisi jika sheet benar-benar kosong (baru dibuat).
 */

var SHEET_NAMES = {
  MASTER_BARANG: 'MasterBarang',
  DAFTAR_JASA: 'DaftarJasa',
  PENJUALAN: 'Penjualan',
  DETAIL_PENJUALAN: 'DetailPenjualan',
  ORDER_PELANGGAN: 'OrderPelanggan',
  PEMBELIAN: 'Pembelian',
  RIWAYAT_STOK: 'RiwayatStok',
  BIAYA: 'Biaya',
  KEUANGAN: 'Keuangan',
  PELANGGAN: 'Pelanggan',
  RESELLER: 'Reseller',
  SUPPLIER: 'Supplier',
  PENGGUNA: 'Pengguna',
  PENGATURAN: 'Pengaturan'
};

var SCHEMA_DEFINITIONS = [
  {
    name: SHEET_NAMES.MASTER_BARANG,
    headers: [
      'KodeBarang', 'NamaBarang', 'Barcode', 'Kategori', 'Satuan',
      'StokAwal', 'StokTerkini', 'StokMinimum', 'HargaBeli', 'HargaJual',
      'Supplier', 'FotoURL', 'Status', 'HargaReseller'
    ],
    seed: [
      ['BRG001', 'Kertas HVS A4 70 gsm', '8991001000011', 'Kertas', 'Rim', 20, 25, 5, 48000, 55000, 'PT Sumber Kertas', '', 'Aktif', 51000],
      ['BRG002', 'Kertas HVS F4 70 gsm', '8991001000028', 'Kertas', 'Rim', 15, 15, 4, 52000, 60000, 'PT Sumber Kertas', '', 'Aktif', 56000],
      ['BRG003', 'Tinta Printer Hitam 100ml', '8991001000035', 'Tinta', 'Botol', 10, 10, 2, 65000, 80000, 'CV Tinta Jaya', '', 'Aktif', 74000],
      ['BRG004', 'Map Plastik Kancing', '8991001000042', 'ATK', 'Pcs', 50, 50, 10, 1500, 3000, 'Toko ATK Makmur', '', 'Aktif', 2500],
      ['BRG005', 'Pulpen Hitam Standard', '8991001000059', 'ATK', 'Pcs', 100, 130, 20, 2000, 3500, 'Toko ATK Makmur', '', 'Aktif', 3000],
      ['BRG006', 'Stapler Kecil No.10', '8991001000066', 'ATK', 'Pcs', 8, 2, 3, 18000, 25000, 'Toko ATK Makmur', '', 'Aktif', 22000],
      ['BRG007', 'Spiral Jilid 10 mm', '8991001000073', 'Jilid', 'Pcs', 40, 40, 10, 1000, 2500, 'CV Jilid Mandiri', '', 'Aktif', 2000],
      ['BRG008', 'Plastik Laminating A4 (Pack)', '8991001000080', 'Jilid', 'Pack', 6, 3, 4, 85000, 110000, 'CV Jilid Mandiri', '', 'Aktif', 100000]
    ]
  },
  {
    name: SHEET_NAMES.DAFTAR_JASA,
    headers: [
      'KodeJasa', 'NamaJasa', 'Kategori', 'Satuan', 'HargaJual',
      'EstimasiModal', 'EstimasiLaba', 'Status', 'HargaReseller'
    ],
    seed: [
      ['JS001', 'Fotocopy Hitam Putih A4/F4', 'Fotocopy', 'Lembar', 300, 100, 200, 'Aktif', 250],
      ['JS002', 'Print Hitam Putih A4', 'Print', 'Lembar', 1000, 400, 600, 'Aktif', 800],
      ['JS003', 'Print Warna A4', 'Print', 'Lembar', 2000, 1200, 800, 'Aktif', 1700],
      ['JS004', 'Laminating A4/F4', 'Jilid & Laminating', 'Lembar', 5000, 2400, 2600, 'Aktif', 4000],
      ['JS005', 'Jilid Spiral Kawat/Plastik', 'Jilid & Laminating', 'Buku', 8000, 3500, 4500, 'Aktif', 6500],
      ['JS006', 'Scan Dokumen PDF/JPG', 'Scan', 'Lembar', 2000, 300, 1700, 'Aktif', 1500],
      ['JS007', 'Cetak Foto 4R/3x4', 'Print', 'Lembar', 5000, 2500, 2500, 'Aktif', 4000]
    ]
  },
  {
    name: SHEET_NAMES.PENJUALAN,
    headers: [
      'NoTransaksi', 'Tanggal', 'IdPelanggan', 'NamaPelanggan', 'RingkasanItem',
      'TotalPenjualan', 'TotalHPP', 'LabaKotor', 'MetodeBayar', 'BayarDiterima',
      'Kembalian', 'Petugas', 'SumberOrder', 'IdOrderTerkait'
    ],
    seedFn: function (todayStr) {
      return [
        ['PJ-' + todayStr.replace(/-/g, '') + '-001', todayStr + ' 09:15:00', 'PL000', 'Umum', 'Fotocopy Hitam Putih A4/F4 (100x)', 30000, 10000, 20000, 'Tunai', 50000, 20000, 'Admin', 'Kasir', ''],
        ['PJ-' + todayStr.replace(/-/g, '') + '-002', todayStr + ' 10:30:00', 'PL001', 'Siti', 'Print Warna A4 (10x)', 20000, 12000, 8000, 'QRIS', 20000, 0, 'Admin', 'Kasir', ''],
        ['PJ-' + todayStr.replace(/-/g, '') + '-003', todayStr + ' 11:45:00', 'PL002', 'Andi', 'Jilid Spiral (2x)', 16000, 7000, 9000, 'Tunai', 20000, 4000, 'Admin', 'Kasir', ''],
        ['PJ-' + todayStr.replace(/-/g, '') + '-004', todayStr + ' 13:10:00', 'PL000', 'Umum', 'Laminating A4/F4 (5x)', 25000, 12000, 13000, 'Transfer', 25000, 0, 'Admin', 'Kasir', '']
      ];
    }
  },
  {
    name: SHEET_NAMES.DETAIL_PENJUALAN,
    headers: [
      'NoTransaksi', 'Tanggal', 'TipeItem', 'KodeItem', 'NamaItem',
      'Qty', 'HargaSatuan', 'HPP', 'Subtotal', 'Laba'
    ],
    seedFn: function (todayStr) {
      var p = todayStr.replace(/-/g, '');
      return [
        ['PJ-' + p + '-001', todayStr + ' 09:15:00', 'Jasa', 'JS001', 'Fotocopy Hitam Putih A4/F4', 100, 300, 10000, 30000, 20000],
        ['PJ-' + p + '-002', todayStr + ' 10:30:00', 'Jasa', 'JS003', 'Print Warna A4', 10, 2000, 12000, 20000, 8000],
        ['PJ-' + p + '-003', todayStr + ' 11:45:00', 'Jasa', 'JS005', 'Jilid Spiral Kawat/Plastik', 2, 8000, 7000, 16000, 9000],
        ['PJ-' + p + '-004', todayStr + ' 13:10:00', 'Jasa', 'JS004', 'Laminating A4/F4', 5, 5000, 12000, 25000, 13000]
      ];
    }
  },
  {
    name: SHEET_NAMES.ORDER_PELANGGAN,
    headers: [
      'IdOrder', 'Tanggal', 'IdPelanggan', 'NamaPelanggan', 'NoHP',
      'ItemsJSON', 'RingkasanItem', 'TotalEstimasi', 'MetodeBayar', 'Catatan',
      'Status', 'NoTransaksi'
    ],
    seedFn: function (todayStr) {
      var p = todayStr.replace(/-/g, '');
      var sampleItems = JSON.stringify([
        { tipe: 'Jasa', kode: 'JS002', nama: 'Print Hitam Putih A4', qty: 15, harga: 1000, hpp: 400 },
        { tipe: 'Barang', kode: 'BRG004', nama: 'Map Plastik Kancing', qty: 2, harga: 3000, hpp: 1500 }
      ]);
      return [
        ['ORD-' + p + '-001', todayStr + ' 14:00:00', 'PL003', 'SD Contoh', '081234567890', sampleItems, 'Print Hitam Putih A4 (15x), Map Plastik Kancing (2x)', 21000, 'QRIS', 'Tolong dirapikan per map', 'Menunggu', '']
      ];
    }
  },
  {
    name: SHEET_NAMES.PEMBELIAN,
    headers: [
      'NoPembelian', 'Tanggal', 'IdSupplier', 'NamaSupplier', 'KodeBarang',
      'NamaBarang', 'Qty', 'HargaBeliSatuan', 'TotalPembelian', 'MetodeBayar',
      'NoFaktur', 'Catatan'
    ],
    seedFn: function (todayStr) {
      var p = todayStr.replace(/-/g, '');
      return [
        ['PB-' + p + '-001', todayStr + ' 08:00:00', 'SP001', 'PT Sumber Kertas', 'BRG001', 'Kertas HVS A4 70 gsm', 5, 48000, 240000, 'Transfer', 'INV-001', 'Restok mingguan'],
        ['PB-' + p + '-002', todayStr + ' 08:20:00', 'SP002', 'Toko ATK Makmur', 'BRG005', 'Pulpen Hitam Standard', 30, 2000, 60000, 'Tunai', 'INV-002', 'Stok etalase']
      ];
    }
  },
  {
    name: SHEET_NAMES.RIWAYAT_STOK,
    headers: [
      'IdMutasi', 'Tanggal', 'KodeBarang', 'NamaBarang', 'Jenis',
      'Qty', 'StokSebelum', 'StokSesudah', 'Referensi', 'Keterangan', 'Petugas'
    ],
    seedFn: function (todayStr) {
      var p = todayStr.replace(/-/g, '');
      return [
        ['STK-' + p + '-001', todayStr + ' 08:00:00', 'BRG001', 'Kertas HVS A4 70 gsm', 'Masuk', 5, 20, 25, 'PB-' + p + '-001', 'Pembelian dari PT Sumber Kertas', 'Admin'],
        ['STK-' + p + '-002', todayStr + ' 08:20:00', 'BRG005', 'Pulpen Hitam Standard', 'Masuk', 30, 100, 130, 'PB-' + p + '-002', 'Pembelian dari Toko ATK Makmur', 'Admin']
      ];
    }
  },
  {
    name: SHEET_NAMES.BIAYA,
    headers: [
      'NoBiaya', 'Tanggal', 'KategoriBiaya', 'Keterangan', 'Jumlah', 'MetodeBayar', 'Petugas'
    ],
    seedFn: function (todayStr) {
      var p = todayStr.replace(/-/g, '');
      return [
        ['BY-' + p + '-001', todayStr + ' 08:30:00', 'Listrik', 'Token listrik toko bulan ini', 250000, 'Tunai', 'Admin'],
        ['BY-' + p + '-002', todayStr + ' 08:35:00', 'Internet', 'WiFi toko bulanan', 150000, 'Transfer', 'Admin'],
        ['BY-' + p + '-003', todayStr + ' 08:40:00', 'Sewa tempat', 'Alokasi sewa kios bulanan', 1000000, 'Transfer', 'Admin']
      ];
    }
  },
  {
    name: SHEET_NAMES.KEUANGAN,
    headers: [
      'IdKas', 'Tanggal', 'Tipe', 'Kategori', 'Keterangan',
      'Nominal', 'MetodeBayar', 'Referensi', 'Petugas'
    ],
    seedFn: function (todayStr) {
      var p = todayStr.replace(/-/g, '');
      return [
        ['KAS-' + p + '-001', todayStr + ' 07:30:00', 'Modal Usaha', 'Modal Awal', 'Modal kas awal pembukaan toko', 5000000, 'Tunai', 'MODAL-AWAL', 'Admin'],
        ['KAS-' + p + '-002', todayStr + ' 09:15:00', 'Kas Masuk', 'Penjualan', 'Transaksi kasir PJ-' + p + '-001', 30000, 'Tunai', 'PJ-' + p + '-001', 'Admin'],
        ['KAS-' + p + '-003', todayStr + ' 10:30:00', 'Kas Masuk', 'Penjualan', 'Transaksi kasir PJ-' + p + '-002', 20000, 'QRIS', 'PJ-' + p + '-002', 'Admin'],
        ['KAS-' + p + '-004', todayStr + ' 08:00:00', 'Kas Keluar', 'Pembelian Stok', 'Pembelian PB-' + p + '-001', 240000, 'Transfer', 'PB-' + p + '-001', 'Admin'],
        ['KAS-' + p + '-005', todayStr + ' 08:30:00', 'Kas Keluar', 'Biaya Operasional', 'Listrik toko', 250000, 'Tunai', 'BY-' + p + '-001', 'Admin']
      ];
    }
  },
  {
    name: SHEET_NAMES.PELANGGAN,
    headers: [
      'IdPelanggan', 'NamaPelanggan', 'NoHP', 'Alamat', 'JenisPelanggan', 'TotalBelanja', 'TerakhirOrder'
    ],
    seedFn: function (todayStr) {
      return [
        ['PL001', 'Siti', '081234560001', 'Jl. Merdeka No. 12', 'Perorangan', 20000, todayStr],
        ['PL002', 'Andi', '081234560002', 'Jl. Sudirman No. 5', 'Perorangan', 16000, todayStr],
        ['PL003', 'SD Contoh', '081234567890', 'Jl. Pendidikan No. 1', 'Instansi', 0, todayStr]
      ];
    }
  },
  {
    name: SHEET_NAMES.SUPPLIER,
    headers: [
      'IdSupplier', 'NamaSupplier', 'Kontak', 'Alamat', 'BarangDisuplai', 'Catatan'
    ],
    seed: [
      ['SP001', 'PT Sumber Kertas', '081122334455', 'Kawasan Industri Blok A2', 'Kertas HVS A4/F4', 'Pemasok utama kertas'],
      ['SP002', 'Toko ATK Makmur', '081122334466', 'Pasar Grosir Lt. 1', 'Pulpen, Map, Stapler, ATK', 'Bisa tempo 7 hari'],
      ['SP003', 'CV Jilid Mandiri', '081122334477', 'Jl. Percetakan No. 88', 'Spiral jilid, Plastik laminating', 'Kirim setiap Senin']
    ]
  },
  {
    name: SHEET_NAMES.RESELLER,
    headers: [
      'IdReseller', 'NamaReseller', 'NoHP', 'Alamat', 'Catatan', 'TotalBelanja', 'Status'
    ],
    seed: [
      ['RS001', 'Toko Fotocopy Cabang Timur', '081299001122', 'Jl. Ahmad Yani No. 20', 'Mitra reseller kertas & ATK', 0, 'Aktif'],
      ['RS002', 'Koperasi Sekolah Harapan', '081299003344', 'Jl. Pelajar No. 8', 'Order rutin mingguan', 0, 'Aktif']
    ]
  },
  {
    name: SHEET_NAMES.PENGGUNA,
    headers: [
      'IdUser', 'Username', 'PasswordHash', 'NamaLengkap', 'Role', 'NoHP', 'Status'
    ],
    seedFn: function () {
      return [
        ['USR001', 'admin', hashPassword_('admin123'), 'Admin Tagor Pro', 'Admin', '081200000001', 'Aktif'],
        ['USR002', 'pelanggan', hashPassword_('123456'), 'Pelanggan Demo', 'Pelanggan', '081234560001', 'Aktif']
      ];
    }
  },
  {
    name: SHEET_NAMES.PENGATURAN,
    headers: ['Kunci', 'Nilai', 'Keterangan'],
    seed: [
      ['NamaToko', 'Tagor Pro Fotocopy & ATK', 'Nama toko yang tampil di header dan struk'],
      ['AlamatToko', 'Jl. Raya Utama No. 45, Indonesia', 'Alamat toko di nota/invoice'],
      ['TeleponWA', '6281234567890', 'Nomor WhatsApp toko (format 628...)'],
      ['InfoRekening', 'BCA 1234567890 a.n. Tagor Pro', 'Rekening bank untuk pembayaran Transfer'],
      ['GambarQRIS', '', 'URL atau link Google Drive gambar QRIS toko'],
      ['LogoToko', '', 'URL atau link Google Drive logo toko (kosong = logo bawaan TagorPro)'],
      ['CatatanStruk', 'Terima kasih telah berbelanja di Tagor Pro!', 'Catatan kaki pada nota kasir']
    ]
  }
];

/**
 * Mengambil atau membuat Spreadsheet utama secara aman (bekerja baik mode container-bound maupun standalone).
 */
function getTagorSpreadsheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) {
    return ss;
  }
  var props = PropertiesService.getScriptProperties();
  var sheetId = props.getProperty('TAGOR_PRO_SPREADSHEET_ID');
  if (sheetId) {
    try {
      return SpreadsheetApp.openById(sheetId);
    } catch (e) {
      // Lanjut buat baru jika ID lama sudah tidak ditemukan
    }
  }
  ss = SpreadsheetApp.create('Tagor Pro Database');
  props.setProperty('TAGOR_PRO_SPREADSHEET_ID', ss.getId());
  return ss;
}

/**
 * Helper hash SHA-256 dengan salt internal agar password tidak tersimpan plaintext.
 */
function hashPassword_(plainText) {
  var raw = 'TAGOR_PRO_SALT_' + String(plainText || '');
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  var hex = [];
  for (var i = 0; i < digest.length; i++) {
    var v = (digest[i] < 0) ? digest[i] + 256 : digest[i];
    var h = v.toString(16);
    hex.push(h.length === 1 ? '0' + h : h);
  }
  return hex.join('');
}

/**
 * Fungsi setupDatabase(): Safe Migration (Idempoten & Non-Destruktif).
 * Jalankan fungsi ini 1x saat deploy pertama, atau setiap kali update skema kolom.
 */
function setupDatabase() {
  var ss = getTagorSpreadsheet_();
  var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  var todayStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  var report = [];

  for (var i = 0; i < SCHEMA_DEFINITIONS.length; i++) {
    var def = SCHEMA_DEFINITIONS[i];
    var sheet = ss.getSheetByName(def.name);
    var isNewSheet = false;

    if (!sheet) {
      sheet = ss.insertSheet(def.name);
      isNewSheet = true;
    }

    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();

    if (lastRow === 0 || lastCol === 0) {
      // Sheet baru atau masih kosong total: pasang header baku
      sheet.getRange(1, 1, 1, def.headers.length).setValues([def.headers]);
      formatHeaderRow_(sheet, def.headers.length);
      isNewSheet = true;
    } else if (lastCol < def.headers.length) {
      // Safe Migration: tambahkan kolom baru di sebelah kanan tanpa menggeser atau menghapus data lama
      var missingHeaders = def.headers.slice(lastCol);
      sheet.getRange(1, lastCol + 1, 1, missingHeaders.length).setValues([missingHeaders]);
      formatHeaderRow_(sheet, def.headers.length);
      report.push(def.name + ': ditambah ' + missingHeaders.length + ' kolom baru');
    }

    // Data dummy HANYA diisikan jika sheet benar-benar kosong (belum punya data baris 2+)
    if (sheet.getLastRow() <= 1) {
      var seedRows = typeof def.seedFn === 'function' ? def.seedFn(todayStr) : (def.seed || []);
      if (seedRows && seedRows.length > 0) {
        sheet.getRange(2, 1, seedRows.length, def.headers.length).setValues(seedRows);
        report.push(def.name + ': ' + (isNewSheet ? 'dibuat' : 'diisi') + ' + ' + seedRows.length + ' data awal');
      } else {
        report.push(def.name + ': header siap');
      }
    } else if (isNewSheet) {
      report.push(def.name + ': siap');
    } else {
      report.push(def.name + ': aman (data eksisting dipertahankan)');
    }
  }

  // Hapus Sheet1 bawaan jika kosong dan sudah ada tab lain
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
    try {
      ss.deleteSheet(defaultSheet);
    } catch (e) {}
  }

  Logger.log('Setup Tagor Pro selesai:\n' + report.join('\n'));
  return {
    success: true,
    spreadsheetUrl: ss.getUrl(),
    details: report
  };
}

function formatHeaderRow_(sheet, numCols) {
  var range = sheet.getRange(1, 1, 1, numCols);
  range.setBackground('#059669');
  range.setFontColor('#FFFFFF');
  range.setFontWeight('bold');
  sheet.setFrozenRows(1);
}

