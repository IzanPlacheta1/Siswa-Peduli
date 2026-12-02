const express = require('express');
const path = require('path');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const db = require('./config/database');
require('dotenv').config();

const publicRoutes = require('./routes/publicRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Konfigurasi View Engine EJS & File Statis
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Konfigurasi Session Petugas Liga
app.use(session({
    secret: process.env.SESSION_SECRET || 'mpl_euro_2026_official_secret_key',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 6 }
}));

// Middleware Global untuk Template EJS
app.use(async (req, res, next) => {
    res.locals.official = req.session.official || null;
    try {
        const [sponsors] = await db.query('SELECT * FROM sponsors');
        res.locals.sponsors = sponsors;
    } catch (err) {
        res.locals.sponsors = [];
    }
    next();
});

// Inisialisasi Akun Petugas Default (admin / mpleuro2026)
async function initDefaultOfficial() {
    try {
        const [rows] = await db.query('SELECT COUNT(*) AS count FROM officials');
        if (rows[0].count === 0) {
            const hash = await bcrypt.hash('mpleuro2026', 10);
            await db.query(
                'INSERT INTO officials (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)',
                ['admin', hash, 'Kepala Komite Pertandingan MPL EURO', 'super_admin']
            );
            console.log('[INIT] Akun petugas default dibuat -> user: admin | pass: mpleuro2026');
        }
    } catch (err) {
        console.error('[DB WARNING] Pastikan database mpl_euro_2026 sudah diimpor:', err.message);
    }
}

// Daftarkan Seluruh Rute Publik & Panel Petugas
app.use('/', publicRoutes);
app.use('/admin', adminRoutes);

app.listen(PORT, async () => {
    await initDefaultOfficial();
    console.log(`Portal Resmi MPL EURO Season 2026 aktif di http://localhost:${PORT}`);
});