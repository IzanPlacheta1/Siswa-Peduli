const express = require('express');
const path = require('path');
const fs = require('fs');
const router = express.Router();
const pool = require('../config/db');
const { isAuthenticated } = require('../middlewares/authMiddleware');

router.get('/foto/:pengajuanId', isAuthenticated, async (req, res) => {
  const pengajuanId = parseInt(req.params.pengajuanId, 10);
  const currentUser = req.session.user;

  if (Number.isNaN(pengajuanId)) {
    return res.status(400).send('ID pengajuan tidak valid.');
  }

  try {
    const [rows] = await pool.execute(
      'SELECT user_id, foto FROM pengajuan WHERE id = ?',
      [pengajuanId]
    );

    if (rows.length === 0 || !rows[0].foto) {
      return res.status(404).send('Foto tidak ditemukan.');
    }

    const data = rows[0];

    // Cek izin: hanya petugas atau siswa pemilik pengajuan yang boleh melihat
    const isOwner = currentUser.role === 'siswa' && currentUser.id === data.user_id;
    const isPetugas = currentUser.role === 'petugas';

    if (!isOwner && !isPetugas) {
      return res.status(403).send('Akses ditolak: Kamu tidak berhak mengakses file ini.');
    }

    const filePath = path.join(__dirname, '..', 'uploads', path.basename(data.foto));
    if (!fs.existsSync(filePath)) {
      return res.status(404).send('File fisik foto tidak ditemukan di server.');
    }

    return res.sendFile(filePath);
  } catch (error) {
    console.error('Error akses foto:', error);
    return res.status(500).send('Gagal memuat foto.');
  }
});

module.exports = router;