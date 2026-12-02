CREATE DATABASE IF NOT EXISTS mpl_euro_2026 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE mpl_euro_2026;

-- 1. Tabel Petugas Liga (Admin / League Officials)
CREATE TABLE officials (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role ENUM('super_admin', 'match_referee') DEFAULT 'match_referee',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabel 18 Tim Franchise Permanen
CREATE TABLE teams (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    short_code VARCHAR(10) NOT NULL UNIQUE,
    region ENUM('Europe', 'CIS', 'Türkiye') NOT NULL,
    logo_url VARCHAR(255) DEFAULT '/images/teams/default.png',
    primary_color VARCHAR(10) DEFAULT '#C8102E',
    power_rating INT DEFAULT 80,
    is_eliminated TINYINT(1) DEFAULT 0,
    current_status VARCHAR(100) DEFAULT 'Active - 1st Stage'
);

-- 3. Tabel Roster Pemain (5 Posisi Utama per Tim)
CREATE TABLE players (
    id INT AUTO_INCREMENT PRIMARY KEY,
    team_id INT NOT NULL,
    ign VARCHAR(50) NOT NULL,
    role ENUM('EXP', 'Jungle', 'Mid', 'Roamer', 'Gold') NOT NULL,
    country_code VARCHAR(5) NOT NULL,
    mvp_points INT DEFAULT 0,
    kills INT DEFAULT 0,
    deaths INT DEFAULT 0,
    assists INT DEFAULT 0,
    FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
);

-- 4. Tabel Tahapan Turnamen & Konfigurasi Aktif
CREATE TABLE stages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    stage_code VARCHAR(30) NOT NULL UNIQUE,
    stage_name VARCHAR(100) NOT NULL,
    format_series ENUM('Bo3', 'Bo5', 'Bo7') NOT NULL,
    status ENUM('upcoming', 'ongoing', 'completed') DEFAULT 'upcoming',
    sort_order INT NOT NULL
);

-- 5. Tabel Klasemen Otomatis (Terpisah per Stage dan Grup)
CREATE TABLE standings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    stage_code VARCHAR(30) NOT NULL,
    group_name VARCHAR(20) NOT NULL, -- Contoh: 'Group A', 'Group B', 'Group C', 'Group S', 'SURGE'
    team_id INT NOT NULL,
    matches_played INT DEFAULT 0,
    match_wins INT DEFAULT 0,
    match_losses INT DEFAULT 0,
    game_wins INT DEFAULT 0,
    game_losses INT DEFAULT 0,
    net_game_win INT DEFAULT 0,
    league_points INT DEFAULT 0,
    rank_position INT DEFAULT 0,
    qualification_badge VARCHAR(100) DEFAULT '',
    UNIQUE KEY unique_stage_group_team (stage_code, group_name, team_id),
    FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
);

-- 6. Tabel Pertandingan (Liga Reguler, Relegation, Play-ins, & Playoffs Bracket)
CREATE TABLE matches (
    id INT AUTO_INCREMENT PRIMARY KEY,
    stage_code VARCHAR(30) NOT NULL,
    group_or_round VARCHAR(50) NOT NULL, -- Contoh: 'Group A', 'S-A Relegation', 'Play-ins M1', 'UB Quarterfinal 1', 'Grand Final'
    bracket_slot VARCHAR(30) DEFAULT NULL, -- Penanda posisi node bracket (misal: 'SA_REL_1', 'PI_1', 'PO_UB_QF1', 'PO_GF')
    next_winner_slot VARCHAR(30) DEFAULT NULL, -- Slot tujuan otomatis bagi pemenang bracket
    next_loser_slot VARCHAR(30) DEFAULT NULL,  -- Slot tujuan otomatis bagi tim kalah (Double Elimination)
    week_number INT DEFAULT 1,
    match_date DATETIME DEFAULT NULL,
    best_of ENUM('Bo3', 'Bo5', 'Bo7') NOT NULL,
    team1_id INT DEFAULT NULL,
    team2_id INT DEFAULT NULL,
    team1_score INT DEFAULT 0,
    team2_score INT DEFAULT 0,
    winner_id INT DEFAULT NULL,
    mvp_player_id INT DEFAULT NULL,
    sponsor_segment VARCHAR(100) DEFAULT 'Snapdragon Match of the Day',
    status ENUM('scheduled', 'live', 'completed') DEFAULT 'scheduled',
    FOREIGN KEY (team1_id) REFERENCES teams(id) ON DELETE SET NULL,
    FOREIGN KEY (team2_id) REFERENCES teams(id) ON DELETE SET NULL,
    FOREIGN KEY (winner_id) REFERENCES teams(id) ON DELETE SET NULL,
    FOREIGN KEY (mvp_player_id) REFERENCES players(id) ON DELETE SET NULL
);

-- 7. Tabel Sponsor Resmi MPL EURO
CREATE TABLE sponsors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    tier ENUM('Title Partner', 'Official Partner', 'Broadcast Partner') DEFAULT 'Official Partner',
    activation_title VARCHAR(100) NOT NULL
);

-- 8. Tabel Alokasi Slot Internasional (MSC EWC & M8 World Championship)
CREATE TABLE international_slots (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tournament_name ENUM('MSC at Esports World Cup', 'M8 World Championship') NOT NULL,
    slot_type ENUM('Main Stage / Direct', 'Wildcard', 'Regional Coefficient Bonus') NOT NULL,
    team_id INT DEFAULT NULL,
    source_stage VARCHAR(100) NOT NULL,
    is_unlocked TINYINT(1) DEFAULT 1,
    FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL
);