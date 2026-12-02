const ExcelJS = require('exceljs');
const pool = require('../config/db');

const VALID_STATUS = [
  'belum_ditinjau',
  'perlu_komunikasi',
  'dirujuk_bk',
  'dalam_pendampingan',
  'selesai'
];

const LABEL_MAP = {
  status: {
    belum_ditinjau: 'Belum Ditinjau',
    perlu_komunikasi: 'Perlu Komunikasi',
    dirujuk_bk: 'Dirujuk BK',
    dalam_pendampingan: 'Dalam Pendampingan',
    selesai: 'Selesai'
  },
  status_tinggal: {
    bersama_orang_tua: 'Bersama orang tua',
    wali_keluarga: 'Wali / keluarga',
    kos: 'Kos / asrama',
    lainnya: 'Lainnya',
    tidak_ingin_menjawab: 'Tidak ingin menjawab'
  },
  kondisi_hunian: {
    layak: 'Layak huni',
    cukup: 'Cukup layak',
    perlu_perbaikan: 'Perlu perbaikan',
    tidak_ingin_menjawab: 'Tidak ingin menjawab'
  },
  kondisi_keluarga: {
    tinggal_dengan_orang_tua: 'Tinggal bersama kedua orang tua',
    salah_satu_orang_tua: 'Tinggal dengan salah satu orang tua',
    wali_keluarga: 'Tinggal bersama wali / keluarga',
    lainnya: 'Lainnya',
    tidak_ingin_menjawab: 'Tidak ingin menjawab'
  },
  aksi: {
    login: 'Masuk ke sistem (Login)',
    lihat: 'Melihat detail pengajuan',
    ubah: 'Memperbarui data / tindak lanjut pengajuan',
    ekspor: 'Mengekspor laporan pengajuan'
  }
};

function formatTanggal(dateObj) {
  if (!dateObj) return { dateOnly: '-', timeOnly: '-', full: '-' };
  const d = new Date(dateObj);
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const tgl = String(d.getDate()).padStart(2, '0');
  const bln = bulan[d.getMonth()];
  const thn = d.getFullYear();
  const jam = String(d.getHours()).padStart(2, '0');
  const mnt = String(d.getMinutes()).padStart(2, '0');

  return {
    dateOnly: `${tgl} ${bln} ${thn}`,
    timeOnly: `${jam}.${mnt} WIB`,
    full: `${tgl} ${bln} ${thn} ${jam}.${mnt} WIB`
  };
}

// 1. Dashboard Petugas
exports.showDashboard = async (req, res) => {
  try {
    // Hitung jumlah pengajuan per status (agregat tanpa nama/alamat)
    const [countRows] = await pool.execute(
      `SELECT status, COUNT(*) AS total 
       FROM pengajuan 
       GROUP BY status`
    );

    const counts = {
      belum_ditinjau: 0,
      perlu_komunikasi: 0,
      dirujuk_bk: 0,
      dalam_pendampingan: 0,
      selesai: 0
    };

    let totalPengajuan = 0;
    countRows.forEach(row => {
      if (counts[row.status] !== undefined) {
        counts[row.status] = Number(row.total);
        totalPengajuan += Number(row.total);
      }
    });

    // Ambil 5 pengajuan terbaru untuk preview cepat di dashboard
    const [recentRows] = await pool.execute(
      `SELECT p.id, p.status, p.updated_at, u.nama, u.kelas
       FROM pengajuan p
       JOIN users u ON p.user_id = u.id
       ORDER BY p.updated_at DESC
       LIMIT 5`
    );

    res.render('petugas/dashboard', {
      activeMenu: 'dashboard',
      user: req.session.user,
      counts,
      totalPengajuan,
      recentRows,
      labelMap: LABEL_MAP,
      todayStr: formatTanggal(new Date()).dateOnly,
      saved: req.query.saved === '1'
    });
  } catch (error) {
    console.error('Error dashboard petugas:', error);
    res.status(500).send('Terjadi kesalahan saat memuat dashboard petugas.');
  }
};

// 2. Ekspor Laporan Rekapitulasi ke Excel (Tanpa Nama & Alamat sesuai Ketentuan)
exports.exportExcel = async (req, res) => {
  const petugasId = req.session.user.id;

  try {
    const [countRows] = await pool.execute(
      `SELECT status, COUNT(*) AS total 
       FROM pengajuan 
       GROUP BY status`
    );

    const counts = {
      belum_ditinjau: 0,
      perlu_komunikasi: 0,
      dirujuk_bk: 0,
      dalam_pendampingan: 0,
      selesai: 0
    };

    let totalSemua = 0;
    countRows.forEach(r => {
      if (counts[r.status] !== undefined) {
        counts[r.status] = Number(r.total);
        totalSemua += Number(r.total);
      }
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Rekap Status Pengajuan');

    sheet.columns = [
      { header: 'No', key: 'no', width: 8 },
      { header: 'Status Pengajuan', key: 'status', width: 30 },
      { header: 'Jumlah Pengajuan', key: 'jumlah', width: 22 },
      { header: 'Persentase', key: 'persen', width: 16 }
    ];

    // Styling Header
    sheet.getRow(1).font = { bold: true };

    VALID_STATUS.forEach((st, idx) => {
      const jml = counts[st];
      const persen = totalSemua > 0 ? `${((jml / totalSemua) * 100).toFixed(1)}%` : '0.0%';
      sheet.addRow({
        no: idx + 1,
        status: LABEL_MAP.status[st],
        jumlah: jml,
        persen
      });
    });

    sheet.addRow({
      no: '',
      status: 'TOTAL PENGAJUAN',
      jumlah: totalSemua,
      persen: totalSemua > 0 ? '100.0%' : '0.0%'
    }).font = { bold: true };

    // Catat aktivitas 'ekspor' ke audit_log
    await pool.execute(
      'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, NULL)',
      [petugasId, 'ekspor']
    );

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Rekap_Pengajuan_Siswa_Peduli.xlsx"'
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error('Error ekspor Excel:', error);
    res.status(500).send('Gagal mengekspor laporan ke Excel.');
  }
};

// 3. Daftar Pengajuan (Pencarian, Filter Status, & Paginasi)
exports.showDaftar = async (req, res) => {
  const search = (req.query.q || '').trim();
  const statusFilter = (req.query.status || '').trim();
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = 10;
  const offset = (page - 1) * limit;

  try {
    const conditions = [];
    const params = [];

    if (search !== '') {
      conditions.push('(u.nama LIKE ? OR u.username LIKE ? OR u.kelas LIKE ?)');
      const keyword = `%${search}%`;
      params.push(keyword, keyword, keyword);
    }

    if (VALID_STATUS.includes(statusFilter)) {
      conditions.push('p.status = ?');
      params.push(statusFilter);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Hitung total baris hasil filter
    const [totalRows] = await pool.execute(
      `SELECT COUNT(*) AS total 
       FROM pengajuan p 
       JOIN users u ON p.user_id = u.id 
       ${whereClause}`,
      params
    );
    const totalItems = Number(totalRows[0].total);
    const totalPages = Math.max(1, Math.ceil(totalItems / limit));

    // Ambil data halaman aktif
    const [rows] = await pool.execute(
      `SELECT p.id, p.status, p.updated_at, u.nama, u.username, u.kelas
       FROM pengajuan p
       JOIN users u ON p.user_id = u.id
       ${whereClause}
       ORDER BY p.updated_at DESC
       LIMIT ? OFFSET ?`,
      [...params, String(limit), String(offset)]
    );

    const formattedList = rows.map(item => ({
      ...item,
      waktu: formatTanggal(item.updated_at)
    }));

    res.render('petugas/daftar', {
      activeMenu: 'daftar',
      user: req.session.user,
      list: formattedList,
      search,
      statusFilter,
      page,
      limit,
      totalItems,
      totalPages,
      labelMap: LABEL_MAP
    });
  } catch (error) {
    console.error('Error daftar pengajuan:', error);
    res.status(500).send('Terjadi kesalahan saat memuat daftar pengajuan.');
  }
};

// 4. Detail Pengajuan Siswa (Mencatat audit_log 'lihat')
exports.showDetail = async (req, res) => {
  const pengajuanId = parseInt(req.params.id, 10);
  const petugasId = req.session.user.id;

  if (Number.isNaN(pengajuanId)) {
    return res.status(400).send('ID pengajuan tidak valid.');
  }

  try {
    const [rows] = await pool.execute(
      `SELECT p.id, p.user_id, p.alamat, p.status_tinggal, p.kondisi_hunian,
              p.kondisi_keluarga, p.kendala, p.foto, p.status, p.pesan_siswa,
              p.catatan_internal, p.updated_at,
              u.nama, u.username, u.kelas
       FROM pengajuan p
       JOIN users u ON p.user_id = u.id
       WHERE p.id = ?`,
      [pengajuanId]
    );

    if (rows.length === 0) {
      return res.status(404).send('Data pengajuan tidak ditemukan.');
    }

    const detail = rows[0];

    // Catat aksi 'lihat' ke audit_log
    await pool.execute(
      'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)',
      [petugasId, 'lihat', pengajuanId]
    );

    res.render('petugas/detail', {
      activeMenu: 'daftar',
      user: req.session.user,
      detail,
      waktu: formatTanggal(detail.updated_at),
      labelMap: LABEL_MAP,
      
    });
  } catch (error) {
    console.error('Error detail pengajuan:', error);
    res.status(500).send('Terjadi kesalahan saat memuat detail pengajuan.');
  }
};

// 5. Simpan Tindak Lanjut Petugas (Mencatat audit_log 'ubah')
exports.updateDetail = async (req, res) => {
  const pengajuanId = parseInt(req.params.id, 10);
  const petugasId = req.session.user.id;
  const { status, pesan_siswa, catatan_internal } = req.body;

  if (Number.isNaN(pengajuanId) || !VALID_STATUS.includes(status)) {
    return res.status(400).send('Data status tindak lanjut tidak valid.');
  }

  const finalPesanSiswa = pesan_siswa && pesan_siswa.trim() !== '' ? pesan_siswa.trim() : null;
  const finalCatatanInternal = catatan_internal && catatan_internal.trim() !== '' ? catatan_internal.trim() : null;

  try {
    const [result] = await pool.execute(
      `UPDATE pengajuan 
       SET status = ?, pesan_siswa = ?, catatan_internal = ?
       WHERE id = ?`,
      [status, finalPesanSiswa, finalCatatanInternal, pengajuanId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).send('Data pengajuan tidak ditemukan.');
    }

    // Catat aksi 'ubah' ke audit_log
    await pool.execute(
      'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)',
      [petugasId, 'ubah', pengajuanId]
    );

    return res.redirect(`/petugas/dashboard?saved=1`);
  } catch (error) {
    console.error('Error update tindak lanjut:', error);
    res.status(500).send('Gagal menyimpan tindak lanjut petugas.');
  }
};

// 6. Halaman Audit Log
exports.showAuditLog = async (req, res) => {
  const filterUser = (req.query.user_id || '').trim();
  const filterAksi = (req.query.aksi || '').trim();
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = 10;
  const offset = (page - 1) * limit;

  const validAksi = ['login', 'lihat', 'ubah', 'ekspor'];

  try {
    const conditions = [];
    const params = [];

    if (filterUser !== '' && !Number.isNaN(parseInt(filterUser, 10))) {
      conditions.push('a.user_id = ?');
      params.push(parseInt(filterUser, 10));
    }

    if (validAksi.includes(filterAksi)) {
      conditions.push('a.aksi = ?');
      params.push(filterAksi);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Daftar user untuk dropdown filter
    const [usersList] = await pool.execute(
      'SELECT id, nama, role FROM users ORDER BY nama ASC'
    );

    // Hitung total log
    const [totalRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM audit_log a ${whereClause}`,
      params
    );
    const totalItems = Number(totalRows[0].total);
    const totalPages = Math.max(1, Math.ceil(totalItems / limit));

    // Ambil data log
    const [logs] = await pool.execute(
      `SELECT a.id, a.aksi, a.pengajuan_id, a.waktu, u.nama, u.role
       FROM audit_log a
       JOIN users u ON a.user_id = u.id
       ${whereClause}
       ORDER BY a.waktu DESC, a.id DESC
       LIMIT ? OFFSET ?`,
      [...params, String(limit), String(offset)]
    );

    const formattedLogs = logs.map(l => ({
      ...l,
      waktuFormatted: formatTanggal(l.waktu)
    }));

    res.render('petugas/audit-log', {
      activeMenu: 'audit',
      user: req.session.user,
      logs: formattedLogs,
      usersList,
      filterUser,
      filterAksi,
      page,
      limit,
      totalItems,
      totalPages,
      labelMap: LABEL_MAP
    });
  } catch (error) {
    console.error('Error audit log:', error);
    res.status(500).send('Terjadi kesalahan saat memuat audit log.');
  }
};