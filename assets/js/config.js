/**
 * HANDOFF NOTES — CONFIG.JS
 * Tujuan: Konfigurasi endpoint API, kolom modul, cache karyawan lokal,
 *         dan seed cadangan jika sheet KARYAWAN belum tersedia.
 */
window.APP_CONFIG = {
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbxG6_QLM5Bg2VNtVswwVDGNQraSlWypw9uSkYpS8WYNvtxG3nrgy1G6xVU_qcyClva_/exec',
  MAX_IMAGE_WIDTH: 1600,
  IMAGE_QUALITY: 0.82,
  STORAGE_KEYS: {
    EMPLOYEES: 'APP_EMPLOYEES_V1',
  },
  DEFAULT_EMPLOYEES: [
    { name: 'Erlan Eriansyah', penempatan: 'WORKSHOP', bagian: 'EL3', status: 'AKTIF', active: true },
    { name: 'Sopyan Nazar', penempatan: 'WORKSHOP', bagian: 'EL1', status: 'AKTIF', active: true },
    { name: 'Catur Pamungkas', penempatan: 'WORKSHOP', bagian: 'EL2', status: 'AKTIF', active: true },
  ],
  COLUMNS: {
    laporan: [
      'TANGGAL PENGERJAAN',
      'NAMA KARYAWAN',
      'BAGIAN',
      'NAMA PROYEK',
      'KODE PROYEK',
      'LAPORAN PEKERJAAN',
      'KENDALA',
    ],
    arsip: [
      'TANGGAL PENGERJAAN',
      'NAMA KARYAWAN',
      'BAGIAN',
      'NAMA PROYEK',
      'KODE PROYEK',
      'KETERANGAN',
      'LINK PHOTO',
    ],
    sn: [
      'TANGGAL PENGERJAAN',
      'NAMA KARYAWAN',
      'BAGIAN',
      'NAMA PROYEK',
      'KODE PROYEK',
      'KETERANGAN',
      'LINK PHOTO',
    ],
  },
};