const express = require('express');
const router = express.Router();
const siswaController = require('../controllers/siswaController');
const { isAuthenticated, isSiswa } = require('../middlewares/authMiddleware');
const uploadFoto = require('../middlewares/uploadMiddleware');

// Seluruh route siswa dilindungi middleware login & role 'siswa'
router.use(isAuthenticated, isSiswa);

router.get('/dashboard', siswaController.showDashboard);
router.get('/formulir', siswaController.showFormulir);

// Pasang multer sebelum saveFormulir agar req.body dan req.file terbaca
router.post('/formulir', (req, res, next) => {
  uploadFoto.single('foto')(req, res, (err) => {
    if (err) {
      return res.status(400).send(`Gagal unggah foto: ${err.message}`);
    }
    next();
  });
}, siswaController.saveFormulir);

router.get('/status', siswaController.showStatus);
router.get('/status/:id', siswaController.showStatus);

module.exports = router;