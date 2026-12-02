const pool = require('../config/db');

// Daftar nilai ENUM yang valid sesuai skema.sql
const VALID_STATUS_TINGGAL = [
  'bersama_orang_tua',
  'wali_keluarga',
  'kos',
  'lainnya',
  'tidak_ingin_menjawab'
];

const VALID_KONDISI_HUNIAN = [
  'layak',
  'cukup',
  'perlu_perbaikan',
  'tidak_ingin_menjawab'
];

const VALID_KONDISI_KELUARGA = [
  'tinggal_dengan_orang_tua',
  'salah_satu_orang_tua',
  'wali_keluarga',
  'lainnya',
  'tidak_ingin_menjawab'
];

// Metadata tahapan status untuk tampilan Dashboard & Stepper Status
const STATUS_META = {
  belum_ditinjau: {
    label: 'Belum Ditinjau',
    step: 1,
    percent: 20,
    shortDesc: 'Menunggu peninjauan petugas',
    stepDesc: 'Formulir berhasil diterima.'
  },
  perlu_komunikasi: {
    label: 'Perlu Komunikasi',
    step: 2,
    percent: 40,
    shortDesc: 'Petugas ingin menghubungimu',
    stepDesc: 'Petugas ingin memahami kondisimu.'
  },
  dirujuk_bk: {
    label: 'Dirujuk BK',
    step: 3,
    percent: 60,
    shortDesc: 'Pendampingan bersama Guru BK',
    stepDesc: 'Rujukan bila dukungan BK diperlukan.'
  },
  dalam_pendampingan: {
    label: 'Dalam Pendampingan',
    step: 4,
    percent: 80,
    shortDesc: 'Sedang dalam proses pendampingan',
    stepDesc: 'Pendampingan berlangsung sesuai kebutuhan.'
  },
  selesai: {
    label: 'Selesai',
    step: 5,
    percent: 100,
    shortDesc: 'Tindak lanjut telah selesai',
    stepDesc: 'Dukungan dan tindak lanjut selesai.'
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
    full: `${tgl} ${bln} ${thn}, ${jam}.${mnt} WIB`
  };
}

// 1. Halaman Dashboard Siswa
exports.showDashboard = async (req, res) => {
  const userId = req.session.user.id;

  try {
    const [rows] = await pool.execute(
      `SELECT id, status, updated_at 
       FROM pengajuan 
       WHERE user_id = ?`,
      [userId]
    );

    const pengajuan = rows[0] || null;
    const statusInfo = pengajuan ? STATUS_META[pengajuan.status] : null;
    const waktuInfo = pengajuan ? formatTanggal(pengajuan.updated_at) : null;

    res.render('siswa/dashboard', {
      activeMenu: 'dashboard',
      user: req.session.user,
      pengajuan,
      statusInfo,
      waktuInfo
    });
  } catch (error) {
    console.error('Error dashboard siswa:', error);
    res.status(500).send('Terjadi kesalahan saat memuat dashboard siswa.');
  }
};

// 2. Halaman Formulir Kondisi Siswa (Isi / Ubah)
exports.showFormulir = async (req, res) => {
  const userId = req.session.user.id;

  try {
    const [rows] = await pool.execute(
      `SELECT id, alamat, status_tinggal, kondisi_hunian, kondisi_keluarga, kendala, foto 
       FROM pengajuan 
       WHERE user_id = ?`,
      [userId]
    );

    res.render('siswa/formulir', {
      activeMenu: 'formulir',
      user: req.session.user,
      pengajuan: rows[0] || null,
      errors: [],
      success: req.query.saved === '1'
    });
  } catch (error) {
    console.error('Error tampil formulir:', error);
    res.status(500).send('Terjadi kesalahan saat memuat formulir.');
  }
};

// 3. Proses Simpan / Perbarui Formulir (Validasi Server + Foto)
exports.saveFormulir = async (req, res) => {
  const userId = req.session.user.id;
  const {
    alamat,
    status_tinggal,
    kondisi_hunian,
    tidak_jawab_hunian,
    kondisi_keluarga,
    tidak_jawab_keluarga,
    kendala,
    tidak_jawab_kendala
  } = req.body || {};

  const uploadedFoto = req.file ? req.file.filename : null;

  // Normalisasi nilai jika siswa mencentang "Tidak ingin menjawab"
  const finalStatusTinggal = (status_tinggal || '').trim();
  const finalKondisiHunian = tidak_jawab_hunian === 'on'
    ? 'tidak_ingin_menjawab'
    : (kondisi_hunian || '').trim();
  const finalKondisiKeluarga = tidak_jawab_keluarga === 'on'
    ? 'tidak_ingin_menjawab'
    : (kondisi_keluarga || '').trim();
  const finalKendala = tidak_jawab_kendala === 'on'
    ? null
    : (kendala && kendala.trim() !== '' ? kendala.trim() : null);
  const finalAlamat = (alamat || '').trim();

  // Validasi sisi server
  const errors = [];
  if (!finalAlamat || finalAlamat.length < 5) {
    errors.push('Alamat lengkap wajib diisi minimal 5 karakter.');
  }
  if (!VALID_STATUS_TINGGAL.includes(finalStatusTinggal)) {
    errors.push('Pilihan status tinggal tidak valid.');
  }
  if (!VALID_KONDISI_HUNIAN.includes(finalKondisiHunian)) {
    errors.push('Pilihan kondisi hunian tidak valid.');
  }
  if (!VALID_KONDISI_KELUARGA.includes(finalKondisiKeluarga)) {
    errors.push('Pilihan kondisi keluarga tidak valid.');
  }

  if (errors.length > 0) {
    return res.status(400).render('siswa/formulir', {
      activeMenu: 'formulir',
      user: req.session.user,
      pengajuan: {
        alamat: finalAlamat,
        status_tinggal: finalStatusTinggal,
        kondisi_hunian: finalKondisiHunian,
        kondisi_keluarga: finalKondisiKeluarga,
        kendala: finalKendala,
        foto: uploadedFoto
      },
      errors,
      success: false
    });
  }

  try {
    const [existing] = await pool.execute(
      'SELECT id FROM pengajuan WHERE user_id = ?',
      [userId]
    );

    let pengajuanId;

    if (existing.length > 0) {
      pengajuanId = existing[0].id;
      await pool.execute(
        `UPDATE pengajuan 
         SET alamat = ?, status_tinggal = ?, kondisi_hunian = ?, kondisi_keluarga = ?, 
             kendala = ?, foto = COALESCE(?, foto)
         WHERE user_id = ?`,
        [finalAlamat, finalStatusTinggal, finalKondisiHunian, finalKondisiKeluarga, finalKendala, uploadedFoto, userId]
      );
    } else {
      const [result] = await pool.execute(
        `INSERT INTO pengajuan (user_id, alamat, status_tinggal, kondisi_hunian, kondisi_keluarga, kendala, foto)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, finalAlamat, finalStatusTinggal, finalKondisiHunian, finalKondisiKeluarga, finalKendala, uploadedFoto]
      );
      pengajuanId = result.insertId;
    }

    await pool.execute(
      'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)',
      [userId, 'ubah', pengajuanId]
    );

    return res.redirect('/siswa/status?saved=1');
  } catch (error) {
    console.error('Error simpan formulir:', error);
    return res.status(500).render('siswa/formulir', {
      activeMenu: 'formulir',
      user: req.session.user,
      pengajuan: {
        alamat: finalAlamat,
        status_tinggal: finalStatusTinggal,
        kondisi_hunian: finalKondisiHunian,
        kondisi_keluarga: finalKondisiKeluarga,
        kendala: finalKendala,
        foto: uploadedFoto
      },
      errors: ['Terjadi gangguan saat menyimpan data. Silakan coba lagi.'],
      success: false
    });
  }
};

// 4. Halaman Status Pengajuan & Pesan Tindak Lanjut
exports.showStatus = async (req, res) => {
  const userId = req.session.user.id;

  try {
    // Pengujian Keamanan: Jika ada parameter :id di URL, pastikan milik siswa sendiri
    if (req.params.id) {
      const requestedId = parseInt(req.params.id, 10);
      const [checkOwner] = await pool.execute(
        'SELECT id FROM pengajuan WHERE id = ? AND user_id = ?',
        [requestedId, userId]
      );
      if (checkOwner.length === 0) {
        return res.status(403).send('Akses ditolak: Kamu tidak memiliki izin melihat pengajuan siswa lain.');
      }
    }

    // Ambil HANYA kolom yang diizinkan untuk siswa (TANPA catatan_internal)
    const [rows] = await pool.execute(
      `SELECT id, status, pesan_siswa, updated_at 
       FROM pengajuan 
       WHERE user_id = ?`,
      [userId]
    );

    const pengajuan = rows[0] || null;
    const statusInfo = pengajuan ? STATUS_META[pengajuan.status] : null;
    const waktuInfo = pengajuan ? formatTanggal(pengajuan.updated_at) : null;

    if (pengajuan) {
      await pool.execute(
        'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)',
        [userId, 'lihat', pengajuan.id]
      );
    }

    res.render('siswa/status', {
      activeMenu: 'status',
      user: req.session.user,
      pengajuan,
      statusInfo,
      waktuInfo,
      statusMeta: STATUS_META,
      saved: req.query.saved === '1'
    });
  } catch (error) {
    console.error('Error status siswa:', error);
    res.status(500).send('Terjadi kesalahan saat memuat status pengajuan.');
  }
};