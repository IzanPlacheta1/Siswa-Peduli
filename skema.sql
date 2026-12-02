-- ==========================================================
-- SKEMA DATABASE: Aplikasi Pendataan Kondisi dan Dukungan Siswa
-- ==========================================================

DROP DATABASE IF EXISTS db_pendataan_siswa;
CREATE DATABASE db_pendataan_siswa 
  CHARACTER SET utf8mb4 
  COLLATE utf8mb4_unicode_ci;

USE db_pendataan_siswa;

-- ----------------------------------------------------------
-- 1. Tabel users
-- Menyimpan data akun siswa dan petugas.
-- ----------------------------------------------------------
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL COMMENT 'Diisi hash bcrypt, bukan teks biasa',
    role ENUM('siswa', 'petugas') NOT NULL,
    kelas VARCHAR(20) NULL COMMENT 'Boleh kosong (misal untuk petugas)'
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- 2. Tabel pengajuan (Relasi 1:1 dengan users)
-- user_id dibuat UNIQUE agar satu siswa hanya memiliki satu pengajuan.
-- ----------------------------------------------------------
CREATE TABLE pengajuan (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    alamat VARCHAR(255) NOT NULL,
    status_tinggal ENUM(
        'bersama_orang_tua', 
        'wali_keluarga', 
        'kos', 
        'lainnya', 
        'tidak_ingin_menjawab'
    ) NOT NULL,
    kondisi_hunian ENUM(
        'layak', 
        'cukup', 
        'perlu_perbaikan', 
        'tidak_ingin_menjawab'
    ) NOT NULL,
    kondisi_keluarga ENUM(
        'tinggal_dengan_orang_tua', 
        'salah_satu_orang_tua', 
        'wali_keluarga', 
        'lainnya', 
        'tidak_ingin_menjawab'
    ) NOT NULL,
    kendala TEXT NULL,
    foto VARCHAR(255) NULL COMMENT 'Nama file foto dummy di folder privat',
    status ENUM(
        'belum_ditinjau', 
        'perlu_komunikasi', 
        'dirujuk_bk', 
        'dalam_pendampingan', 
        'selesai'
    ) NOT NULL DEFAULT 'belum_ditinjau',
    pesan_siswa TEXT NULL COMMENT 'Pesan tindak lanjut yang boleh dibaca siswa',
    catatan_internal TEXT NULL COMMENT 'Rahasia petugas, tidak boleh tampil ke siswa',
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_pengajuan_user 
        FOREIGN KEY (user_id) REFERENCES users(id) 
        ON DELETE CASCADE 
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- 3. Tabel audit_log (Relasi 1:N dengan users)
-- Mencatat aktivitas login, lihat, ubah, dan ekspor.
-- ----------------------------------------------------------
CREATE TABLE audit_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    aksi ENUM('login', 'lihat', 'ubah', 'ekspor') NOT NULL,
    pengajuan_id INT NULL COMMENT 'Boleh kosong (misal saat login atau ekspor massal)',
    waktu TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_audit_user 
        FOREIGN KEY (user_id) REFERENCES users(id) 
        ON DELETE CASCADE 
        ON UPDATE CASCADE
) ENGINE=InnoDB;