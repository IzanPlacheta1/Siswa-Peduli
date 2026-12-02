// Memastikan user sudah login (memiliki session aktif)
function isAuthenticated(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  return res.redirect('/login');
}

// Memastikan user yang mengakses memiliki role 'siswa'
function isSiswa(req, res, next) {
  if (req.session && req.session.user && req.session.user.role === 'siswa') {
    return next();
  }
  return res.status(403).send('Akses ditolak: Halaman ini khusus untuk Siswa.');
}

// Memastikan user yang mengakses memiliki role 'petugas'
function isPetugas(req, res, next) {
  if (req.session && req.session.user && req.session.user.role === 'petugas') {
    return next();
  }
  return res.status(403).send('Akses ditolak: Halaman ini khusus untuk Petugas.');
}

// Mencegah user yang sudah login kembali ke halaman login
function redirectIfAuthenticated(req, res, next) {
  if (req.session && req.session.user) {
    if (req.session.user.role === 'petugas') {
      return res.redirect('/petugas/dashboard');
    }
    return res.redirect('/siswa/dashboard');
  }
  return next();
}

module.exports = {
  isAuthenticated,
  isSiswa,
  isPetugas,
  redirectIfAuthenticated
};