const bcrypt = require('bcrypt');
const pool = require('../config/db');

// Menampilkan halaman login
exports.showLogin = (req, res) => {
  res.render('login', {
    error: null,
    oldUsername: ''
  });
};

// Memproses login
exports.processLogin = async (req, res) => {
  const { username, password } = req.body;

  // Validasi input kosong di sisi server
  if (!username || !password || username.trim() === '' || password.trim() === '') {
    return res.status(400).render('login', {
      error: 'Username dan password wajib diisi.',
      oldUsername: username || ''
    });
  }

  try {
    // Query menggunakan placeholder (?) dan mengambil kolom yang diperlukan saja
    const [rows] = await pool.execute(
      'SELECT id, nama, username, password, role, kelas FROM users WHERE username = ?',
      [username.trim()]
    );

    if (rows.length === 0) {
      return res.status(401).render('login', {
        error: 'Username atau password yang kamu masukkan salah.',
        oldUsername: username.trim()
      });
    }

    const user = rows[0];

    // Bandingkan password input dengan hash bcrypt di database
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).render('login', {
        error: 'Username atau password yang kamu masukkan salah.',
        oldUsername: username.trim()
      });
    }

    // Simpan identitas user ke session (bukan dari URL atau form)
    req.session.user = {
      id: user.id,
      nama: user.nama,
      username: user.username,
      role: user.role,
      kelas: user.kelas
    };

    // Catat aktivitas login ke tabel audit_log
    await pool.execute(
      'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, NULL)',
      [user.id, 'login']
    );

    // Arahkan sesuai role
    if (user.role === 'petugas') {
      return res.redirect('/petugas/dashboard');
    }
    return res.redirect('/siswa/dashboard');

  } catch (error) {
    console.error('Error saat login:', error);
    return res.status(500).render('login', {
      error: 'Terjadi gangguan pada server. Silakan coba lagi.',
      oldUsername: username.trim()
    });
  }
};

// Memproses logout
exports.logout = (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Error saat logout:', err);
    }
    res.clearCookie('connect.sid');
    return res.redirect('/login');
  });
};

// Menampilkan halaman registrasi siswa
exports.showRegister = (req, res) => {
  res.render('register', {
    error: null,
    oldInput: { nama: '', username: '', kelas: '' }
  });
};

// Memproses registrasi akun siswa baru
exports.processRegister = async (req, res) => {
  const { nama, username, kelas, password, confirm_password } = req.body;

  const cleanNama = (nama || '').trim();
  const cleanUsername = (username || '').trim();
  const cleanKelas = (kelas || '').trim();

  // 1. Validasi kelengkapan input di sisi server
  if (!cleanNama || !cleanUsername || !cleanKelas || !password || !confirm_password) {
    return res.status(400).render('register', {
      error: 'Semua kolom wajib diisi.',
      oldInput: { nama: cleanNama, username: cleanUsername, kelas: cleanKelas }
    });
  }

  if (cleanUsername.length < 4 || /\s/.test(cleanUsername)) {
    return res.status(400).render('register', {
      error: 'Username minimal 4 karakter dan tidak boleh mengandung spasi.',
      oldInput: { nama: cleanNama, username: cleanUsername, kelas: cleanKelas }
    });
  }

  if (password.length < 6) {
    return res.status(400).render('register', {
      error: 'Password minimal harus terdiri dari 6 karakter.',
      oldInput: { nama: cleanNama, username: cleanUsername, kelas: cleanKelas }
    });
  }

  if (password !== confirm_password) {
    return res.status(400).render('register', {
      error: 'Konfirmasi password tidak cocok.',
      oldInput: { nama: cleanNama, username: cleanUsername, kelas: cleanKelas }
    });
  }

  try {
    // 2. Cek apakah username sudah terdaftar (menggunakan placeholder ?)
    const [existing] = await pool.execute(
      'SELECT id FROM users WHERE username = ?',
      [cleanUsername]
    );

    if (existing.length > 0) {
      return res.status(409).render('register', {
        error: 'Username sudah digunakan. Silakan pilih username lain.',
        oldInput: { nama: cleanNama, username: cleanUsername, kelas: cleanKelas }
      });
    }

    // 3. Hash password menggunakan bcrypt
    const hashedPassword = await bcrypt.hash(password, 10);

    // 4. Simpan ke tabel users dengan role dikunci sebagai 'siswa'
    const [result] = await pool.execute(
      'INSERT INTO users (nama, username, password, role, kelas) VALUES (?, ?, ?, ?, ?)',
      [cleanNama, cleanUsername, hashedPassword, 'siswa', cleanKelas]
    );

    // 5. Otomatis login setelah berhasil mendaftar & catat ke audit_log
    req.session.user = {
      id: result.insertId,
      nama: cleanNama,
      username: cleanUsername,
      role: 'siswa',
      kelas: cleanKelas
    };

    await pool.execute(
      'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, NULL)',
      [result.insertId, 'login']
    );

    return res.redirect('/siswa/dashboard');
  } catch (error) {
    console.error('Error saat registrasi:', error);
    return res.status(500).render('register', {
      error: 'Terjadi gangguan pada server saat mendaftar. Silakan coba lagi.',
      oldInput: { nama: cleanNama, username: cleanUsername, kelas: cleanKelas }
    });
  }
};