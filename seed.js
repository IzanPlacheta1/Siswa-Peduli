const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function runSeeder() {
    const dbName = process.env.DB_NAME || 'mpl_euro_2026';

    // Koneksi awal tanpa database untuk membuat database jika belum ada
    const conn = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        multipleStatements: true
    });

    try {
        console.log('1. Membuat database & struktur tabel...');
        await conn.query(`
            CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
            USE \`${dbName}\`;

            DROP TABLE IF EXISTS international_slots;
            DROP TABLE IF EXISTS sponsors;
            DROP TABLE IF EXISTS matches;
            DROP TABLE IF EXISTS standings;
            DROP TABLE IF EXISTS stages;
            DROP TABLE IF EXISTS players;
            DROP TABLE IF EXISTS teams;
            DROP TABLE IF EXISTS officials;

            CREATE TABLE officials (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(50) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                full_name VARCHAR(100) NOT NULL,
                role ENUM('super_admin', 'match_referee') DEFAULT 'match_referee',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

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

            CREATE TABLE stages (
                id INT AUTO_INCREMENT PRIMARY KEY,
                stage_code VARCHAR(30) NOT NULL UNIQUE,
                stage_name VARCHAR(100) NOT NULL,
                format_series ENUM('Bo3', 'Bo5', 'Bo7') NOT NULL,
                status ENUM('upcoming', 'ongoing', 'completed') DEFAULT 'upcoming',
                sort_order INT NOT NULL
            );

            CREATE TABLE standings (
                id INT AUTO_INCREMENT PRIMARY KEY,
                stage_code VARCHAR(30) NOT NULL,
                group_name VARCHAR(20) NOT NULL,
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

            CREATE TABLE matches (
                id INT AUTO_INCREMENT PRIMARY KEY,
                stage_code VARCHAR(30) NOT NULL,
                group_or_round VARCHAR(50) NOT NULL,
                bracket_slot VARCHAR(30) DEFAULT NULL,
                next_winner_slot VARCHAR(30) DEFAULT NULL,
                next_loser_slot VARCHAR(30) DEFAULT NULL,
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

            CREATE TABLE sponsors (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(50) NOT NULL,
                tier ENUM('Title Partner', 'Official Partner', 'Broadcast Partner') DEFAULT 'Official Partner',
                activation_title VARCHAR(100) NOT NULL
            );

            CREATE TABLE international_slots (
                id INT AUTO_INCREMENT PRIMARY KEY,
                tournament_name ENUM('MSC at Esports World Cup', 'M8 World Championship') NOT NULL,
                slot_type ENUM('Main Stage / Direct', 'Wildcard', 'Regional Coefficient Bonus') NOT NULL,
                team_id INT DEFAULT NULL,
                source_stage VARCHAR(100) NOT NULL,
                is_unlocked TINYINT(1) DEFAULT 1,
                FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL
            );
        `);

        console.log('2. Mengisi akun petugas liga default...');
        const adminHash = await bcrypt.hash('mpleuro2026', 10);
        await conn.query(
            'INSERT INTO officials (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)',
            ['admin', adminHash, 'Kepala Komite Pertandingan MPL EURO', 'super_admin']
        );

        console.log('3. Mengisi tahapan kompetisi, sponsor, & slot internasional...');
        await conn.query(`
            INSERT INTO stages (stage_code, stage_name, format_series, status, sort_order) VALUES
            ('STAGE_1', '1st Stage - Group Draw', 'Bo3', 'ongoing', 1),
            ('STAGE_2', '2nd Stage - Tiered Groups (S/A/B)', 'Bo3', 'upcoming', 2),
            ('RELEGATION', '2nd Stage Relegation (S-A & A-B)', 'Bo5', 'upcoming', 3),
            ('SURGE', 'SURGE Super League', 'Bo3', 'upcoming', 4),
            ('STAGE_3', '3rd Stage - Group Battle & Round Robin', 'Bo5', 'upcoming', 5),
            ('PLAY_INS', 'Play-ins Elimination', 'Bo5', 'upcoming', 6),
            ('PLAY_OFFS', 'MPL EURO Playoffs', 'Bo7', 'upcoming', 7);

            INSERT INTO sponsors (name, tier, activation_title) VALUES
            ('Allianz', 'Title Partner', 'Allianz Arena Stage & MVP Standings'),
            ('Zurich', 'Official Partner', 'Zurich Shield - Defensive Play of the Week'),
            ('Monster Energy', 'Official Partner', 'Monster Energy Savage & Comeback Moment'),
            ('Alienware', 'Official Partner', 'Alienware Official Tournament Rig'),
            ('Snapdragon', 'Title Partner', 'Snapdragon Pro Series Broadcast & MVP Award'),
            ('SEGA', 'Official Partner', 'SEGA Half-Time Show & Opening Ceremony'),
            ('LOTTE', 'Official Partner', 'LOTTE Fan Zone & Community Activation');

            INSERT INTO international_slots (tournament_name, slot_type, source_stage, is_unlocked) VALUES
            ('MSC at Esports World Cup', 'Main Stage / Direct', '2nd Stage Group S Rank 1', 1),
            ('MSC at Esports World Cup', 'Main Stage / Direct', '2nd Stage Group S Rank 2', 1),
            ('MSC at Esports World Cup', 'Wildcard', '2nd Stage Group S Rank 3', 1),
            ('M8 World Championship', 'Main Stage / Direct', 'MPL EURO Champion', 1),
            ('M8 World Championship', 'Main Stage / Direct', 'MPL EURO Runner-up', 1),
            ('M8 World Championship', 'Wildcard', 'MPL EURO 3rd Place', 1),
            ('M8 World Championship', 'Regional Coefficient Bonus', 'MOONTON Top-3 Region Coefficient Allocation', 0);
        `);

        console.log('4. Mengisi 18 tim franchise & 90 pemain resmi MPL EURO...');
        const teamsData = [
            {
                id: 1, name: 'FNATIC', code: 'FNC', region: 'Europe', color: '#FF5900',
                roster: [
                    ['JEZZ', 'EXP', 'EN'], ['KOKORO', 'Jungle', 'EN'], ['BRING', 'Mid', 'EN'],
                    ['BUZZFEED', 'Roamer', 'EN'], ['ZAYN', 'Gold', 'GE']
                ]
            },
            {
                id: 2, name: 'TEAM SPIRIT', code: 'TS', region: 'CIS', color: '#111111',
                roster: [
                    ['KidBomba', 'EXP', 'GE'], ['zauregoist', 'Jungle', 'RU'], ['Sunsetlover', 'Mid', 'RU'],
                    ['SAWO', 'Roamer', 'RU'], ['HIKO', 'Gold', 'RU']
                ]
            },
            {
                id: 3, name: 'WOLVES ESPORT', code: 'WLV', region: 'Europe', color: '#FDB913',
                roster: [
                    ['Aaronn', 'EXP', 'SC'], ['Ezzy', 'Jungle', 'EN'], ['LUZT', 'Mid', 'EN'],
                    ['MK', 'Roamer', 'SC'], ['Agony', 'Gold', 'EN']
                ]
            },
            {
                id: 4, name: 'G2 ESPORT', code: 'G2', region: 'Europe', color: '#E10600',
                roster: [
                    ['GWARK', 'EXP', 'NL'], ['MUZZ', 'Jungle', 'GE'], ['SAJJAD', 'Mid', 'GE'],
                    ['ELONS', 'Roamer', 'GE'], ['RAIZU', 'Gold', 'SW']
                ]
            },
            {
                id: 5, name: 'TEAM YANDEX', code: 'YDX', region: 'CIS', color: '#FFCC00',
                roster: [
                    ['EVEN', 'EXP', 'RU'], ['ORCA', 'Jungle', 'RU'], ['AZKI', 'Mid', 'RU'],
                    ['LEONZ', 'Roamer', 'RU'], ['Take', 'Gold', 'DN']
                ]
            },
            {
                id: 6, name: 'RBLZ GAMING', code: 'RBLZ', region: 'Europe', color: '#D71920',
                roster: [
                    ['Egie', 'EXP', 'PO'], ['Azra', 'Jungle', 'SC'], ['KurZr', 'Mid', 'GE'],
                    ['Elian', 'Roamer', 'GE'], ['Uxal', 'Gold', 'GE']
                ]
            },
            {
                id: 7, name: 'EXCEED', code: 'EXC', region: 'Europe', color: '#0055A4',
                roster: [
                    ['Giorgino', 'EXP', 'IT'], ['Eronnn', 'Jungle', 'IT'], ['Kaiser', 'Mid', 'IT'],
                    ['Zonz', 'Roamer', 'DN'], ['Ecafera', 'Gold', 'SP']
                ]
            },
            {
                id: 8, name: 'VIRTUS.PRO', code: 'VP', region: 'CIS', color: '#FF5500',
                roster: [
                    ['AZO', 'EXP', 'RU'], ['ZOOM', 'Jungle', 'RU'], ['Kainnv', 'Mid', 'RU'],
                    ['Eloz', 'Roamer', 'IT'], ['Jay', 'Gold', 'IT']
                ]
            },
            {
                id: 9, name: 'OG', code: 'OG', region: 'Europe', color: '#0047AB',
                roster: [
                    ['Alexandro', 'EXP', 'DN'], ['Kazak', 'Jungle', 'DN'], ['Zaky', 'Mid', 'DN'],
                    ['Lore', 'Roamer', 'GE'], ['Arizona', 'Gold', 'BE']
                ]
            },
            {
                id: 10, name: 'AURORA GAMING', code: 'AUR', region: 'Türkiye', color: '#00B4D8',
                roster: [
                    ['Lunar', 'EXP', 'TR'], ['Tienzy', 'Jungle', 'TR'], ['Rosa', 'Mid', 'TR'],
                    ['Pagu', 'Roamer', 'PO'], ['Sigibum', 'Gold', 'TR']
                ]
            },
            {
                id: 11, name: 'FUT ESPORTS', code: 'FUT', region: 'Türkiye', color: '#D90429',
                roster: [
                    ['EKSI', 'EXP', 'TR'], ['Kazue', 'Jungle', 'TR'], ['Saiki', 'Mid', 'GE'],
                    ['Blozlet', 'Roamer', 'TR'], ['Rx', 'Gold', 'TR']
                ]
            },
            {
                id: 12, name: 'KARMINE CORP', code: 'KC', region: 'Europe', color: '#0077B6',
                roster: [
                    ['Sun', 'EXP', 'FR'], ['Konjaku', 'Jungle', 'BE'], ['Around', 'Mid', 'FR'],
                    ['Quo', 'Roamer', 'BE'], ['AgiOmega', 'Gold', 'FR']
                ]
            },
            {
                id: 13, name: 'TEAM HERETICS', code: 'TH', region: 'Europe', color: '#C1121F',
                roster: [
                    ['Loz', 'EXP', 'SP'], ['Joxs', 'Jungle', 'PO'], ['Corea', 'Mid', 'SP'],
                    ['Luzarea', 'Roamer', 'SP'], ['LEONA', 'Gold', 'PO']
                ]
            },
            {
                id: 14, name: 'TEAM VITALITY', code: 'VIT', region: 'Europe', color: '#FFB703',
                roster: [
                    ['Kowalski', 'EXP', 'BE'], ['Azamiya', 'Jungle', 'FR'], ['AKA', 'Mid', 'FR'],
                    ['Eonn', 'Roamer', 'FR'], ['Keoz', 'Gold', 'BE']
                ]
            },
            {
                id: 15, name: 'NINJAS IN PYJAMAS', code: 'NIP', region: 'Europe', color: '#B5E48C',
                roster: [
                    ['Zorn', 'EXP', 'SW'], ['Koln', 'Jungle', 'SC'], ['Kuro', 'Mid', 'BE'],
                    ['Vall', 'Roamer', 'SW'], ['Ali', 'Gold', 'SW']
                ]
            },
            {
                id: 16, name: 'OPTIC GAMING', code: 'OPTC', region: 'Europe', color: '#70E000',
                roster: [
                    ['Kill', 'EXP', 'NO'], ['VirTec', 'Jungle', 'WL'], ['Joy', 'Mid', 'SC'],
                    ['Kuya', 'Roamer', 'NL'], ['Liv', 'Gold', 'SC']
                ]
            },
            {
                id: 17, name: 'TEAM SECRET', code: 'SEC', region: 'Europe', color: '#1B263B',
                roster: [
                    ['Kyll', 'EXP', 'SC'], ['Kieru', 'Jungle', 'SC'], ['KYYM', 'Mid', 'WL'],
                    ['UI', 'Roamer', 'WL'], ['REM', 'Gold', 'WL']
                ]
            },
            {
                id: 18, name: 'NATUS VINCERE', code: 'NAVI', region: 'Europe', color: '#FFD60A',
                roster: [
                    ['Erd', 'EXP', 'SW'], ['Kuy', 'Jungle', 'NO'], ['Luminous', 'Mid', 'NO'],
                    ['Musk', 'Roamer', 'NO'], ['DSCF', 'Gold', 'NO']
                ]
            }
        ];

        for (const team of teamsData) {
            await conn.query(
                'INSERT INTO teams (id, name, short_code, region, primary_color) VALUES (?, ?, ?, ?, ?)',
                [team.id, team.name, team.code, team.region, team.color]
            );

            for (const [ign, role, country] of team.roster) {
                await conn.query(
                    'INSERT INTO players (team_id, ign, role, country_code) VALUES (?, ?, ?, ?)',
                    [team.id, ign, role, country]
                );
            }
        }

        console.log('SELESAI! Database mpl_euro_2026, 18 tim, 90 pemain, dan akun admin siap digunakan.');
        console.log('Login Petugas -> user: admin | pass: mpleuro2026');
    } catch (err) {
        console.error('Gagal menjalankan seed:', err.message);
    } finally {
        await conn.end();
    }
}

runSeeder();