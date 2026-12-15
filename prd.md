# PRD — Tagor Pro (Sistem Manajemen Toko Fotocopy & ATK)

================================================================================
ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)
================================================================================

## 1. Nama Projek & Problem Statement
- **Nama Aplikasi:** **Tagor Pro**
- **Latar Belakang Masalah:** Operasional toko fotocopy dan alat tulis kantor (ATK) membutuhkan pencatatan yang rapi dan cepat agar tidak terjadi selisih kas, stok habis mendadak, maupun salah hitung laba. Pengelolaan manual di spreadsheet terpisah menyulitkan transaksi cepat di meja kasir, pemantauan stok otomatis, pencatatan pesanan pelanggan, serta pembuatan laporan keuangan dan cetak nota.
- **Solusi:** Membangun aplikasi web **Tagor Pro** berbasis **Google Apps Script + Google Sheets** yang responsif (nyaman di Laptop maupun HP), memiliki tampilan modern terinspirasi antarmuka e-commerce bersih (aksen Emerald Green + Dark Mode), mendukung transaksi kasir ATK & jasa (fotocopy, print BW/warna, scan, laminating, jilid), katalog barcode, order pelanggan dengan notifikasi suara real-time polling, manajemen stok otomatis, keuangan/laba rugi, serta ekspor laporan ke Excel dan PDF.

## 2. Peran Pengguna & Hak Akses
1. **Admin (Pemilik / Pengelola / Kasir Toko):**
   - Wajib login menggunakan Username & Password (diverifikasi di backend sheet `Pengguna`).
   - Memiliki akses penuh ke seluruh 11+ menu: Dashboard Analitik, Katalog Produk (Tambah/Edit/Hapus produk, upload foto ke Google Drive, cetak barcode), Kasir / POS (input transaksi, proses antrean order pelanggan, notifikasi suara order masuk, cetak nota Thermal/A4, kirim struk WA), Inventaris/Stok, Keuangan (Kas Masuk/Keluar, Modal Usaha, Biaya Operasional, Laba Rugi), Laporan (Ekspor Excel & PDF), Pelanggan, Supplier, Pembelian, Pengaturan (Profil toko, QRIS, Rekening, Harga Jasa), dan Pengguna.
   - **Proteksi Khusus:** Hanya Admin dengan sesi login valid yang dapat menambah, mengedit, atau menghapus produk maupun mengubah harga/stok/pengaturan.
2. **Pelanggan:**
   - Dapat langsung mengakses aplikasi web (tanpa wajib login rumit) untuk melihat beranda toko, menelusuri Katalog Produk & Jasa (foto, kategori, harga, ketersediaan stok, barcode), menambahkan barang/jasa ke keranjang, melihat info pembayaran (Tunai / QRIS Toko / Rekening Transfer), dan mengirim Order (cukup mengisi Nama & No. HP atau login opsional akun Pelanggan untuk melihat riwayat transaksi/pesanan).
   - Pesanan yang dikirim pelanggan otomatis masuk ke antrean **Order Masuk** di layar Admin dan memicu **notifikasi suara**.

## 3. Arsitektur & Lingkungan Kerja
- **Platform:** Google Apps Script (Web App) dengan Google Sheets sebagai basis data utama dan Google Drive untuk penyimpanan foto produk.
- **Pola Arsitektur:** **Monolith (3 Berkas Utama)** sesuai pilihan pengguna agar mudah di-copy-paste dan dipasang di editor Apps Script:
  1. `setup.gs`: Inisialisasi sheet, header kolom baku, *Safe Migration* (idempoten, non-destruktif, tanpa karakter underscore `_` pada nama tab), dan data awal bersyarat.
  2. `code.gs`: Backend controller (`doGet`, router API internal, autentikasi & validasi sesi Admin, generator nomor urut otomatis dengan `LockService`, pencarian/filter/pagination backend, kalkulasi stok & keuangan atomik, upload foto Drive, serta generator PDF native).
  3. `index.html`: Antarmuka web tunggal responsif (HTML + CSS + JS terintegrasi) dengan desain Anti-AI (ikon SVG vektor bersih, Light Mode Emerald + Dark Mode Slate), in-memory caching untuk perpindahan menu instan, Web Audio API untuk notifikasi suara, generator barcode CODE128 SVG client-side, cetak struk Thermal 58mm/80mm & Invoice A4, serta ekspor Excel (`.xlsx`).
- **Kendala Teknis & Solusi:**
  - *Pemindaian Barcode di Iframe GAS:* Karena sandbox iframe Google Apps Script membatasi akses kamera live-stream (`getUserMedia`), pemindaian barcode menggunakan **Scanner USB/Bluetooth** (mode keyboard otomatis) atau **input ketik kode** pada kolom scan di Kasir & Katalog, dilengkapi generator & cetak label barcode di menu Produk.
  - *Notifikasi Suara Order Masuk:* Karena GAS tidak menyediakan WebSocket push permanen, layar Admin melakukan polling ringan berkala (setiap 20 detik) ke backend untuk mengecek order berstatus `Menunggu`, lalu membunyikan nada chime jernih via Web Audio API saat ada order baru.

## 4. Alur Kerja Aplikasi
1. **Inisialisasi Awal (Deploy Pertama):** Pengguna menjalankan fungsi `setupDatabase()` di `setup.gs` satu kali untuk membuat 13 tab Google Sheets beserta data contoh awal (selaras dengan template Excel toko fotocopy & ATK).
2. **Akses Pelanggan & Order Mandiri:**
   - Pelanggan membuka URL Web App Tagor Pro -> tampil Beranda Toko & Katalog Produk/Jasa.
   - Pelanggan memilih barang ATK atau jasa (misal Fotocopy / Print Warna / Scan), memilih metode bayar (Tunai / QRIS / Transfer — tampil gambar QRIS / No. Rekening otomatis), mengisi Nama & No. HP, lalu klik **Kirim Order**.
   - Data tersimpan ke sheet `OrderPelanggan` dengan ID `ORD-YYYYMMDD-XXX` dan status `Menunggu`.
3. **Notifikasi & Proses di Kasir (Admin):**
   - Admin login -> layar Admin aktif memantau antrean order. Ketika ada order baru `Menunggu`, muncul banner notifikasi + **bunyi suara notifikasi**.
   - Admin juga bisa melayani pembeli walk-in langsung di menu **Kasir**: scan barcode/pilih produk ATK atau layanan jasa -> masuk keranjang -> pilih Pelanggan (atau Umum) -> pilih pembayaran (Tunai + hitung kembalian otomatis / QRIS / Transfer) -> klik **Proses & Bayar**.
   - Saat transaksi diproses (baik dari Order Pelanggan maupun Kasir langsung):
     - Header tersimpan ke `Penjualan` (`PJ-YYYYMMDD-XXX`), rincian item ke `DetailPenjualan`.
     - Untuk item bertipe **Barang (ATK)**, `StokTerkini` di `MasterBarang` otomatis berkurang dan mutasi tercatat di `RiwayatStok` (`Keluar - Penjualan`).
     - Arus kas masuk otomatis tercatat di `Keuangan`.
     - Modal **Cetak Nota** terbuka dengan pilihan **Struk Thermal (58mm/80mm)** atau **Invoice A4**, plus tombol **Kirim Struk ke WhatsApp**.
4. **Pembelian ATK & Stok Masuk:**
   - Admin mencatat pembelian dari supplier di menu **Pembelian** (`PB-YYYYMMDD-XXX`) -> otomatis menambah `StokTerkini` di `MasterBarang`, mencatat `RiwayatStok` (`Masuk - Pembelian`), dan mencatat kas keluar di `Keuangan`.
5. **Keuangan & Laporan:**
   - Admin mencatat Modal Usaha dan Biaya Operasional (`BY-YYYYMMDD-XXX` di `Biaya` & `Keuangan`).
   - Menu **Laporan** menyajikan ringkasan Harian, Bulanan, Produk Terlaris, dan Laba Rugi (Omzet - HPP - Biaya Operasional) dengan tombol **Ekspor Excel (.xlsx)** dan **Ekspor PDF (.pdf)**.

## 5. Desain Basis Data (Google Sheets — Tanpa Underscore `_`)
Seluruh sheet dibaca di backend menggunakan konstanta pemetaan indeks kolom (`COL`) berbasis posisi kolom (0-based), bukan string nama header.

1. **`MasterBarang`**
   - Kolom: `KodeBarang` (BRG001), `NamaBarang`, `Barcode`, `Kategori` (Kertas/Tinta/ATK/Jilid/Lainnya), `Satuan`, `StokAwal`, `StokTerkini`, `StokMinimum`, `HargaBeli`, `HargaJual`, `Supplier`, `FotoURL`, `Status` (Aktif/Nonaktif)
2. **`DaftarJasa`**
   - Kolom: `KodeJasa` (JS001), `NamaJasa`, `Kategori`, `Satuan` (Lembar/Buku/Paket), `HargaJual`, `EstimasiModal`, `EstimasiLaba`, `Status`
3. **`Penjualan`**
   - Kolom: `NoTransaksi` (PJ-YYYYMMDD-XXX), `Tanggal`, `IdPelanggan`, `NamaPelanggan`, `RingkasanItem`, `TotalPenjualan`, `TotalHPP`, `LabaKotor`, `MetodeBayar` (Tunai/QRIS/Transfer), `BayarDiterima`, `Kembalian`, `Petugas`, `SumberOrder` (Kasir/Online), `IdOrderTerkait`
4. **`DetailPenjualan`**
   - Kolom: `NoTransaksi`, `Tanggal`, `TipeItem` (Barang/Jasa), `KodeItem`, `NamaItem`, `Qty`, `HargaSatuan`, `HPP`, `Subtotal`, `Laba`
5. **`OrderPelanggan`**
   - Kolom: `IdOrder` (ORD-YYYYMMDD-XXX), `Tanggal`, `IdPelanggan`, `NamaPelanggan`, `NoHP`, `ItemsJSON`, `RingkasanItem`, `TotalEstimasi`, `MetodeBayar`, `Catatan`, `Status` (Menunggu/Diproses/Selesai/Batal), `NoTransaksi`
6. **`Pembelian`**
   - Kolom: `NoPembelian` (PB-YYYYMMDD-XXX), `Tanggal`, `IdSupplier`, `NamaSupplier`, `KodeBarang`, `NamaBarang`, `Qty`, `HargaBeliSatuan`, `TotalPembelian`, `MetodeBayar`, `NoFaktur`, `Catatan`
7. **`RiwayatStok`**
   - Kolom: `IdMutasi` (STK-YYYYMMDD-XXX), `Tanggal`, `KodeBarang`, `NamaBarang`, `Jenis` (Masuk/Keluar/Penyesuaian), `Qty`, `StokSebelum`, `StokSesudah`, `Referensi` (NoTransaksi/NoPembelian/Manual), `Keterangan`, `Petugas`
8. **`Biaya`**
   - Kolom: `NoBiaya` (BY-YYYYMMDD-XXX), `Tanggal`, `KategoriBiaya` (Listrik/Internet/Sewa tempat/Gaji/Perawatan mesin/Lainnya), `Keterangan`, `Jumlah`, `MetodeBayar`, `Petugas`
9. **`Keuangan`**
   - Kolom: `IdKas` (KAS-YYYYMMDD-XXX), `Tanggal`, `Tipe` (Kas Masuk/Kas Keluar/Modal Usaha), `Kategori`, `Keterangan`, `Nominal`, `MetodeBayar`, `Referensi`, `Petugas`
10. **`Pelanggan`**
    - Kolom: `IdPelanggan` (PL001), `NamaPelanggan`, `NoHP`, `Alamat`, `JenisPelanggan` (Perorangan/Instansi), `TotalBelanja`, `TerakhirOrder`
11. **`Supplier`**
    - Kolom: `IdSupplier` (SP001), `NamaSupplier`, `Kontak`, `Alamat`, `BarangDisuplai`, `Catatan`
12. **`Pengguna`**
    - Kolom: `IdUser` (USR001), `Username`, `PasswordHash`, `NamaLengkap`, `Role` (Admin/Pelanggan), `NoHP`, `Status` (Aktif/Nonaktif)
13. **`Pengaturan`**
    - Kolom: `Kunci`, `Nilai`, `Keterangan` (NamaToko, AlamatToko, TeleponWA, InfoRekening, GambarQRIS, CatatanStruk, PrefixNota)

## 6. Aturan Validasi & Logika Khusus
- **Penomoran Sekuensial Anti-Tabrakan:** Setiap nomor transaksi (`PJ-YYYYMMDD-XXX`, `ORD-YYYYMMDD-XXX`, `PB-YYYYMMDD-XXX`, `BY-YYYYMMDD-XXX`, `KAS-YYYYMMDD-XXX`, `STK-YYYYMMDD-XXX`) dan kode master (`BRG001`, `JS001`, `PL001`, `SP001`) dihitung di backend dengan memindai angka maksimum `MAX + 1` pada periode aktif di bawah proteksi `LockService.getScriptLock()`.
- **Proteksi Stok & Race Condition:** Transaksi penjualan barang ATK memvalidasi stok mencukupi (atau memberi peringatan bila stok kurang) dan memperbarui stok secara atomik di bawah `LockService`.
- **Hak Akses Admin Terverifikasi:** Setiap endpoint mutasi produk, harga jasa, stok, keuangan, pembelian, pengaturan, dan pengguna memvalidasi token sesi Admin yang aktif di `CacheService` / `PropertiesService`.
- **Pencarian, Filter & Pagination Backend:** Daftar produk, riwayat transaksi, riwayat stok, keuangan, pelanggan, supplier, dan pembelian mendukung parameter `search`, `category`/`filter`, `limit`, dan `offset` langsung dari backend.
- **Caching Client-Side + Tombol Refresh:** Data per menu disimpan di objek cache memori frontend agar perpindahan menu berlangsung instan; tombol **Refresh** di bilah atas membersihkan cache dan menarik data terbaru dari server.
- **Sanitasi & Anti-Syntax Error:** Seluruh input disanitasi sebelum disimpan ke sheet; tidak menggunakan *nested template literals* (backtick bersarang) pada `index.html`.

## 7. Rencana Antarmuka (UI & Navigasi)
- **Desain Visual:** Terinspirasi tampilan bersih pada gambar referensi (latar putih/slate lembut, aksen Emerald Green, kartu produk berfoto 2–4 kolom, list kategori berikon SVG bulat, badge status rapi) + tombol **Dark Mode** di header + tombol **Refresh** di atas.
- **Navigasi Pintar & Responsif:**
  - **Mobile (HP):** Top header ringkas (Logo Tagor Pro, tombol Refresh, toggle Dark Mode, tombol Keranjang/Notifikasi, status Admin/Pelanggan) + **Bottom Navigation Bar** (Beranda, Katalog, Kasir/Order, Stok/Riwayat, Lainnya/Drawer Menu).
  - **Laptop (Desktop):** Sidebar navigasi kiri yang memuat seluruh menu utama dan sub-menu secara rapi + Top bar dengan pencarian cepat, tombol Refresh, toggle Dark Mode, indikator suara notifikasi, dan tombol Login/Profil.
- **Daftar Halaman/Menu (11 Menu):**
  1. `Beranda / Dashboard` (Metrik 2–3 kolom sejajar: Omzet Hari Ini, Total Transaksi, Keuntungan, Stok Menipis; Grafik Penjualan; Antrean Order Masuk; Transaksi Terbaru).
  2. `Katalog Produk & Jasa` (Filter kategori, search + input scan barcode, grid kartu berfoto & harga, modal Detail Produk lengkap dengan Barcode CODE128 & tombol Cetak Barcode; tombol Tambah/Edit/Hapus khusus Admin).
  3. `Kasir / Transaksi` (Mode POS cepat ATK + Jasa Fotocopy/Print/Scan, antrean Order Pelanggan dengan bunyi notifikasi, keranjang belanja, pembayaran Tunai/QRIS/Transfer + kembalian, cetak struk Thermal 58mm/80mm & Invoice A4 + kirim WhatsApp).
  4. `Inventaris / Stok` (Ringkasan stok, peringatan stok minimum, form stok masuk/keluar manual, tabel riwayat mutasi stok responsif).
  5. `Keuangan` (Ringkasan Kas Masuk, Kas Keluar, Modal Usaha, Biaya Operasional, Laporan Laba Rugi, serta form catat transaksi kas/modal/biaya).
  6. `Laporan` (Tab Harian, Bulanan, Produk/Jasa Terlaris, dan Laba Rugi + tombol Ekspor Excel `.xlsx` dan Ekspor PDF `.pdf`).
  7. `Pelanggan` (Database pelanggan + modal Riwayat Transaksi pelanggan).
  8. `Supplier` (Database pemasok ATK).
  9. `Pembelian` (Form pembelian ATK dari supplier yang otomatis menambah stok & mencatat kas keluar).
  10. `Pengaturan` (Profil toko, No. WA, Rekening Bank, QRIS toko, serta manajemen Harga Jasa Fotocopy/Print/Scan).
  11. `Pengguna` (Daftar akun Admin & Pelanggan, tambah/edit/reset password).

## 8. Kriteria Pengujian (User Acceptance Checklist)
- [ ] `setupDatabase()` di `setup.gs` berhasil membuat seluruh 13 tab sheet tanpa karakter `_` dan mengisi data contoh awal tanpa menghapus data yang sudah ada saat dijalankan ulang.
- [ ] Aplikasi terbuka rapi di layar Laptop dan layar HP tanpa teks terpotong atau tabel meluber; Dark Mode dan tombol Refresh di atas berfungsi normal.
- [ ] Pelanggan (tanpa login Admin) tidak melihat tombol edit/hapus produk, dan dapat mengirim order dari Katalog dengan pilihan QRIS/Transfer/Tunai.
- [ ] Layar Admin membunyikan notifikasi suara saat ada order baru masuk, dan Admin dapat memproses order atau transaksi kasir langsung.
- [ ] Transaksi penjualan ATK otomatis mengurangi stok di `MasterBarang`, mencatat `RiwayatStok`, dan mencatat kas masuk di `Keuangan`.
- [ ] Pembelian ATK otomatis menambah stok di `MasterBarang` dan mencatat `RiwayatStok`.
- [ ] Barcode produk tampil & dapat dicetak dari detail produk serta dapat digunakan di pencarian kasir.
- [ ] Cetak Nota tersedia dalam pilihan Thermal (58mm/80mm) dan Invoice A4, serta tombol Kirim WhatsApp berfungsi.
- [ ] Menu Laporan dapat mengekspor file `.xlsx` (Excel) dan `.pdf` (PDF) dengan data sesuai filter tanggal.

================================================================================
ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)
================================================================================

### Status Arsitektur & Lingkungan Aktif
- **Status:** Implementasi Selesai (Siap Deploy ke Google Apps Script).
- **Platform:** Google Apps Script Web App (`Monolith`: [setup.gs](file:///c:/Users/Administrator/Documents/cue/tagor/setup.gs), [code.gs](file:///c:/Users/Administrator/Documents/cue/tagor/code.gs), [index.html](file:///c:/Users/Administrator/Documents/cue/tagor/index.html)) + Google Sheets + Google Drive.
- **Akun Default Awal (di-seed oleh `setup.gs`):** Admin (`admin` / `admin123`), Pelanggan demo (`pelanggan` / `123456`). Segera ubah password di menu Pengguna setelah deploy.

### Skema Kolom Database Terkini (Ringkasan Indeks 0-Based)
- `MasterBarang` (14 kolom: 0=KodeBarang, 1=NamaBarang, 2=Barcode, 3=Kategori, 4=Satuan, 5=StokAwal, 6=StokTerkini, 7=StokMinimum, 8=HargaBeli, 9=HargaJual, 10=Supplier, 11=FotoURL, 12=Status, 13=HargaReseller)
- `DaftarJasa` (9 kolom: 0=KodeJasa, 1=NamaJasa, 2=Kategori, 3=Satuan, 4=HargaJual, 5=EstimasiModal, 6=EstimasiLaba, 7=Status, 8=HargaReseller)
- `Penjualan` (14 kolom: 0=NoTransaksi, 1=Tanggal, 2=IdPelanggan, 3=NamaPelanggan, 4=RingkasanItem, 5=TotalPenjualan, 6=TotalHPP, 7=LabaKotor, 8=MetodeBayar, 9=BayarDiterima, 10=Kembalian, 11=Petugas, 12=SumberOrder, 13=IdOrderTerkait)
- `DetailPenjualan` (10 kolom: 0=NoTransaksi, 1=Tanggal, 2=TipeItem, 3=KodeItem, 4=NamaItem, 5=Qty, 6=HargaSatuan, 7=HPP, 8=Subtotal, 9=Laba)
- `OrderPelanggan` (12 kolom: 0=IdOrder, 1=Tanggal, 2=IdPelanggan, 3=NamaPelanggan, 4=NoHP, 5=ItemsJSON, 6=RingkasanItem, 7=TotalEstimasi, 8=MetodeBayar, 9=Catatan, 10=Status, 11=NoTransaksi)
- `Pembelian` (12 kolom: 0=NoPembelian, 1=Tanggal, 2=IdSupplier, 3=NamaSupplier, 4=KodeBarang, 5=NamaBarang, 6=Qty, 7=HargaBeliSatuan, 8=TotalPembelian, 9=MetodeBayar, 10=NoFaktur, 11=Catatan)
- `RiwayatStok` (11 kolom: 0=IdMutasi, 1=Tanggal, 2=KodeBarang, 3=NamaBarang, 4=Jenis, 5=Qty, 6=StokSebelum, 7=StokSesudah, 8=Referensi, 9=Keterangan, 10=Petugas)
- `Biaya` (7 kolom: 0=NoBiaya, 1=Tanggal, 2=KategoriBiaya, 3=Keterangan, 4=Jumlah, 5=MetodeBayar, 6=Petugas)
- `Keuangan` (9 kolom: 0=IdKas, 1=Tanggal, 2=Tipe, 3=Kategori, 4=Keterangan, 5=Nominal, 6=MetodeBayar, 7=Referensi, 8=Petugas)
- `Pelanggan` (7 kolom: 0=IdPelanggan, 1=NamaPelanggan, 2=NoHP, 3=Alamat, 4=JenisPelanggan, 5=TotalBelanja, 6=TerakhirOrder)
- `Supplier` (6 kolom: 0=IdSupplier, 1=NamaSupplier, 2=Kontak, 3=Alamat, 4=BarangDisuplai, 5=Catatan)
- `Reseller` (7 kolom: 0=IdReseller, 1=NamaReseller, 2=NoHP, 3=Alamat, 4=Catatan, 5=TotalBelanja, 6=Status)
- `Pengguna` (7 kolom: 0=IdUser, 1=Username, 2=PasswordHash, 3=NamaLengkap, 4=Role, 5=NoHP, 6=Status)
- `Pengaturan` (3 kolom: 0=Kunci, 1=Nilai, 2=Keterangan — termasuk NamaToko, AlamatToko, TeleponWA, InfoRekening, GambarQRIS, LogoToko, CatatanStruk)

### Logika Bisnis & Formula Hitung Terkini
- **Subtotal Item:** `Qty * HargaSatuan`
- **HPP Penjualan Item:** `Qty * (HargaBeli Barang atau EstimasiModal Jasa)`
- **Laba Kotor Transaksi:** `TotalPenjualan - TotalHPP`
- **Laba Bersih (Laporan Laba Rugi):** `TotalLabaKotor - TotalBiayaOperasional`
- **Stok Terkini Barang:** `StokTerkini - QtyTerjual` (saat penjualan) dan `StokTerkini + QtyBeli` (saat pembelian/stok masuk); status otomatis `HABIS` jika `<= 0`, `MENIPIS` jika `<= StokMinimum`, dan `AMAN` jika `> StokMinimum`.
- **Aturan Harga Reseller (Mode Admin & Pelanggan):** Mode Pelanggan menampilkan Harga Normal dan badge info Harga Reseller (`HargaReseller`). Pada menu **Pembayaran** mode Pelanggan, tersedia pemilih Jenis Pembeli (`Pelanggan Umum` / `Reseller`): opsi `Reseller` otomatis menghitung keranjang dengan `HargaReseller` (fallback ke `HargaJual` bila `<= 0`) dan menandai order `[RESELLER]` agar Admin dapat memverifikasi saat order masuk. Ketika Admin memproses order tersebut atau transaksi langsung, Admin dapat mengatur Mode Harga (`Normal` / `Reseller`) maupun memilih Mitra Reseller terdaftar.

### Log Pembaruan Resmi
- **v1.0.0 (Implementasi Awal Tagor Pro):** Pembuatan `setup.gs` (Safe Migration 13 sheet tanpa underscore `_`), `code.gs` (API lengkap index-based `COL`, `LockService`, auto-ID sekuensial `PREFIX-YYYYMMDD-XXX`, upload Google Drive, dan ekspor PDF native), serta `index.html` (UI responsif Laptop & HP terinspirasi referensi gambar, Dark Mode, tombol Refresh atas, barcode CODE128 SVG, notifikasi suara Web Audio API, cetak nota Thermal 58/80mm & A4, WhatsApp, serta ekspor Excel `.xlsx`).
- **v1.1.0 (Revisi UI & Fitur Pelanggan/Admin):**
  1. Menu pelanggan `Lacak Pesanan` diubah menjadi **Progres** (`Progres Pesanan Saya`) yang otomatis memuat riwayat pesanan dari perangkat pelanggan (`getCustomerRecentOrders`) beserta progress bar & stepper 3 tahap.
  2. Penambahan **QR Code Menu Toko & Produk** (library `qrcode-generator` SVG + URL `?view=katalog` / `?produk=KODE` via `google.script.url.getLocation`): klik QR langsung membuka katalog produk, scan kamera HP langsung masuk ke menu produk toko, dan tersedia tombol cetak poster QR.
  3. Penambahan tab **Edit Semua Produk** di menu **Pengaturan** Admin (`MasterBarang` & `DaftarJasa`) dengan pencarian cepat, tambah, edit, dan hapus seluruh produk.
  4. Penggantian seluruh label menu `Kasir / POS` menjadi **Pembayaran**.
  5. Pemasangan logo resmi **TagorPRO Digital Printing** sebagai default logo di sidebar, topbar mobile, beranda, dan kop cetak Invoice A4, dilengkapi pengaturan upload/reset `LogoToko` di Pengaturan Admin.
  6. Penampilan kartu **Alamat Toko & Nomor Kontak/WA** (klik langsung ke WhatsApp) di **Beranda Pelanggan** yang tersinkron dengan menu Pengaturan Admin.
- **v1.2.0 (Download & Share QRIS + QR Menu Pelanggan):**
  1. Penambahan endpoint `getPublicImageBase64(imageUrl)` di `code.gs` (whitelist `GambarQRIS`/`LogoToko` di `Pengaturan`) untuk mengambil blob gambar QRIS dari Google Drive secara aman agar terbebas dari blokir CORS saat diunduh/dibagikan.
  2. Penambahan tombol **Download QRIS** dan **Share QRIS** pada panel pembayaran `QRIS` di menu **Pembayaran**, serta tombol **Download PNG** dan **Share** pada **QR Menu Toko & Produk** di Beranda Pelanggan, Detail Produk, dan Pengaturan Admin.
- **v1.3.0 (Menu Reseller & Harga Reseller - Opsi A):**
  1. Penambahan tab sheet `Reseller` (`IdReseller`, `NamaReseller`, `NoHP`, `Alamat`, `Catatan`, `TotalBelanja`, `Status`) dan kolom `HargaReseller` di paling kanan pada `MasterBarang` & `DaftarJasa` via *Safe Migration* di `setup.gs`.
  2. Penambahan API Admin `getResellersPage`, `saveReseller`, `deleteReseller`, `updateResellerPrices`, serta dukungan `priceTier` & `idReseller` pada `processPosTransaction` di `code.gs`.
  3. Penambahan menu **Reseller** di sidebar & drawer Admin (tab **Edit Harga Reseller** + tab **Data Mitra Reseller**), field `Harga Reseller` di Edit Produk & Jasa, tampilan badge **Harga Reseller** di kartu & detail produk Pelanggan, serta sakelar **Mode Harga (`Normal`/`Reseller`)** dan pemilih Mitra Reseller di menu **Pembayaran** Admin.
- **v1.4.0 (Opsi Reseller di Pembayaran Mode Pelanggan):**
  1. Penambahan pemilih **Jenis Pembeli (`Pelanggan Umum` | `Reseller`)** pada panel **Pembayaran & Kirim Order** di mode Pelanggan (`index.html`), yang langsung menyesuaikan harga keranjang serta tampilan harga di daftar produk kiri.
  2. Pembaruan `submitCustomerOrder` di `code.gs` untuk menghitung `HargaReseller` saat `priceTier === 'Reseller'` dan menandai `[RESELLER]` di `OrderPelanggan`, serta sinkronisasi otomatis ke `STATE.priceTier` saat Admin menekan **Proses Pembayaran** (`loadOrderToPos`).
- **v1.5.0 (Nota PDF Otomatis di Drive, Share PDF/PNG, Auto-Buka WA, & Fix Ikon Tombol):**
  1. Penambahan `buildReceiptPdfFile_` & `generateReceiptPdf` di `code.gs`: setiap transaksi kasir otomatis menghasilkan file `Nota_<NoTransaksi>.pdf` di subfolder `Tagor Pro Assets / Nota PDF` (Google Drive) dan mengembalikan `pdfUrl`, `pdfDownloadUrl`, dan `pdfBase64`.
  2. Penambahan checkbox *"Otomatis buka WhatsApp pelanggan setelah bayar"* di panel Pembayaran Admin, serta tombol **Download PDF Nota**, **Share File PDF**, **Download / Share Gambar Nota (PNG)**, dan **Kirim WhatsApp (+Link PDF)** di modal Nota Transaksi.
  3. Perbaikan CSS `.btn svg` (`16px x 16px`) agar ikon tombol `Cetak Nota` tampil proporsional.
- **v1.5.1 (Perbaikan Kirim WA Anti-Popup, Download PDF/PNG, & Layout PDF Nota):**
  1. Pembaruan `buildReceiptPdfFile_` menggunakan layout `<table>` (pengganti `display: flex`) agar PDF Nota Google Apps Script terender rapi, serta pelengkapan `noHP` dan auto-generate PDF pada `getSaleReceipt` untuk riwayat transaksi.
  2. Penggantian tombol WhatsApp menjadi tautan `<a href="https://wa.me/..." target="_blank">` sinkron dengan input nomor WA langsung di modal Nota (bebas blokir pop-up browser) + tampilan status/retry `pdfError` bila izin Drive perlu diaktifkan.
  3. Perbaikan `triggerBlobDownload` (memasang `<a download>` ke `document.body`) dan fallback download otomatis saat `navigator.share` dibatasi iframe Apps Script.

