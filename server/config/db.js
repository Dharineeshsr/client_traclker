const mysql = require("mysql2/promise");
require("dotenv").config({ override: true });

// Determine connection: default to Local MySQL (MySQL Workbench), switch to TiDB only if USE_TIDB=true
const useTiDB = process.env.USE_TIDB === "true";

const dbConfig = useTiDB
  ? {
      host: process.env.TIDB_HOST,
      port: Number(process.env.TIDB_PORT) || 4000,
      user: process.env.TIDB_USER,
      password: process.env.TIDB_PASSWORD,
      database: process.env.TIDB_DATABASE || "client_tracker",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      dateStrings: true,
      ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true }
    }
  : {
      host: process.env.DB_HOST || "localhost",
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : "",
      database: process.env.DB_DATABASE || "client_tracker",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      dateStrings: true
    };

console.log(`[DB Config] Operating mode: ${useTiDB ? "TiDB Cloud" : "Local MySQL (MySQL Workbench)"} on ${dbConfig.host}:${dbConfig.port}`);

const pool = mysql.createPool(dbConfig);

async function ensureDatabaseExists() {
  const bootstrapConfig = { ...dbConfig };
  const targetDb = bootstrapConfig.database;
  delete bootstrapConfig.database;
  const tempConn = await mysql.createConnection(bootstrapConfig);
  try {
    await tempConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${String(targetDb).replace(/`/g, "")}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } finally {
    await tempConn.end();
  }
}

async function ensureColumn(table, column, definition) {
  const [cols] = await pool.query(`SHOW COLUMNS FROM \`${table}\` LIKE ?`, [column]).catch(() => [[]]);
  if (!cols || cols.length === 0) {
    await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`).catch(() => {});
  }
}

// Ensure all core tables, extensions, and migrations exist
async function initTables() {
  try {
    try {
      await pool.query("SELECT 1");
    } catch (connErr) {
      if (connErr && connErr.code === "ER_BAD_DB_ERROR") {
        await ensureDatabaseExists();
      } else {
        throw connErr;
      }
    }

    // 1. Core tables
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        role VARCHAR(30) NOT NULL DEFAULT 'coordinator',
        name VARCHAR(120) NOT NULL,
        first_name VARCHAR(60) NULL DEFAULT '',
        last_name VARCHAR(60) NULL DEFAULT '',
        username VARCHAR(60) NOT NULL UNIQUE,
        email VARCHAR(120) NULL DEFAULT '',
        password VARCHAR(255) NOT NULL,
        department VARCHAR(120) NOT NULL DEFAULT 'General',
        dob VARCHAR(30) NULL DEFAULT '',
        gender VARCHAR(20) NULL DEFAULT '',
        phone VARCHAR(30) NULL DEFAULT '',
        avatar MEDIUMTEXT NULL,
        clients TEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_username (username),
        INDEX idx_role (role)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS clients (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL UNIQUE,
        spoc_name VARCHAR(120) NULL DEFAULT '',
        spoc_designation VARCHAR(120) NULL DEFAULT '',
        spoc_email VARCHAR(160) NULL DEFAULT '',
        spoc_phone VARCHAR(40) NULL DEFAULT '',
        spoc_alt_phone VARCHAR(40) NULL DEFAULT '',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_client_name (name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS reports (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        faculty_id VARCHAR(64) NOT NULL,
        report_date DATE NOT NULL,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_faculty_date (faculty_id, report_date),
        INDEX idx_report_date (report_date),
        INDEX idx_faculty_id (faculty_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS report_clients (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        report_id VARCHAR(64) NOT NULL,
        client_name VARCHAR(120) NOT NULL,
        act_y1_status VARCHAR(20) NOT NULL DEFAULT '',
        act_y1_remarks TEXT NULL,
        act_y2_status VARCHAR(20) NOT NULL DEFAULT '',
        act_y2_remarks TEXT NULL,
        act_y3_status VARCHAR(20) NOT NULL DEFAULT '',
        act_y3_remarks TEXT NULL,
        act_y4_status VARCHAR(50) NULL DEFAULT '',
        act_y4_remarks TEXT NULL,
        calendar_status VARCHAR(20) NOT NULL DEFAULT '',
        calendar_remarks TEXT NULL,
        grievance_status VARCHAR(10) NOT NULL DEFAULT '',
        grievance TEXT NULL,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_report_id (report_id),
        INDEX idx_client_name (client_name),
        FOREIGN KEY (report_id) REFERENCES reports (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS training_details (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        training_type ENUM('online', 'offline') NOT NULL DEFAULT 'online',
        duration VARCHAR(80) NOT NULL DEFAULT '',
        start_date VARCHAR(30) NULL DEFAULT '',
        end_date VARCHAR(30) NULL DEFAULT '',
        time VARCHAR(80) NOT NULL DEFAULT '',
        college_name VARCHAR(120) NOT NULL,
        year VARCHAR(60) NOT NULL DEFAULT '',
        sem VARCHAR(50) NULL DEFAULT '',
        training VARCHAR(255) NOT NULL,
        strength VARCHAR(40) NOT NULL DEFAULT '',
        trainer VARCHAR(120) NOT NULL DEFAULT '',
        attendance LONGTEXT NULL,
        assigned_ao_id VARCHAR(100) NULL DEFAULT '',
        assigned_ao_name VARCHAR(150) NULL DEFAULT '',
        attendance_deadline_date VARCHAR(50) NULL DEFAULT '',
        attendance_end_date VARCHAR(50) NULL DEFAULT '',
        attendance_deadline_time VARCHAR(50) NULL DEFAULT '',
        extension_requests JSON NULL,
        timing_history JSON NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_training_type (training_type),
        INDEX idx_college_name (college_name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS college_visits (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        visit_type ENUM('our_faculty', 'other_faculty') NOT NULL DEFAULT 'our_faculty',
        start_date VARCHAR(30) NULL DEFAULT '',
        end_date VARCHAR(30) NULL DEFAULT '',
        duration VARCHAR(80) NOT NULL DEFAULT '',
        college_name VARCHAR(120) NOT NULL,
        training VARCHAR(255) NOT NULL DEFAULT '',
        strength VARCHAR(40) NOT NULL DEFAULT '',
        details TEXT NULL,
        document_name VARCHAR(255) NULL,
        document_url LONGTEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_visit_type (visit_type),
        INDEX idx_college_name (college_name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS training_programs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        syllabus_name VARCHAR(255) NULL,
        syllabus_url LONGTEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_program_name (name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS college_trainings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        college_name VARCHAR(120) NOT NULL,
        training_name VARCHAR(255) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_col_train (college_name, training_name),
        INDEX idx_col (college_name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS grievance_resolutions (
        id VARCHAR(150) NOT NULL PRIMARY KEY,
        report_id VARCHAR(64) NULL,
        client_name VARCHAR(120) NOT NULL,
        report_date VARCHAR(30) NOT NULL,
        status ENUM('solved', 'not_solved', 'skipped') NOT NULL DEFAULT 'not_solved',
        remarks TEXT NULL,
        updated_by VARCHAR(150) NULL DEFAULT '',
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_griev_client_date (client_name, report_date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 2. Column migrations for existing databases
    await ensureColumn("clients", "spoc_name", "VARCHAR(120) NULL DEFAULT '' AFTER name");
    await ensureColumn("clients", "spoc_designation", "VARCHAR(120) NULL DEFAULT '' AFTER spoc_name");
    await ensureColumn("clients", "spoc_email", "VARCHAR(160) NULL DEFAULT '' AFTER spoc_designation");
    await ensureColumn("clients", "spoc_phone", "VARCHAR(40) NULL DEFAULT '' AFTER spoc_email");
    await ensureColumn("clients", "spoc_alt_phone", "VARCHAR(40) NULL DEFAULT '' AFTER spoc_phone");

    await ensureColumn("report_clients", "act_y4_status", "VARCHAR(50) NULL DEFAULT '' AFTER act_y3_remarks");
    await ensureColumn("report_clients", "act_y4_remarks", "TEXT NULL AFTER act_y4_status");

    await pool.query(`ALTER TABLE users MODIFY COLUMN role VARCHAR(30) NOT NULL DEFAULT 'coordinator'`).catch(() => {});
    await ensureColumn("users", "first_name", "VARCHAR(60) NULL DEFAULT '' AFTER name");
    await ensureColumn("users", "last_name", "VARCHAR(60) NULL DEFAULT '' AFTER first_name");
    await ensureColumn("users", "email", "VARCHAR(120) NULL DEFAULT '' AFTER username");
    await ensureColumn("users", "dob", "VARCHAR(30) NULL DEFAULT '' AFTER department");
    await ensureColumn("users", "gender", "VARCHAR(20) NULL DEFAULT '' AFTER dob");
    await ensureColumn("users", "phone", "VARCHAR(30) NULL DEFAULT '' AFTER gender");
    await ensureColumn("users", "avatar", "MEDIUMTEXT NULL AFTER phone");

    await ensureColumn("training_programs", "syllabus_name", "VARCHAR(255) NULL");
    await ensureColumn("training_programs", "syllabus_url", "LONGTEXT NULL");

    await pool.query(`ALTER TABLE grievance_resolutions MODIFY COLUMN id VARCHAR(150) NOT NULL`).catch(() => {});
    await pool.query(`ALTER TABLE grievance_resolutions MODIFY COLUMN updated_by VARCHAR(150) NULL DEFAULT ''`).catch(() => {});

    await pool.query(`
      CREATE TABLE IF NOT EXISTS trainers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL UNIQUE,
        expertise VARCHAR(255) NOT NULL DEFAULT '',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS students (
        id INT AUTO_INCREMENT PRIMARY KEY,
        college_name VARCHAR(120) NOT NULL,
        year VARCHAR(50) NOT NULL,
        sem VARCHAR(30) NULL DEFAULT '',
        batch VARCHAR(40) NULL DEFAULT '',
        department VARCHAR(100) NOT NULL,
        register_no VARCHAR(60) NULL DEFAULT '',
        student_name VARCHAR(120) NOT NULL,
        email VARCHAR(120) NULL DEFAULT '',
        phone VARCHAR(30) NULL DEFAULT '',
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_col_yr_dept (college_name, year, department)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await ensureColumn("students", "sem", "VARCHAR(30) NULL DEFAULT '' AFTER year");
    await ensureColumn("students", "batch", "VARCHAR(40) NULL DEFAULT '' AFTER sem");
    await ensureColumn("students", "status", "VARCHAR(20) NOT NULL DEFAULT 'active' AFTER phone");

    // Backfill default semester for existing students whose sem is blank
    await pool.query(`
      UPDATE students
      SET sem = CASE year
        WHEN 'First Year' THEN 'Sem 1'
        WHEN 'Second Year' THEN 'Sem 3'
        WHEN 'Third Year' THEN 'Sem 5'
        WHEN 'Fourth Year' THEN 'Sem 7'
        ELSE ''
      END
      WHERE (sem IS NULL OR sem = '') AND year IN ('First Year', 'Second Year', 'Third Year', 'Fourth Year')
    `).catch(() => {});

    await pool.query(`
      CREATE TABLE IF NOT EXISTS student_promotions (
        id VARCHAR(150) NOT NULL PRIMARY KEY,
        college_name VARCHAR(120) NOT NULL,
        mode VARCHAR(30) NOT NULL DEFAULT 'semester',
        from_year VARCHAR(50) NOT NULL DEFAULT '',
        from_sem VARCHAR(30) NOT NULL DEFAULT '',
        to_year VARCHAR(50) NOT NULL DEFAULT '',
        to_sem VARCHAR(30) NOT NULL DEFAULT '',
        student_count INT NOT NULL DEFAULT 0,
        promoted_by VARCHAR(150) NOT NULL DEFAULT '',
        notes VARCHAR(255) NOT NULL DEFAULT '',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_promo_college (college_name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `).catch(() => {});

    await pool.query(`
      CREATE TABLE IF NOT EXISTS student_batches (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(40) NOT NULL UNIQUE,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `).catch(() => {});

    // Seed default batches once if empty, and include any distinct existing student batches
    const [[{ cnt: batchCnt }]] = await pool.query("SELECT COUNT(*) AS cnt FROM student_batches").catch(() => [[{ cnt: 1 }]]);
    if (batchCnt === 0) {
      await pool.query(`
        INSERT IGNORE INTO student_batches (name)
        VALUES ('2022-2026'), ('2023-2027'), ('2024-2028'), ('2025-2029')
      `).catch(() => {});
    }
    await pool.query(`
      INSERT IGNORE INTO student_batches (name)
      SELECT DISTINCT TRIM(batch) FROM students WHERE batch IS NOT NULL AND TRIM(batch) <> ''
    `).catch(() => {});

    await ensureColumn("training_details", "attendance", "LONGTEXT NULL");
    await ensureColumn("training_details", "sem", "VARCHAR(50) NULL DEFAULT '' AFTER year");
    await ensureColumn("training_details", "assigned_ao_id", "VARCHAR(100) NULL DEFAULT ''");
    await ensureColumn("training_details", "assigned_ao_name", "VARCHAR(150) NULL DEFAULT ''");
    await ensureColumn("training_details", "attendance_deadline_date", "VARCHAR(50) NULL DEFAULT ''");
    await ensureColumn("training_details", "attendance_end_date", "VARCHAR(50) NULL DEFAULT ''");
    await ensureColumn("training_details", "attendance_deadline_time", "VARCHAR(50) NULL DEFAULT ''");
    await ensureColumn("training_details", "extension_requests", "JSON NULL");
    await ensureColumn("training_details", "timing_history", "JSON NULL");

    await ensureColumn("college_visits", "document_name", "VARCHAR(255) NULL AFTER details");
    await ensureColumn("college_visits", "document_url", "LONGTEXT NULL AFTER document_name");

    // Ensure training_schedule table exists for Google Doc-style document storage
    await pool.query(`
      CREATE TABLE IF NOT EXISTS training_schedule (
        id VARCHAR(150) PRIMARY KEY,
        client_name VARCHAR(150) NULL DEFAULT '',
        title VARCHAR(255) NOT NULL DEFAULT 'Training Schedule',
        content LONGTEXT NULL,
        updated_by VARCHAR(150) NULL DEFAULT '',
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `).catch(() => {});
    await pool.query(`ALTER TABLE training_schedule MODIFY COLUMN id VARCHAR(150) NOT NULL`).catch(() => {});
    await ensureColumn("training_schedule", "client_name", "VARCHAR(150) NULL DEFAULT '' AFTER id");

    // Ensure visit_notes table exists for visit documentation, custom notes, and uploaded attachments
    await pool.query(`
      CREATE TABLE IF NOT EXISTS visit_notes (
        id VARCHAR(150) PRIMARY KEY,
        client_name VARCHAR(150) NULL DEFAULT '',
        title VARCHAR(255) NOT NULL DEFAULT 'Visit Notes & Documentation',
        content LONGTEXT NULL,
        documents JSON NULL,
        updated_by VARCHAR(150) NULL DEFAULT '',
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `).catch(() => {});

    // Ensure visit_drive_items table exists for Google Drive-style college folders, files, notes, and links
    await pool.query(`
      CREATE TABLE IF NOT EXISTS visit_drive_items (
        id VARCHAR(150) PRIMARY KEY,
        item_type VARCHAR(30) NOT NULL DEFAULT 'file',
        parent_id VARCHAR(150) NOT NULL DEFAULT '',
        name VARCHAR(255) NOT NULL,
        college_name VARCHAR(150) NOT NULL DEFAULT '',
        hint VARCHAR(255) NOT NULL DEFAULT '',
        color VARCHAR(30) NOT NULL DEFAULT '',
        mime_type VARCHAR(150) NOT NULL DEFAULT '',
        file_size VARCHAR(60) NOT NULL DEFAULT '',
        content LONGTEXT NULL,
        file_url LONGTEXT NULL,
        created_by VARCHAR(150) NOT NULL DEFAULT '',
        updated_by VARCHAR(150) NOT NULL DEFAULT '',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_drive_parent (parent_id),
        INDEX idx_drive_college (college_name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `).catch(() => {});

    // Ensure notifications table exists for grievance, attendance, and extension alerts
    await pool.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id VARCHAR(150) PRIMARY KEY,
        type VARCHAR(50) NOT NULL DEFAULT 'info',
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        target_roles VARCHAR(150) NOT NULL DEFAULT 'admin,coordinator',
        target_user_id VARCHAR(150) NOT NULL DEFAULT '',
        college_name VARCHAR(150) NOT NULL DEFAULT '',
        link_panel VARCHAR(80) NOT NULL DEFAULT '',
        link_subtab VARCHAR(80) NOT NULL DEFAULT '',
        actor_name VARCHAR(150) NOT NULL DEFAULT '',
        read_by JSON NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_notif_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `).catch(() => {});

    // Ensure role_permissions table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS role_permissions (
        role VARCHAR(50) PRIMARY KEY,
        pages JSON NOT NULL,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `).catch(() => {});

    // Ensure easy_navigator_tables table exists for Easy Navigator links & custom tables
    await pool.query(`
      CREATE TABLE IF NOT EXISTS easy_navigator_tables (
        id VARCHAR(150) NOT NULL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        columns_json JSON NULL,
        rows_json JSON NOT NULL,
        sort_order INT NOT NULL DEFAULT 0,
        updated_by VARCHAR(150) NULL DEFAULT '',
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `).catch(() => {});

    // Ensure call_logs table exists for College Visits -> Call History
    await pool.query(`
      CREATE TABLE IF NOT EXISTS call_logs (
        id VARCHAR(150) NOT NULL PRIMARY KEY,
        call_date DATE NOT NULL,
        call_time VARCHAR(20) NULL DEFAULT '',
        client_name VARCHAR(255) NOT NULL,
        contact_person VARCHAR(255) NULL DEFAULT '',
        phone_number VARCHAR(50) NULL DEFAULT '',
        call_type VARCHAR(30) NOT NULL DEFAULT 'Outbound',
        purpose VARCHAR(255) NOT NULL DEFAULT '',
        outcome VARCHAR(255) NULL DEFAULT '',
        notes TEXT NULL,
        logged_by VARCHAR(150) NULL DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `).catch(() => {});

    // Ensure calendar_events table exists for Monthly Calendar
    await pool.query(`
      CREATE TABLE IF NOT EXISTS calendar_events (
        id VARCHAR(150) NOT NULL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT NULL,
        event_date DATE NOT NULL,
        start_time VARCHAR(10) NULL DEFAULT '',
        end_time VARCHAR(10) NULL DEFAULT '',
        repeat_days INT NOT NULL DEFAULT 1,
        include_saturday TINYINT(1) NOT NULL DEFAULT 1,
        include_sunday TINYINT(1) NOT NULL DEFAULT 1,
        priority VARCHAR(20) NOT NULL DEFAULT 'low',
        category VARCHAR(80) NULL DEFAULT 'General',
        trainer_name VARCHAR(150) NULL DEFAULT '',
        college_name VARCHAR(255) NULL DEFAULT '',
        course_name VARCHAR(255) NULL DEFAULT '',
        created_by VARCHAR(150) NULL DEFAULT '',
        created_by_role VARCHAR(50) NULL DEFAULT '',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `).catch(() => {});

    await pool.query(`
      CREATE TABLE IF NOT EXISTS client_rewards (
        id INT AUTO_INCREMENT PRIMARY KEY,
        client_name VARCHAR(120) NOT NULL,
        year TINYINT NOT NULL,
        ip1_redemption_date DATE NULL,
        ip2_redemption_date DATE NULL,
        remarks TEXT NULL,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_client_year (client_name, year),
        INDEX idx_rewards_client (client_name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      ALTER TABLE client_rewards ADD COLUMN remarks TEXT NULL
    `).catch(() => {});

    await pool.query(`
      ALTER TABLE client_rewards ADD COLUMN ip1_redeemed TINYINT(1) NOT NULL DEFAULT 0
    `).catch(() => {});

    await pool.query(`
      ALTER TABLE client_rewards ADD COLUMN ip2_redeemed TINYINT(1) NOT NULL DEFAULT 0
    `).catch(() => {});

    await pool.query(`
      ALTER TABLE calendar_events ADD COLUMN start_time VARCHAR(10) NULL DEFAULT ''
    `).catch(() => {});
    await pool.query(`
      ALTER TABLE calendar_events ADD COLUMN end_time VARCHAR(10) NULL DEFAULT ''
    `).catch(() => {});
    await pool.query(`
      ALTER TABLE calendar_events ADD COLUMN trainer_name VARCHAR(150) NULL DEFAULT ''
    `).catch(() => {});
    await pool.query(`
      ALTER TABLE calendar_events ADD COLUMN college_name VARCHAR(255) NULL DEFAULT ''
    `).catch(() => {});
    await pool.query(`
      ALTER TABLE calendar_events ADD COLUMN course_name VARCHAR(255) NULL DEFAULT ''
    `).catch(() => {});

    const [navRows] = await pool.query("SELECT COUNT(*) AS cnt FROM easy_navigator_tables").catch(() => [[{ cnt: 0 }]]);
    if (navRows && navRows[0] && navRows[0].cnt === 0) {
      const defaultNavTables = [
        {
          id: "tbl-sop",
          title: "Standard Operating Procedures (SOP)",
          columns: null,
          rows: [
            { id: "sop-1", college: "College_Onboarding_Activity_Execution", link: "/College_Onboarding_Activity_Execution.html" }
          ]
        },
        {
          id: "tbl-planning",
          title: "Planning Sheet - Rewards sheet for all colleges",
          columns: null,
          rows: [
            { id: "p1", college: "NPR", link: "https://docs.google.com/spreadsheets/d/1Wo8jN1GtoV6d6mDQZP3Ep3XCtaN1LOcD01rSLarysTM/edit?usp=sharing" },
            { id: "p2", college: "AVS", link: "https://docs.google.com/spreadsheets/d/1rSzVZa54v6bD4QkSiE6B7KB7covsXlAaCnN2iX6k5rU/edit?usp=sharing" },
            { id: "p3", college: "IG", link: "https://docs.google.com/spreadsheets/d/1xFSzx3wIu32J_iSiW-DtaleHa2EgtpCHouAbMFvKglc/edit?usp=sharing" },
            { id: "p4", college: "SINCET", link: "https://docs.google.com/spreadsheets/d/1P7Avxi30XC_gI8hF8mFzuFOxYln3CPX5nxUKACOQe14/edit?usp=sharing" },
            { id: "p5", college: "IFET", link: "https://docs.google.com/spreadsheets/d/1X9MaesRQVNOtPE6kzx_moE7AhiC0iz8S4DyY-KmSSRQ/edit?usp=sharing" },
            { id: "p6", college: "VSBEC", link: "https://docs.google.com/spreadsheets/d/1UHeBox73JavkqDZxzJHrt3ac72T5DRhgv1J_SYj4R6c/edit?usp=sharing" },
            { id: "p7", college: "VSBCETC", link: "https://docs.google.com/spreadsheets/d/1BmKRZVlcFvof1BHzPC65mijnL-xqeeT2foLfaQzaGF4/edit?usp=sharing" }
          ]
        },
        {
          id: "tbl-calendar",
          title: "CALENDAR FOR ALL COLLEGES",
          columns: null,
          rows: [
            { id: "c1", college: "NPR", link: "https://docs.google.com/spreadsheets/d/1G1C3ka5nIrKJciKkYSu3A2QwiKcNHjmFAMEP50Uw6U4/edit?gid=1475639291#gid=1475639291" },
            { id: "c2", college: "AVS", link: "https://docs.google.com/spreadsheets/d/1W_-zryZSaupAydCOCCfPXJZvMKP1vhLpPb5ko2uaWfE/edit?gid=1318084984#gid=1318084984" },
            { id: "c3", college: "IG", link: "https://docs.google.com/spreadsheets/d/1GPIclksJ29k-KKOmMWCD5r_mkJpsvKiJmpANPKmnb2Q/edit?gid=1475639291#gid=1475639291" },
            { id: "c4", college: "SINCET", link: "https://docs.google.com/spreadsheets/d/1QghP-yDNgK0QRvTklJ33N1kuEQe1a52GSnZv7YrFHlU/edit?gid=1475639291#gid=1475639291" },
            { id: "c5", college: "IFET", link: "https://docs.google.com/spreadsheets/d/1qmR4fI0d5AszRCHYjloevtVODFTsHaQFQZTVrnjYz5Y/edit?gid=1475639291#gid=1475639291" },
            { id: "c6", college: "ARJUN", link: "https://docs.google.com/spreadsheets/d/1URrvoY2c-dRTYeHI3p4YGDWwCXI7Uvkq8F1fKRaiPn8/edit?gid=1148930872#gid=1148930872" }
          ]
        },
        {
          id: "tbl-rp",
          title: "RP Dashboard links",
          columns: null,
          rows: [
            { id: "r1", college: "NPR", link: "https://kreateupcolleges.github.io/NPRCETrewardsite/" },
            { id: "r2", college: "AVS", link: "https://kreateupcolleges.github.io/AVSECrewardsite/" },
            { id: "r3", college: "SINCET", link: "https://kreateupcolleges.github.io/sincetrewardsite/" },
            { id: "r4", college: "IFET", link: "https://kreateupcolleges.github.io/IFETrewardsite/" },
            { id: "r5", college: "IG", link: "https://kreateupcolleges.github.io/igrewardsportal_2025to2029/" },
            { id: "r6", college: "VSB KARUR", link: "https://kreateupcolleges.github.io/VSBECrewardsportal/" },
            { id: "r7", college: "VSB CBE", link: "https://kreateupcolleges.github.io/VSBCETCrewardsportal/" }
          ]
        },
        {
          id: "tbl-namelist",
          title: "Namelist",
          columns: null,
          rows: [
            { id: "n1", college: "AVS", link: "https://docs.google.com/spreadsheets/d/1we3qs6kWV9-UrWmSkZFBrtoHRFN7RnvDKfWWLJjK8DM/edit?gid=1540350002#gid=1540350002" },
            { id: "n2", college: "NPR", link: "https://docs.google.com/spreadsheets/d/1g-j_KEHOvLyYm5v9INz17jg3ZXnjavnIAueH4k7zszE/edit?gid=1540350002#gid=1540350002" },
            { id: "n3", college: "SINCET", link: "https://docs.google.com/spreadsheets/d/1e6MqdQe_K1segakG-kbCRk3qHu90VtTp8LX7taGPyVY/edit?gid=1556737658#gid=1556737658" },
            { id: "n4", college: "IFET", link: "https://docs.google.com/spreadsheets/d/1n_kQsyYjoSPTbNXx2fZjBZtogq4GmSJ8OqWo2qcP7Ko/edit?gid=735520605#gid=735520605" },
            { id: "n5", college: "IG", link: "https://docs.google.com/spreadsheets/d/1UQbl8vUsqj8LnWrCrkcCS5j-r4z5NkMVadN0BAUSPQE/edit?gid=1540350002#gid=1540350002" }
          ]
        }
      ];
      for (let i = 0; i < defaultNavTables.length; i++) {
        const tbl = defaultNavTables[i];
        await pool.query(
          `INSERT IGNORE INTO easy_navigator_tables (id, title, columns_json, rows_json, sort_order, updated_by)
           VALUES (?, ?, ?, ?, ?, 'System')`,
          [tbl.id, tbl.title, tbl.columns ? JSON.stringify(tbl.columns) : null, JSON.stringify(tbl.rows), i]
        ).catch(() => {});
      }
    }

    // Prepopulate default admin if users table is empty (fresh database setup)
    const [userRows] = await pool.query("SELECT COUNT(*) AS cnt FROM users").catch(() => [[{ cnt: 0 }]]);
    if (userRows && userRows[0] && userRows[0].cnt === 0) {
      await pool.query(
        `INSERT IGNORE INTO users (id, role, name, username, password, department, clients)
         VALUES ('u-admin', 'admin', 'System Admin', 'admin', 'admin123', 'Administration', '')`
      ).catch(() => {});
    }

    // Prepopulate default role permissions if empty
    const [permRows] = await pool.query("SELECT COUNT(*) AS cnt FROM role_permissions").catch(() => [[{ cnt: 0 }]]);
    if (permRows && permRows[0] && permRows[0].cnt === 0) {
      await pool.query(`
        INSERT INTO role_permissions (role, pages) VALUES
        ('admin', '["_crud","dashboard","dashboard_acg","dashboard_training","acg","acg:create","acg:update","acg_log","acg_log:create","acg_log:update","acg_submissions","acg_grievance","acg_grievance:update","training","training:create","training:update","training:delete","training_schedule","training_schedule:update","training_online","training_online:create","training_online:update","training_online:delete","training_offline","training_offline:create","training_offline:update","training_offline:delete","training_mark","training_mark:create","training_mark:update","training_summary","visits","visits:create","visits:update","visits:delete","visits_inbound","visits_inbound:create","visits_inbound:update","visits_inbound:delete","visits_outbound","visits_outbound:create","visits_outbound:update","visits_outbound:delete","visits_notes","visits_notes:create","visits_notes:update","visits_notes:delete","navigator","navigator:create","navigator:update","navigator:delete","master-filter","users","users:create","users:update","users:delete"]'),
        ('coordinator', '["_crud","dashboard","dashboard_acg","dashboard_training","acg","acg:create","acg:update","acg_log","acg_log:create","acg_log:update","acg_submissions","acg_grievance","acg_grievance:update","training","training:create","training:update","training:delete","training_schedule","training_schedule:update","training_online","training_online:create","training_online:update","training_online:delete","training_offline","training_offline:create","training_offline:update","training_offline:delete","training_mark","training_mark:create","training_mark:update","training_summary","visits","visits:create","visits:update","visits:delete","visits_inbound","visits_inbound:create","visits_inbound:update","visits_inbound:delete","visits_outbound","visits_outbound:create","visits_outbound:update","visits_outbound:delete","visits_notes","visits_notes:create","visits_notes:update","visits_notes:delete","navigator","master-filter"]'),
        ('trainer', '["_crud","dashboard","dashboard_training","training","training_online","training_offline"]'),
        ('ao', '["_crud","training","training:create","training:update","training_mark","training_mark:create","training_mark:update"]')
      `).catch(() => {});
    }

    // Ensure every registered client college has a default folder in visit_drive_items
    const [clientRows] = await pool.query("SELECT name FROM clients ORDER BY name ASC").catch(() => [[]]);
    if (clientRows && clientRows.length > 0) {
      const { ensureDefaultClientFolders } = require("../utils/helpers");
      await ensureDefaultClientFolders(
        clientRows.map((c) => c.name),
        { createdBy: "System" }
      ).catch(() => {});
    }
    console.log("[DB Init] Database connected and all required tables/columns verified.");
  } catch (err) {
    console.warn("[DB Init] Warning creating tables:", err.message);
  }
}
const dbInitPromise = initTables();

module.exports = {
  pool,
  dbConfig,
  useTiDB,
  dbInitPromise,
};
