const express = require('express');
const router = express.Router();
const petugasController = require('../controllers/petugasController');
const { isAuthenticated, isPetugas } = require('../middlewares/authMiddleware');

// Seluruh route petugas dilindungi middleware login & role 'petugas'
router.use(isAuthenticated, isPetugas);

router.get('/dashboard', petugasController.showDashboard);
router.get('/export-excel', petugasController.exportExcel);
router.get('/pengajuan', petugasController.showDaftar);
router.get('/pengajuan/:id', petugasController.showDetail);
router.post('/pengajuan/:id', petugasController.updateDetail);
router.get('/audit-log', petugasController.showAuditLog);

module.exports = router;