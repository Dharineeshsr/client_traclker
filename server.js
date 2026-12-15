const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");
require("dotenv").config({ override: true });

const app = express();
app.use(cors());
app.use(express.json({ limit: "25mb" }));

const PORT = process.env.PORT || 5000;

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

const DRIVE_META_SELECT = `
  SELECT id, item_type AS itemType, parent_id AS parentId, name, college_name AS collegeName,
  hint, color, mime_type AS mimeType, file_size AS fileSize, content,
  (file_url IS NOT NULL AND file_url != '') AS hasFile,
  CASE WHEN item_type = 'link' THEN file_url ELSE NULL END AS fileUrl,
  created_by AS createdBy, updated_by AS updatedBy, created_at AS createdAt, updated_at AS updatedAt
  FROM visit_drive_items
`;

/**
 * Ensures every college in `colleges` has a folder under `parentId` in visit_drive_items.
 * Skips any college name (case-insensitive) that already exists as a folder at that level.
 */
async function ensureDefaultClientFolders(colleges = [], { parentId = "", createdBy = "System", color = "#5945ed" } = {}) {
  if (!Array.isArray(colleges) || colleges.length === 0) return [];
  const cleanParentId = String(parentId || "").trim();
  const [existingRows] = await pool.query(
    "SELECT name, college_name AS collegeName FROM visit_drive_items WHERE item_type = 'folder' AND parent_id = ?",
    [cleanParentId]
  );
  const existingSet = new Set();
  (existingRows || []).forEach((r) => {
    const n = (r.name || "").trim().toLowerCase();
    const c = (r.collegeName || "").trim().toLowerCase();
    if (n) existingSet.add(n);
    if (c) existingSet.add(c);
  });

  const createdItems = [];
  for (const col of colleges) {
    const colName = String(col || "").trim();
    if (!colName || existingSet.has(colName.toLowerCase())) continue;
    existingSet.add(colName.toLowerCase());
    const itemId = `folder_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await pool.query(
      `INSERT INTO visit_drive_items
        (id, item_type, parent_id, name, college_name, hint, color, created_by, updated_by)
       VALUES (?, 'folder', ?, ?, ?, 'Client College Folder', ?, ?, ?)`,
      [itemId, cleanParentId, colName, colName, color, createdBy, createdBy]
    );
    const [rows] = await pool.query(`${DRIVE_META_SELECT} WHERE id = ? LIMIT 1`, [itemId]);
    if (rows && rows[0]) createdItems.push(rows[0]);
  }
  return createdItems;
}

// Ensure database exists (when running locally/on fresh DB) and initialize all tables & migrations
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

// Google Sheets sync removed as requested
async function syncToGoogleSheet(payload) {
  // No-op: Data is kept purely in the MySQL database
  return;
}

function safeJsonParse(val, fallback) {
  if (!val) return fallback;
  if (typeof val === "object") return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

function countMarkedStudents(attRaw) {
  const parsed = safeJsonParse(attRaw, null);
  if (Array.isArray(parsed)) return parsed.length;
  if (parsed && typeof parsed === "object") {
    const uniq = new Set();
    Object.values(parsed).forEach((arr) => {
      if (Array.isArray(arr)) arr.forEach((id) => uniq.add(String(id)));
    });
    return uniq.size;
  }
  return 0;
}

async function createNotification({
  id,
  type = "info",
  title,
  message,
  targetRoles = "admin,coordinator",
  targetUserId = "",
  collegeName = "",
  linkPanel = "",
  linkSubtab = "",
  actorName = ""
}) {
  try {
    const notifId = id || `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await pool.query(
      `INSERT INTO notifications
        (id, type, title, message, target_roles, target_user_id, college_name, link_panel, link_subtab, actor_name, read_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         message = VALUES(message),
         read_by = JSON_ARRAY(),
         created_at = CURRENT_TIMESTAMP`,
      [notifId, type, title, message, targetRoles, targetUserId, collegeName, linkPanel, linkSubtab, actorName, JSON.stringify([])]
    );
  } catch (err) {
    console.warn("[Notification] Insert warning:", err.message);
  }
}

// Health check
app.get("/api/health", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT 1 AS alive");
    res.json({
      ok: true,
      database: "connected",
      mode: useTiDB ? "TiDB Cloud" : "Local MySQL Workbench",
      host: dbConfig.host,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Google Sign-In public Client ID config
app.get("/api/auth/google-config", (req, res) => {
  const clientId = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || "").trim();
  res.json({ ok: true, clientId });
});

// Verify Google ID Token via Google's tokeninfo endpoint and match against registered TiDB/MySQL users
app.post("/api/auth/google", async (req, res) => {
  const { credential } = req.body || {};
  if (!credential || typeof credential !== "string") {
    return res.status(400).json({ ok: false, error: "Google credential token is required" });
  }

  try {
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    const tokenInfo = await verifyRes.json().catch(() => ({}));

    if (!verifyRes.ok || !tokenInfo || !tokenInfo.email) {
      return res.status(401).json({
        ok: false,
        error: "Invalid or expired Google sign-in token. Please try again."
      });
    }

    const emailVerified = tokenInfo.email_verified === true || tokenInfo.email_verified === "true";
    if (!emailVerified) {
      return res.status(401).json({
        ok: false,
        error: "Your Google account email is not verified."
      });
    }

    const expectedClientId = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || "").trim();
    if (expectedClientId && tokenInfo.aud !== expectedClientId) {
      return res.status(401).json({
        ok: false,
        error: "Google sign-in token audience mismatch."
      });
    }

    const email = String(tokenInfo.email).trim().toLowerCase();
    const [rows] = await pool.query(
      `SELECT id, role, name, first_name AS firstName, last_name AS lastName, username, email, phone, password, department, dob, gender, avatar, clients
       FROM users
       WHERE LOWER(TRIM(email)) = ?
       LIMIT 1`,
      [email]
    );

    if (!rows || rows.length === 0) {
      return res.status(403).json({
        ok: false,
        error: `No account is registered for "${email}". Ask an Admin to add your email in Manage Users, or sign in with Username & Password.`
      });
    }

    const matched = rows[0];
    res.json({
      ok: true,
      user: {
        ...matched,
        avatar: matched.avatar || tokenInfo.picture || null,
        clients: (matched.clients || "").split(",").map((s) => s.trim()).filter(Boolean)
      }
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Google verification failed: " + err.message });
  }
});

// 1. GET ALL PORTAL DATA (Users, Clients, Reports, Training)
app.get("/api/all", async (req, res) => {
  try {
    const [users] = await pool.query("SELECT id, role, name, first_name AS firstName, last_name AS lastName, username, email, phone, password, department, dob, gender, avatar, clients FROM users");
    const [clientsRows] = await pool.query("SELECT name FROM clients ORDER BY name ASC");
    const [trainingProgramsRows] = await pool.query("SELECT id, name, syllabus_name AS syllabusName, syllabus_url AS syllabusUrl FROM training_programs ORDER BY name ASC").catch(() => [[]]);
    const [collegeTrainingsRows] = await pool.query("SELECT id, college_name AS collegeName, training_name AS trainingName FROM college_trainings ORDER BY training_name ASC").catch(() => [[]]);
    const [trainersRows] = await pool.query("SELECT id, name, expertise, created_at AS createdAt FROM trainers ORDER BY name ASC").catch(() => [[]]);
    const [studentsRows] = await pool.query("SELECT id, college_name AS collegeName, year, sem, batch, status, department, register_no AS registerNo, student_name AS studentName, email, phone, created_at AS createdAt FROM students ORDER BY student_name ASC").catch(() => [[]]);
    const [studentPromotionRows] = await pool.query("SELECT id, college_name AS collegeName, mode, from_year AS fromYear, from_sem AS fromSem, to_year AS toYear, to_sem AS toSem, student_count AS studentCount, promoted_by AS promotedBy, notes, created_at AS createdAt FROM student_promotions ORDER BY created_at DESC LIMIT 100").catch(() => [[]]);
    const [studentBatchRows] = await pool.query("SELECT id, name, created_at AS createdAt FROM student_batches ORDER BY name ASC").catch(() => [[]]);
    const [training] = await pool.query("SELECT id, training_type AS trainingType, duration, start_date AS startDate, end_date AS endDate, time, college_name AS collegeName, year, sem, training, strength, trainer, attendance, assigned_ao_id AS assignedAoId, assigned_ao_name AS assignedAoName, attendance_deadline_date AS attendanceDeadlineDate, attendance_end_date AS attendanceEndDate, attendance_deadline_time AS attendanceDeadlineTime, extension_requests AS extensionRequests, timing_history AS timingHistory, created_at AS createdAt FROM training_details ORDER BY created_at DESC");
    const [visits] = await pool.query("SELECT id, visit_type AS visitType, start_date AS startDate, end_date AS endDate, duration, college_name AS collegeName, training, strength, details, document_name AS documentName, document_url AS documentUrl, created_at AS createdAt FROM college_visits ORDER BY created_at DESC");
    const [resolutions] = await pool.query("SELECT id, report_id AS reportId, client_name AS clientName, report_date AS reportDate, status, remarks, updated_by AS updatedBy, updated_at AS updatedAt FROM grievance_resolutions").catch(() => [[]]);
    const [scheduleRows] = await pool.query("SELECT id, client_name AS clientName, title, content, updated_by AS updatedBy, updated_at AS updatedAt FROM training_schedule").catch(() => [[]]);
    const [visitNotesRows] = await pool.query("SELECT id, client_name AS clientName, title, content, documents, updated_by AS updatedBy, updated_at AS updatedAt FROM visit_notes").catch(() => [[]]);
    const [visitDriveRows] = await pool.query(
      `SELECT id, item_type AS itemType, parent_id AS parentId, name, college_name AS collegeName, hint, color, mime_type AS mimeType, file_size AS fileSize, content,
       (file_url IS NOT NULL AND file_url != '') AS hasFile,
       CASE WHEN item_type = 'link' THEN file_url ELSE NULL END AS fileUrl,
       created_by AS createdBy, updated_by AS updatedBy, created_at AS createdAt, updated_at AS updatedAt
       FROM visit_drive_items
       ORDER BY (item_type = 'folder') DESC, updated_at DESC, name ASC`
    ).catch(() => [[]]);
    const [notificationRows] = await pool.query(
      `SELECT id, type, title, message, target_roles AS targetRoles, target_user_id AS targetUserId,
       college_name AS collegeName, link_panel AS linkPanel, link_subtab AS linkSubtab,
       actor_name AS actorName, read_by AS readBy, created_at AS createdAt
       FROM notifications
       ORDER BY created_at DESC
       LIMIT 100`
    ).catch(() => [[]]);

    const [reports] = await pool.query("SELECT id, faculty_id AS facultyId, DATE_FORMAT(report_date, '%Y-%m-%d') AS date, updated_at AS updatedAt FROM reports ORDER BY report_date DESC");
    const [clientItems] = await pool.query("SELECT report_id, client_name, act_y1_status, act_y1_remarks, act_y2_status, act_y2_remarks, act_y3_status, act_y3_remarks, act_y4_status, act_y4_remarks, calendar_status, calendar_remarks, grievance_status, grievance FROM report_clients").catch(() => {
      return pool.query("SELECT report_id, client_name, act_y1_status, act_y1_remarks, act_y2_status, act_y2_remarks, act_y3_status, act_y3_remarks, calendar_status, calendar_remarks, grievance_status, grievance FROM report_clients");
    });
    const [rolePermRows] = await pool.query("SELECT role, pages FROM role_permissions").catch(() => [[]]);
    const [navigatorRows] = await pool.query(
      "SELECT id, title, columns_json AS columnsJson, rows_json AS rowsJson, sort_order AS sortOrder, updated_by AS updatedBy, updated_at AS updatedAt FROM easy_navigator_tables ORDER BY sort_order ASC, id ASC"
    ).catch(() => [[]]);
    const navigatorTables = (navigatorRows || []).map((t) => {
      const parsedCols = safeJsonParse(t.columnsJson, null);
      const parsedRows = safeJsonParse(t.rowsJson, []);
      return {
        id: t.id,
        title: t.title,
        ...(Array.isArray(parsedCols) && parsedCols.length > 0 ? { columns: parsedCols } : {}),
        rows: Array.isArray(parsedRows) ? parsedRows : [],
        updatedBy: t.updatedBy || "",
        updatedAt: t.updatedAt
      };
    });
    const rolePermissions = {};
    (rolePermRows || []).forEach((rp) => {
      try {
        rolePermissions[rp.role] = typeof rp.pages === 'string' ? JSON.parse(rp.pages) : rp.pages;
      } catch (e) {
        rolePermissions[rp.role] = [];
      }
    });

    const reportsMap = {};
    reports.forEach((r) => {
      reportsMap[r.id] = {
        id: r.id,
        facultyId: r.facultyId,
        date: r.date,
        updatedAt: r.updatedAt,
        clients: []
      };
    });

    clientItems.forEach((c) => {
      if (reportsMap[c.report_id]) {
        reportsMap[c.report_id].clients.push({
          name: c.client_name,
          activityYears: {
            y1: { status: c.act_y1_status || "", remarks: c.act_y1_remarks || "" },
            y2: { status: c.act_y2_status || "", remarks: c.act_y2_remarks || "" },
            y3: { status: c.act_y3_status || "", remarks: c.act_y3_remarks || "" },
            y4: { status: c.act_y4_status || "", remarks: c.act_y4_remarks || "" }
          },
          calendarStatus: c.calendar_status || "",
          calendarRemarks: c.calendar_remarks || "",
          grievanceStatus: c.grievance_status || "",
          grievance: c.grievance || ""
        });
      }
    });

    res.json({
      ok: true,
      users: users.map((u) => ({
        ...u,
        clients: (u.clients || "").split(",").map((s) => s.trim()).filter(Boolean)
      })),
      customClients: clientsRows.map((c) => c.name),
      trainingPrograms: (trainingProgramsRows || []).map((t) => ({
        id: t.id,
        name: t.name,
        syllabusName: t.syllabusName || null,
        syllabusUrl: t.syllabusUrl || null
      })),
      collegeTrainings: collegeTrainingsRows || [],
      trainers: (trainersRows || []).map((tr) => ({ id: tr.id, name: tr.name, expertise: tr.expertise || '' })),
      students: studentsRows || [],
      studentPromotions: studentPromotionRows || [],
      studentBatches: studentBatchRows || [],
      reports: Object.values(reportsMap),
      trainingDetails: training,
      collegeVisits: visits,
      grievanceResolutions: resolutions,
      trainingSchedules: scheduleRows || [],
      trainingSchedule: scheduleRows && scheduleRows[0] ? scheduleRows[0] : { id: 'default', clientName: '', title: 'Training Schedule', content: '', updatedBy: '', updatedAt: null },
      visitNotesList: visitNotesRows || [],
      visitDriveItems: visitDriveRows || [],
      notifications: notificationRows || [],
      navigatorTables,
      rolePermissions: Object.keys(rolePermissions).length > 0 ? rolePermissions : {
        admin: [
          'dashboard', 'dashboard_acg', 'dashboard_training',
          'acg', 'acg_log', 'acg_submissions', 'acg_grievance',
          'training', 'training_schedule', 'training_online', 'training_offline', 'training_mark', 'training_summary',
          'visits', 'visits_inbound', 'visits_outbound', 'visits_notes',
          'navigator',
          'master-filter',
          'users'
        ],
        coordinator: [
          'dashboard', 'dashboard_acg', 'dashboard_training',
          'acg', 'acg_log', 'acg_submissions', 'acg_grievance',
          'training', 'training_schedule', 'training_online', 'training_offline', 'training_mark', 'training_summary',
          'visits', 'visits_inbound', 'visits_outbound', 'visits_notes',
          'navigator',
          'master-filter'
        ],
        trainer: [
          'dashboard', 'dashboard_training',
          'training', 'training_online', 'training_offline', 'training_mark'
        ],
        ao: [
          'training', 'training_mark'
        ]
      }
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 2. SAVE OR UPDATE REPORT (Dual Save: MySQL + Google Sheet)
app.post("/api/reports", async (req, res) => {
  const { report, faculty } = req.body;
  if (!report || !report.facultyId || !report.date) {
    return res.status(400).json({ ok: false, error: "Missing report payload" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const reportDate = (report.date || "").toString().slice(0, 10);

    // Check if a report already exists for this ID or for this faculty & date
    const [existingReports] = await conn.query(
      "SELECT id FROM reports WHERE id = ? OR (faculty_id = ? AND DATE(report_date) = DATE(?)) LIMIT 1",
      [report.id || "", report.facultyId, reportDate]
    );

    let actualReportId;
    if (existingReports.length > 0) {
      actualReportId = existingReports[0].id;
      await conn.query(
        "UPDATE reports SET report_date = ?, updated_at = NOW() WHERE id = ?",
        [reportDate, actualReportId]
      );
    } else {
      actualReportId = report.id || `r-${Date.now()}`;
      await conn.query(
        "INSERT INTO reports (id, faculty_id, report_date, updated_at) VALUES (?, ?, ?, NOW())",
        [actualReportId, report.facultyId, reportDate]
      );
    }

    // Delete existing client items for this report in MySQL
    await conn.query("DELETE FROM report_clients WHERE report_id = ?", [actualReportId]);

    // Insert updated client items into MySQL
    if (Array.isArray(report.clients) && report.clients.length > 0) {
      const values = report.clients.map((c) => {
        const y1 = (c.activityYears && c.activityYears.y1) || {};
        const y2 = (c.activityYears && c.activityYears.y2) || {};
        const y3 = (c.activityYears && c.activityYears.y3) || {};
        const y4 = (c.activityYears && c.activityYears.y4) || {};
        return [
          actualReportId,
          c.name,
          y1.status || "",
          y1.remarks || "",
          y2.status || "",
          y2.remarks || "",
          y3.status || "",
          y3.remarks || "",
          y4.status || "",
          y4.remarks || "",
          c.calendarStatus || "",
          c.calendarRemarks || "",
          c.grievanceStatus || "",
          c.grievance || ""
        ];
      });

      await conn.query(
        `INSERT INTO report_clients (
          report_id, client_name,
          act_y1_status, act_y1_remarks,
          act_y2_status, act_y2_remarks,
          act_y3_status, act_y3_remarks,
          act_y4_status, act_y4_remarks,
          calendar_status, calendar_remarks,
          grievance_status, grievance
        ) VALUES ?`,
        [values]
      ).catch(async () => {
        // Fallback for earlier schema if act_y4 not yet populated
        const fallbackValues = report.clients.map((c) => {
          const y1 = (c.activityYears && c.activityYears.y1) || {};
          const y2 = (c.activityYears && c.activityYears.y2) || {};
          const y3 = (c.activityYears && c.activityYears.y3) || {};
          return [
            actualReportId,
            c.name,
            y1.status || "",
            y1.remarks || "",
            y2.status || "",
            y2.remarks || "",
            y3.status || "",
            y3.remarks || "",
            c.calendarStatus || "",
            c.calendarRemarks || "",
            c.grievanceStatus || "",
            c.grievance || ""
          ];
        });
        return conn.query(
          `INSERT INTO report_clients (
            report_id, client_name,
            act_y1_status, act_y1_remarks,
            act_y2_status, act_y2_remarks,
            act_y3_status, act_y3_remarks,
            calendar_status, calendar_remarks,
            grievance_status, grievance
          ) VALUES ?`,
          [fallbackValues]
        );
      });
    }

    await conn.commit();

    // Notify Admin & Co-ordinator when a grievance is logged in this report
    if (Array.isArray(report.clients)) {
      const actor = (faculty && (faculty.name || faculty.username)) || report.facultyId || "Faculty";
      for (const c of report.clients) {
        const gText = (c.grievance || "").trim();
        if (gText || c.grievanceStatus === "yes") {
          await createNotification({
            id: `griev_${actualReportId}_${String(c.name || "").replace(/[^a-zA-Z0-9_-]/g, "_")}`,
            type: "grievance",
            title: `Grievance Logged — ${c.name}`,
            message: `${gText || "Grievance flagged"} (${reportDate}) • By ${actor}`,
            targetRoles: "admin,coordinator",
            collegeName: c.name || "",
            linkPanel: "acg",
            linkSubtab: "grievance",
            actorName: actor
          });
        }
      }
    }

    // Dual Sync: Save directly into Google Sheet
    syncToGoogleSheet({
      action: "saveReport",
      report: {
        id: actualReportId,
        facultyId: report.facultyId,
        date: reportDate,
        clients: report.clients
      },
      faculty: faculty || {}
    });

    res.json({ ok: true, reportId: actualReportId });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
});

// 3. USERS MANAGEMENT (Dual Save: MySQL + Google Sheet)
app.post("/api/users", async (req, res) => {
  const { id, role, name, firstName, lastName, username, email, phone, password, department, dob, gender, avatar, clients } = req.body;
  const fName = (firstName || "").trim();
  const lName = (lastName || "").trim();
  const fullName = (name || `${fName} ${lName}`).trim();
  const uName = (username || "").trim();
  const uEmail = (email || "").trim().toLowerCase();
  const uPhone = (phone || "").trim();
  const uPass = (password || "").trim();
  const uDept = (department || "").trim();
  const uDob = (dob || "").trim();
  const uGender = (gender || "").trim();
  const uAvatar = avatar || null;

  if (!fullName || !uName || !uPass) {
    return res.status(400).json({ ok: false, error: "Name, username and password are required" });
  }
  const userId = id || `u-${Date.now()}`;
  const clientsArr = Array.isArray(clients) ? clients : (clients || "").split(",").map((s) => s.trim()).filter(Boolean);
  const clientsStr = clientsArr.join(", ");

  try {
    await pool.query(
      `INSERT INTO users (id, role, name, first_name, last_name, username, email, phone, password, department, dob, gender, avatar, clients)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         role = VALUES(role),
         name = VALUES(name),
         first_name = VALUES(first_name),
         last_name = VALUES(last_name),
         username = VALUES(username),
         email = VALUES(email),
         phone = VALUES(phone),
         password = VALUES(password),
         department = VALUES(department),
         dob = VALUES(dob),
         gender = VALUES(gender),
         avatar = VALUES(avatar),
         clients = VALUES(clients)`,
      [userId, role || "faculty", fullName, fName, lName, uName, uEmail, uPhone, uPass, uDept || "General", uDob, uGender, uAvatar, clientsStr]
    );

    // Dual Sync: Create faculty in Google Sheet
    syncToGoogleSheet({
      action: "createFaculty",
      faculty: {
        id: userId,
        role: role || "faculty",
        name: fullName,
        firstName: fName,
        lastName: lName,
        username: uName,
        email: uEmail,
        password: uPass,
        department: uDept || "General",
        dob: uDob,
        gender: uGender,
        clients: clientsArr
      }
    });

    res.json({ ok: true, userId });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 3B. BULK IMPORT USERS (Excel / CSV)
app.post("/api/users/bulk", async (req, res) => {
  const { users } = req.body;
  if (!Array.isArray(users) || users.length === 0) {
    return res.status(400).json({ ok: false, error: "users array is required" });
  }

  try {
    const [existingRows] = await pool.query("SELECT id, username FROM users");
    const idByUsername = new Map();
    (existingRows || []).forEach((r) => {
      if (r.username) idByUsername.set(r.username.trim().toLowerCase(), r.id);
    });

    let count = 0;
    let skipped = 0;

    for (let i = 0; i < users.length; i++) {
      const u = users[i] || {};
      const fName = String(u.firstName || "").trim();
      const lName = String(u.lastName || "").trim();
      const fullName = String(u.name || `${fName} ${lName}`).trim();
      const uName = String(u.username || "").trim();
      const uPass = String(u.password || "").trim();

      if (!fullName || !uName || !uPass) {
        skipped++;
        continue;
      }

      const rawRole = String(u.role || "coordinator").trim().toLowerCase();
      const validRole = ["admin", "coordinator", "trainer", "ao", "faculty"].includes(rawRole)
        ? (rawRole === "faculty" ? "coordinator" : rawRole)
        : "coordinator";

      const existingId = idByUsername.get(uName.toLowerCase());
      const userId = u.id || existingId || `u-${validRole}-${Date.now()}-${i}`;
      idByUsername.set(uName.toLowerCase(), userId);

      const uEmail = String(u.email || "").trim().toLowerCase();
      const uPhone = String(u.phone || "").trim();
      const uDept = String(u.department || "General").trim();
      const uDob = String(u.dob || "").trim();
      const uGender = String(u.gender || "").trim();
      const clientsArr = Array.isArray(u.clients)
        ? u.clients
        : String(u.clients || "").split(",").map((s) => s.trim()).filter(Boolean);
      const clientsStr = clientsArr.join(", ");

      await pool.query(
        `INSERT INTO users (id, role, name, first_name, last_name, username, email, phone, password, department, dob, gender, clients)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           role = VALUES(role),
           name = VALUES(name),
           first_name = VALUES(first_name),
           last_name = VALUES(last_name),
           username = VALUES(username),
           email = VALUES(email),
           phone = VALUES(phone),
           password = VALUES(password),
           department = VALUES(department),
           dob = VALUES(dob),
           gender = VALUES(gender),
           clients = VALUES(clients)`,
        [userId, validRole, fullName, fName, lName, uName, uEmail, uPhone, uPass, uDept, uDob, uGender, clientsStr]
      );
      count++;
    }

    res.json({ ok: true, count, skipped });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/users/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM users WHERE id = ?", [id]);
    // Dual Sync: Delete from Google Sheet
    syncToGoogleSheet({ action: "deleteFaculty", facultyId: id });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 4. TRAINING DETAILS: ADD / UPDATE
app.post("/api/training", async (req, res) => {
  const { trainingRow } = req.body;
  if (!trainingRow || !trainingRow.collegeName) {
    return res.status(400).json({ ok: false, error: "Missing training row" });
  }

  try {
    const rowId = trainingRow.id || `tr-${Date.now()}`;
    const [existingTrainingRows] = await pool.query(
      "SELECT attendance, extension_requests AS extensionRequests FROM training_details WHERE id = ? LIMIT 1",
      [rowId]
    ).catch(() => [[]]);
    const prevTraining = existingTrainingRows && existingTrainingRows[0] ? existingTrainingRows[0] : null;

    const attendanceVal = typeof trainingRow.attendance === 'object' && trainingRow.attendance !== null
      ? JSON.stringify(trainingRow.attendance)
      : (trainingRow.attendance || null);

    const extensionReqsVal = trainingRow.extensionRequests
      ? (typeof trainingRow.extensionRequests === 'object' ? JSON.stringify(trainingRow.extensionRequests) : trainingRow.extensionRequests)
      : null;

    const timingHistVal = trainingRow.timingHistory
      ? (typeof trainingRow.timingHistory === 'object' ? JSON.stringify(trainingRow.timingHistory) : trainingRow.timingHistory)
      : null;

    await pool.query(
      `INSERT INTO training_details (id, training_type, duration, start_date, end_date, time, college_name, year, sem, training, strength, trainer, attendance, assigned_ao_id, assigned_ao_name, attendance_deadline_date, attendance_end_date, attendance_deadline_time, extension_requests, timing_history)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         training_type = VALUES(training_type),
         duration = VALUES(duration),
         start_date = VALUES(start_date),
         end_date = VALUES(end_date),
         time = VALUES(time),
         college_name = VALUES(college_name),
         year = VALUES(year),
         sem = VALUES(sem),
         training = VALUES(training),
         strength = VALUES(strength),
         trainer = VALUES(trainer),
         attendance = VALUES(attendance),
         assigned_ao_id = VALUES(assigned_ao_id),
         assigned_ao_name = VALUES(assigned_ao_name),
         attendance_deadline_date = VALUES(attendance_deadline_date),
         attendance_end_date = VALUES(attendance_end_date),
         attendance_deadline_time = VALUES(attendance_deadline_time),
         extension_requests = VALUES(extension_requests),
         timing_history = VALUES(timing_history)`,
      [
        rowId,
        trainingRow.trainingType || "online",
        trainingRow.duration || "",
        trainingRow.startDate || "",
        trainingRow.endDate || "",
        trainingRow.time || "",
        trainingRow.collegeName || "",
        trainingRow.year || "",
        trainingRow.sem || "",
        trainingRow.training || "",
        trainingRow.strength || "",
        trainingRow.trainer || "",
        attendanceVal,
        trainingRow.assignedAoId || "",
        trainingRow.assignedAoName || "",
        trainingRow.attendanceDeadlineDate || "",
        trainingRow.attendanceEndDate || "",
        trainingRow.attendanceDeadlineTime || "",
        extensionReqsVal,
        timingHistVal
      ]
    );

    // 1) Notify Admin & Co-ordinator when attendance is marked/updated
    const prevAttStr = prevTraining && prevTraining.attendance
      ? (typeof prevTraining.attendance === 'string' ? prevTraining.attendance : JSON.stringify(prevTraining.attendance))
      : '';
    const nextCount = countMarkedStudents(attendanceVal);
    if (attendanceVal && attendanceVal !== prevAttStr && nextCount > 0) {
      const actor = trainingRow.updatedBy || trainingRow.assignedAoName || "Marking Officer";
      await createNotification({
        type: "attendance",
        title: `Attendance Marked — ${trainingRow.collegeName}`,
        message: `${trainingRow.training || "Training"} (${trainingRow.year || "Batch"}) • ${nextCount} student(s) marked present by ${actor}`,
        targetRoles: "admin,coordinator",
        collegeName: trainingRow.collegeName || "",
        linkPanel: "mark-attendance",
        actorName: actor
      });
    }

    // 2) Notify on Extension Requests (AO -> Admin & Co-ordinator) and Extension Approvals/Rejections (Admin/Co-ordinator -> AO)
    const prevReqs = safeJsonParse(prevTraining?.extensionRequests, []);
    const nextReqs = safeJsonParse(extensionReqsVal, []);
    if (Array.isArray(nextReqs)) {
      for (const reqItem of nextReqs) {
        const prevItem = Array.isArray(prevReqs) ? prevReqs.find((p) => p.id === reqItem.id) : null;
        if (reqItem.status === "pending" && (!prevItem || prevItem.status !== "pending")) {
          const reqName = reqItem.requestedByName || reqItem.requestedBy || "Marking Officer";
          const dayInfo = reqItem.daySummary
            ? ` for ${reqItem.daySummary}`
            : reqItem.targetDate === "ALL"
            ? ` for ${reqItem.dayLabel || "All Frozen Days"}`
            : reqItem.dayLabel && reqItem.targetDate
            ? ` for ${reqItem.dayLabel} (${reqItem.targetDate})`
            : (reqItem.targetDate ? ` for ${reqItem.targetDate}` : "");
          await createNotification({
            id: `ext_req_${reqItem.id}`,
            type: "extension_request",
            title: `Extension Requested — ${trainingRow.collegeName}`,
            message: `${reqName} requested attendance extension for ${trainingRow.training || "Training"}${dayInfo}${reqItem.proposedTiming ? ` (${reqItem.proposedTiming})` : ""}`,
            targetRoles: "admin,coordinator",
            collegeName: trainingRow.collegeName || "",
            linkPanel: "mark-attendance",
            actorName: reqName
          });
        } else if (
          (reqItem.status === "accepted" || reqItem.status === "rejected") &&
          (!prevItem || prevItem.status !== reqItem.status)
        ) {
          const approved = reqItem.status === "accepted";
          const reviewer = reqItem.reviewedBy || "Co-ordinator";
          const dayInfo = reqItem.daySummary
            ? ` (${reqItem.daySummary})`
            : reqItem.targetDate === "ALL"
            ? ` (${reqItem.dayLabel || "All Frozen Days"})`
            : reqItem.dayLabel && reqItem.targetDate
            ? ` (${reqItem.dayLabel} • ${reqItem.targetDate})`
            : (reqItem.targetDate ? ` (${reqItem.targetDate})` : "");
          await createNotification({
            id: `ext_dec_${reqItem.id}_${reqItem.status}`,
            type: approved ? "extension_approved" : "extension_rejected",
            title: `${approved ? "Extension Approved" : "Extension Rejected"} — ${trainingRow.collegeName}`,
            message: approved
              ? `${trainingRow.training || "Training"}${dayInfo}: New timing assigned (${reqItem.newTiming || trainingRow.attendanceDeadlineTime || "Extended"}${reqItem.extendedDate ? ` on ${reqItem.extendedDate}` : ""}) by ${reviewer}`
              : `${trainingRow.training || "Training"}${dayInfo}: Extension request rejected by ${reviewer}`,
            targetRoles: "ao",
            targetUserId: reqItem.requestedBy || trainingRow.assignedAoId || "",
            collegeName: trainingRow.collegeName || "",
            linkPanel: "mark-attendance",
            actorName: reviewer
          });
        }
      }
    }

    // Parallel sync to Google Sheet
    syncToGoogleSheet({ action: "saveTrainingRow", trainingRow });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 5. TRAINING DETAILS: BULK SAVE (Excel Import)
app.post("/api/training/bulk", async (req, res) => {
  const { rows } = req.body;
  if (!Array.isArray(rows) || rows.length === 0) {
    return res.json({ ok: true, count: 0 });
  }

  try {
    const values = rows.map((r) => [
      r.id || `tr-import-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      r.trainingType || "online",
      r.duration || "",
      r.startDate || "",
      r.endDate || "",
      r.time || "",
      r.collegeName || "",
      r.year || "",
      r.sem || "",
      r.training || "",
      r.strength || "",
      r.trainer || ""
    ]);

    await pool.query(
      `INSERT INTO training_details (id, training_type, duration, start_date, end_date, time, college_name, year, sem, training, strength, trainer)
       VALUES ?
       ON DUPLICATE KEY UPDATE
         training_type = VALUES(training_type),
         duration = VALUES(duration),
         start_date = VALUES(start_date),
         end_date = VALUES(end_date),
         time = VALUES(time),
         college_name = VALUES(college_name),
         year = VALUES(year),
         sem = VALUES(sem),
         training = VALUES(training),
         strength = VALUES(strength),
         trainer = VALUES(trainer)`,
      [values]
    );

    // Parallel sync to Google Sheet
    syncToGoogleSheet({ action: "bulkSaveTrainingRows", rows });

    res.json({ ok: true, count: rows.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 6. TRAINING DETAILS: DELETE & BULK DELETE
app.delete("/api/training/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM training_details WHERE id = ?", [id]);
    syncToGoogleSheet({ action: "deleteTrainingRow", id });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/training/bulk-delete", async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.json({ ok: true, count: 0 });
  }
  try {
    await pool.query("DELETE FROM training_details WHERE id IN (?)", [ids]);
    syncToGoogleSheet({ action: "bulkDeleteTrainingRows", ids });
    res.json({ ok: true, count: ids.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 7. COLLEGE VISITS: ADD / UPDATE / DELETE / BULK DELETE
app.post("/api/visits", async (req, res) => {
  const { visitRow } = req.body;
  if (!visitRow || !visitRow.collegeName) {
    return res.status(400).json({ ok: false, error: "Missing college visit row" });
  }

  try {
    await pool.query(
      `INSERT INTO college_visits (id, visit_type, start_date, end_date, duration, college_name, training, strength, details, document_name, document_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         visit_type = VALUES(visit_type),
         start_date = VALUES(start_date),
         end_date = VALUES(end_date),
         duration = VALUES(duration),
         college_name = VALUES(college_name),
         training = VALUES(training),
         strength = VALUES(strength),
         details = VALUES(details),
         document_name = VALUES(document_name),
         document_url = VALUES(document_url)`,
      [
        visitRow.id || `vis-${Date.now()}`,
        visitRow.visitType || "our_faculty",
        visitRow.startDate || "",
        visitRow.endDate || "",
        visitRow.duration || "",
        visitRow.collegeName || "",
        visitRow.training || "",
        visitRow.strength || "",
        visitRow.details || "",
        visitRow.documentName || null,
        visitRow.documentUrl || null
      ]
    );

    syncToGoogleSheet({ action: "saveVisitRow", visitRow });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/visits/bulk", async (req, res) => {
  const { rows } = req.body;
  if (!Array.isArray(rows) || rows.length === 0) {
    return res.json({ ok: true, count: 0 });
  }

  try {
    const values = rows.map((r) => [
      r.id || `vis-import-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      r.visitType || "our_faculty",
      r.startDate || "",
      r.endDate || "",
      r.duration || "",
      r.collegeName || "",
      r.training || "",
      r.strength || "",
      r.details || "",
      r.documentName || null,
      r.documentUrl || null
    ]);

    await pool.query(
      `INSERT INTO college_visits (id, visit_type, start_date, end_date, duration, college_name, training, strength, details, document_name, document_url)
       VALUES ?
       ON DUPLICATE KEY UPDATE
         visit_type = VALUES(visit_type),
         start_date = VALUES(start_date),
         end_date = VALUES(end_date),
         duration = VALUES(duration),
         college_name = VALUES(college_name),
         training = VALUES(training),
         strength = VALUES(strength),
         details = VALUES(details),
         document_name = VALUES(document_name),
         document_url = VALUES(document_url)`,
      [values]
    );

    syncToGoogleSheet({ action: "bulkSaveVisitRows", rows });

    res.json({ ok: true, count: rows.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/visits/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM college_visits WHERE id = ?", [id]);
    syncToGoogleSheet({ action: "deleteVisitRow", id });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/visits/bulk-delete", async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.json({ ok: true, count: 0 });
  }
  try {
    await pool.query("DELETE FROM college_visits WHERE id IN (?)", [ids]);
    syncToGoogleSheet({ action: "bulkDeleteVisitRows", ids });
    res.json({ ok: true, count: ids.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 8. GRIEVANCE RESOLUTIONS: SAVE / UPDATE
app.post("/api/grievances/resolve", async (req, res) => {
  const { clientName, reportDate, status, remarks, updatedBy } = req.body;
  if (!clientName || !reportDate) {
    return res.status(400).json({ ok: false, error: "Missing clientName or reportDate" });
  }

  const id = `gr-${clientName.replace(/\s+/g, '_')}-${reportDate}`;
  try {
    await pool.query(
      `INSERT INTO grievance_resolutions (id, client_name, report_date, status, remarks, updated_by)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         status = VALUES(status),
         remarks = VALUES(remarks),
         updated_by = VALUES(updated_by),
         updated_at = NOW()`,
      [id, clientName, reportDate, status || "not_solved", remarks || "", updatedBy || ""]
    );

    // Sync grievance resolution update to Google Sheet
    syncToGoogleSheet({
      action: "saveGrievanceResolution",
      resolution: {
        id,
        clientName,
        reportDate,
        status: status || "not_solved",
        remarks: remarks || "",
        updatedBy: updatedBy || "",
        updatedAt: new Date().toISOString()
      }
    });

    res.json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 9. CLIENT COLLEGES: ADD / DELETE
app.post("/api/clients", async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ ok: false, error: "Client name required" });
  try {
    const cleanName = name.trim();
    await pool.query("INSERT IGNORE INTO clients (name) VALUES (?)", [cleanName]);
    await ensureDefaultClientFolders([cleanName], { createdBy: "System" }).catch(() => {});
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/clients/:name", async (req, res) => {
  const { name } = req.params;
  try {
    await pool.query("DELETE FROM clients WHERE name = ?", [name]);
    await pool.query("DELETE FROM college_trainings WHERE college_name = ?", [name]).catch(() => {});
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 10. TRAINING PROGRAMS DIRECTORY: ADD / UPDATE / DELETE
app.post("/api/training-programs", async (req, res) => {
  const { name, syllabusName, syllabusUrl } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ ok: false, error: "Training program name is required" });
  }
  try {
    await pool.query(
      "INSERT INTO training_programs (name, syllabus_name, syllabus_url) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE syllabus_name = VALUES(syllabus_name), syllabus_url = VALUES(syllabus_url)",
      [name.trim(), syllabusName || null, syllabusUrl || null]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.put("/api/training-programs/:id", async (req, res) => {
  const { id } = req.params;
  const { name, syllabusName, syllabusUrl } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ ok: false, error: "Training program name is required" });
  }
  try {
    // Get old name first to cascade to college_trainings
    const [existing] = await pool.query("SELECT name FROM training_programs WHERE id = ?", [id]);
    const oldName = existing && existing[0] ? existing[0].name : null;

    if (syllabusName !== undefined && syllabusUrl !== undefined) {
      await pool.query(
        "UPDATE training_programs SET name = ?, syllabus_name = ?, syllabus_url = ? WHERE id = ?",
        [name.trim(), syllabusName || null, syllabusUrl || null, id]
      );
    } else {
      await pool.query("UPDATE training_programs SET name = ? WHERE id = ?", [name.trim(), id]);
    }

    if (oldName && oldName !== name.trim()) {
      await pool.query("UPDATE college_trainings SET training_name = ? WHERE training_name = ?", [name.trim(), oldName]).catch(() => {});
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/training-programs/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const [existing] = await pool.query("SELECT name FROM training_programs WHERE id = ?", [id]);
    const oldName = existing && existing[0] ? existing[0].name : null;

    await pool.query("DELETE FROM training_programs WHERE id = ?", [id]);
    if (oldName) {
      await pool.query("DELETE FROM college_trainings WHERE training_name = ?", [oldName]).catch(() => {});
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 11. COLLEGE TRAINING MAPPINGS: ADD / BULK ADD / UPDATE / DELETE
app.post("/api/college-trainings", async (req, res) => {
  const { collegeName, trainingName } = req.body;
  if (!collegeName || !trainingName) {
    return res.status(400).json({ ok: false, error: "Both collegeName and trainingName are required" });
  }
  try {
    await pool.query(
      "INSERT IGNORE INTO college_trainings (college_name, training_name) VALUES (?, ?)",
      [collegeName.trim(), trainingName.trim()]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/college-trainings/bulk", async (req, res) => {
  const { collegeName, trainingNames } = req.body;
  if (!collegeName || !Array.isArray(trainingNames) || trainingNames.length === 0) {
    return res.status(400).json({ ok: false, error: "collegeName and trainingNames array required" });
  }
  try {
    const values = trainingNames.map((tName) => [collegeName.trim(), tName.trim()]);
    await pool.query(
      "INSERT IGNORE INTO college_trainings (college_name, training_name) VALUES ?",
      [values]
    );
    res.json({ ok: true, count: values.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Set / Sync complete list of mapped trainings for a college
app.post("/api/college-trainings/sync", async (req, res) => {
  const { collegeName, trainingNames } = req.body;
  if (!collegeName || !Array.isArray(trainingNames)) {
    return res.status(400).json({ ok: false, error: "collegeName and trainingNames array required" });
  }
  try {
    await pool.query("DELETE FROM college_trainings WHERE college_name = ?", [collegeName.trim()]);
    if (trainingNames.length > 0) {
      const values = trainingNames.map((tName) => [collegeName.trim(), tName.trim()]);
      await pool.query(
        "INSERT IGNORE INTO college_trainings (college_name, training_name) VALUES ?",
        [values]
      );
    }
    res.json({ ok: true, collegeName, count: trainingNames.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.put("/api/college-trainings/:id", async (req, res) => {
  const { id } = req.params;
  const { collegeName, trainingName } = req.body;
  if (!collegeName || !trainingName) {
    return res.status(400).json({ ok: false, error: "Both collegeName and trainingName are required" });
  }
  try {
    await pool.query(
      "UPDATE college_trainings SET college_name = ?, training_name = ? WHERE id = ?",
      [collegeName.trim(), trainingName.trim(), id]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/college-trainings/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM college_trainings WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 10. TRAINERS MANAGEMENT (Add, Edit, Delete Trainers with Expertise)
app.post("/api/trainers", async (req, res) => {
  const { name, expertise } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ ok: false, error: "Trainer name is required" });
  }
  try {
    await pool.query(
      "INSERT INTO trainers (name, expertise) VALUES (?, ?) ON DUPLICATE KEY UPDATE expertise = VALUES(expertise)",
      [name.trim(), (expertise || "").trim()]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.put("/api/trainers/:id", async (req, res) => {
  const { id } = req.params;
  const { name, expertise } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ ok: false, error: "Trainer name is required" });
  }
  try {
    await pool.query(
      "UPDATE trainers SET name = ?, expertise = ? WHERE id = ?",
      [name.trim(), (expertise || "").trim(), id]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/trainers/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM trainers WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

function defaultSemForYear(year) {
  const y = String(year || "").trim().toLowerCase();
  if (y === "first year" || y === "1st year" || y === "1") return "Sem 1";
  if (y === "second year" || y === "2nd year" || y === "2") return "Sem 3";
  if (y === "third year" || y === "3rd year" || y === "3") return "Sem 5";
  if (y === "fourth year" || y === "4th year" || y === "4") return "Sem 7";
  return "";
}

function normalizeAcademicYear(year) {
  const y = String(year || "").trim().toLowerCase();
  if (y === "first year" || y === "1st year" || y === "1") return "First Year";
  if (y === "second year" || y === "2nd year" || y === "2") return "Second Year";
  if (y === "third year" || y === "3rd year" || y === "3") return "Third Year";
  if (y === "fourth year" || y === "4th year" || y === "4") return "Fourth Year";
  return String(year || "").trim();
}

function getNextSemesterTarget(currentYear, currentSem) {
  const semOrder = [
    { year: "First Year", sem: "Sem 1" },
    { year: "First Year", sem: "Sem 2" },
    { year: "Second Year", sem: "Sem 3" },
    { year: "Second Year", sem: "Sem 4" },
    { year: "Third Year", sem: "Sem 5" },
    { year: "Third Year", sem: "Sem 6" },
    { year: "Fourth Year", sem: "Sem 7" },
    { year: "Fourth Year", sem: "Sem 8" }
  ];
  const cleanSem = String(currentSem || "").trim();
  const cleanYear = normalizeAcademicYear(currentYear);
  const idx = semOrder.findIndex(
    (s) => s.sem.toLowerCase() === cleanSem.toLowerCase()
  );
  if (idx >= 0) {
    if (idx + 1 < semOrder.length) {
      return { ...semOrder[idx + 1], status: "active" };
    }
    return { year: "Graduated", sem: "Completed", status: "graduated" };
  }
  const fallbackSem = defaultSemForYear(cleanYear);
  const fallbackIdx = semOrder.findIndex((s) => s.sem === fallbackSem);
  if (fallbackIdx >= 0 && fallbackIdx + 1 < semOrder.length) {
    return { ...semOrder[fallbackIdx + 1], status: "active" };
  }
  return { year: "Graduated", sem: "Completed", status: "graduated" };
}

function getNextYearTarget(currentYear, currentSem) {
  const cleanYear = normalizeAcademicYear(currentYear);
  const semNumMatch = String(currentSem || "").match(/\d+/);
  const isEvenSem = semNumMatch ? Number(semNumMatch[0]) % 2 === 0 : false;
  switch (cleanYear) {
    case "First Year":
      return { year: "Second Year", sem: isEvenSem ? "Sem 4" : "Sem 3", status: "active" };
    case "Second Year":
      return { year: "Third Year", sem: isEvenSem ? "Sem 6" : "Sem 5", status: "active" };
    case "Third Year":
      return { year: "Fourth Year", sem: isEvenSem ? "Sem 8" : "Sem 7", status: "active" };
    case "Fourth Year":
      return { year: "Graduated", sem: "Completed", status: "graduated" };
    default:
      return null;
  }
}

// 11. STUDENTS DIRECTORY: ADD, EDIT, DELETE, BULK ADD, PROMOTE (YEAR / SEM)
app.post("/api/students", async (req, res) => {
  const { collegeName, year, sem, batch, status, department, registerNo, studentName, email, phone } = req.body;
  if (!collegeName || !year || !department || !studentName || !studentName.trim()) {
    return res.status(400).json({ ok: false, error: "College, Year, Department and Student Name are required" });
  }
  const cleanYear = normalizeAcademicYear(year);
  const cleanSem = (sem || "").trim() || defaultSemForYear(cleanYear);
  const cleanStatus = (status || "").trim() || (cleanYear === "Graduated" ? "graduated" : "active");
  try {
    const [result] = await pool.query(
      `INSERT INTO students (college_name, year, sem, batch, department, register_no, student_name, email, phone, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        collegeName.trim(),
        cleanYear,
        cleanSem,
        (batch || "").trim(),
        department.trim(),
        (registerNo || "").trim(),
        studentName.trim(),
        (email || "").trim(),
        (phone || "").trim(),
        cleanStatus
      ]
    );
    res.json({ ok: true, id: result.insertId });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/students/bulk", async (req, res) => {
  const { students } = req.body;
  if (!Array.isArray(students) || students.length === 0) {
    return res.status(400).json({ ok: false, error: "Students array is required" });
  }
  try {
    const values = students
      .filter((s) => s.collegeName && s.year && s.department && s.studentName && s.studentName.trim())
      .map((s) => {
        const cleanYear = normalizeAcademicYear(s.year);
        const cleanSem = (s.sem || "").trim() || defaultSemForYear(cleanYear);
        const cleanStatus = (s.status || "").trim() || (cleanYear === "Graduated" ? "graduated" : "active");
        return [
          s.collegeName.trim(),
          cleanYear,
          cleanSem,
          (s.batch || "").trim(),
          s.department.trim(),
          (s.registerNo || "").trim(),
          s.studentName.trim(),
          (s.email || "").trim(),
          (s.phone || "").trim(),
          cleanStatus
        ];
      });

    if (values.length === 0) {
      return res.status(400).json({ ok: false, error: "No valid student rows provided" });
    }

    await pool.query(
      `INSERT INTO students (college_name, year, sem, batch, department, register_no, student_name, email, phone, status)
       VALUES ?`,
      [values]
    );
    res.json({ ok: true, count: values.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/students/promote", async (req, res) => {
  const {
    collegeName = "ALL",
    mode = "semester", // 'semester' | 'year' | 'set_sem'
    targetYear = "",
    targetSem = "",
    setSemValue = "",
    setBatchValue = undefined,
    studentIds = [],
    promotedBy = "Admin",
    notes = ""
  } = req.body || {};

  if (!["semester", "year", "set_sem"].includes(mode)) {
    return res.status(400).json({ ok: false, error: "Invalid promotion mode" });
  }
  if (mode === "set_sem" && !String(setSemValue || "").trim()) {
    return res.status(400).json({ ok: false, error: "Target semester is required" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const conditions = ["(status IS NULL OR status = '' OR status = 'active')"];
    const params = [];

    if (Array.isArray(studentIds) && studentIds.length > 0) {
      conditions.push("id IN (?)");
      params.push(studentIds);
    } else {
      if (collegeName && collegeName !== "ALL") {
        conditions.push("LOWER(TRIM(college_name)) = LOWER(TRIM(?))");
        params.push(collegeName);
      }
      if (targetYear && targetYear !== "ALL") {
        conditions.push("year = ?");
        params.push(normalizeAcademicYear(targetYear));
      }
      if (targetSem && targetSem !== "ALL") {
        conditions.push("sem = ?");
        params.push(String(targetSem).trim());
      }
    }

    const [matchingRows] = await conn.query(
      `SELECT id, college_name AS collegeName, year, sem, batch, status FROM students WHERE ${conditions.join(" AND ")}`,
      params
    );

    if (!matchingRows || matchingRows.length === 0) {
      await conn.rollback();
      return res.status(400).json({ ok: false, error: "No active students matched the upgrade filter." });
    }

    const updatesByTransition = new Map();
    const updateBuckets = new Map();
    let updatedCount = 0;
    let graduatedCount = 0;

    for (const st of matchingRows) {
      const prevYear = st.year || "";
      const prevSem = st.sem || defaultSemForYear(prevYear);
      let next = null;

      if (mode === "semester") {
        next = getNextSemesterTarget(prevYear, prevSem);
      } else if (mode === "year") {
        next = getNextYearTarget(prevYear, prevSem);
      } else if (mode === "set_sem") {
        const cleanSetSem = String(setSemValue).trim();
        const semNumMatch = cleanSetSem.match(/\d+/);
        let derivedYear = normalizeAcademicYear(prevYear);
        if (semNumMatch) {
          const n = Number(semNumMatch[0]);
          if (n <= 2) derivedYear = "First Year";
          else if (n <= 4) derivedYear = "Second Year";
          else if (n <= 6) derivedYear = "Third Year";
          else if (n <= 8) derivedYear = "Fourth Year";
        }
        next = { year: derivedYear, sem: cleanSetSem, status: "active" };
      }

      if (!next) continue;

      const nextBatch = setBatchValue !== undefined ? String(setBatchValue).trim() : (st.batch || "");
      const bucketKey = `${next.year}||${next.sem}||${nextBatch}||${next.status}`;
      if (!updateBuckets.has(bucketKey)) {
        updateBuckets.set(bucketKey, {
          year: next.year,
          sem: next.sem,
          batch: nextBatch,
          status: next.status,
          ids: []
        });
      }
      updateBuckets.get(bucketKey).ids.push(st.id);

      updatedCount++;
      if (next.status === "graduated") graduatedCount++;

      const key = `${st.collegeName}||${prevYear}||${prevSem}||${next.year}||${next.sem}`;
      if (!updatesByTransition.has(key)) {
        updatesByTransition.set(key, {
          collegeName: st.collegeName,
          fromYear: prevYear,
          fromSem: prevSem,
          toYear: next.year,
          toSem: next.sem,
          count: 0
        });
      }
      updatesByTransition.get(key).count += 1;
    }

    for (const bucket of updateBuckets.values()) {
      for (let i = 0; i < bucket.ids.length; i += 500) {
        const chunkIds = bucket.ids.slice(i, i + 500);
        await conn.query(
          `UPDATE students SET year = ?, sem = ?, batch = ?, status = ? WHERE id IN (?)`,
          [bucket.year, bucket.sem, bucket.batch, bucket.status, chunkIds]
        );
      }
    }

    const createdPromotions = [];
    const promoValues = [];
    let idx = 0;
    for (const grp of updatesByTransition.values()) {
      const promoId = `promo_${Date.now()}_${idx++}_${Math.random().toString(36).slice(2, 6)}`;
      promoValues.push([
        promoId,
        grp.collegeName,
        mode,
        grp.fromYear,
        grp.fromSem,
        grp.toYear,
        grp.toSem,
        grp.count,
        String(promotedBy || "Admin").trim(),
        String(notes || "").trim()
      ]);
      createdPromotions.push({ id: promoId, ...grp });
    }
    if (promoValues.length > 0) {
      await conn.query(
        `INSERT INTO student_promotions
          (id, college_name, mode, from_year, from_sem, to_year, to_sem, student_count, promoted_by, notes)
         VALUES ?`,
        [promoValues]
      );
    }

    await conn.commit();
    res.json({ ok: true, count: updatedCount, graduatedCount, promotions: createdPromotions });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
});

app.post("/api/students/toggle-status", async (req, res) => {
  const {
    studentIds = [],
    collegeName = "ALL",
    targetYear = "",
    targetSem = "",
    statusFilter = "",
    promotedBy = "Admin",
    notes = ""
  } = req.body || {};

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const conditions = [];
    const params = [];

    if (Array.isArray(studentIds) && studentIds.length > 0) {
      conditions.push("id IN (?)");
      params.push(studentIds);
    } else {
      if (collegeName && collegeName !== "ALL") {
        conditions.push("LOWER(TRIM(college_name)) = LOWER(TRIM(?))");
        params.push(collegeName);
      }
      if (targetYear && targetYear !== "ALL") {
        conditions.push("year = ?");
        params.push(normalizeAcademicYear(targetYear));
      }
      if (targetSem && targetSem !== "All" && targetSem !== "ALL") {
        conditions.push("sem = ?");
        params.push(String(targetSem).trim());
      }
      if (statusFilter === "active") {
        conditions.push("(status IS NULL OR status = '' OR status = 'active')");
      } else if (statusFilter === "inactive") {
        conditions.push("status = 'inactive'");
      } else if (statusFilter === "graduated") {
        conditions.push("status = 'graduated'");
      }
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const [matchingRows] = await conn.query(
      `SELECT id, college_name AS collegeName, year, sem, status FROM students ${whereSql}`,
      params
    );

    if (!matchingRows || matchingRows.length === 0) {
      await conn.rollback();
      return res.status(400).json({ ok: false, error: "No students matched to toggle status." });
    }

    let madeInactive = 0;
    let madeActive = 0;
    const grouped = new Map();
    const toInactiveIds = [];
    const toActiveIds = [];
    const toRestoreFourthYrIds = [];

    for (const st of matchingRows) {
      const curStatus = (st.status || "active").toLowerCase();
      const nextStatus = curStatus === "inactive" ? "active" : "inactive";
      if (nextStatus === "inactive") {
        toInactiveIds.push(st.id);
        madeInactive++;
      } else {
        if (st.year === "Graduated") toRestoreFourthYrIds.push(st.id);
        else toActiveIds.push(st.id);
        madeActive++;
      }

      const key = `${st.collegeName}||${curStatus}||${nextStatus}`;
      if (!grouped.has(key)) {
        grouped.set(key, {
          collegeName: st.collegeName,
          fromStatus: curStatus,
          toStatus: nextStatus,
          count: 0
        });
      }
      grouped.get(key).count += 1;
    }

    for (let i = 0; i < toInactiveIds.length; i += 500) {
      await conn.query("UPDATE students SET status = 'inactive' WHERE id IN (?)", [toInactiveIds.slice(i, i + 500)]);
    }
    for (let i = 0; i < toActiveIds.length; i += 500) {
      await conn.query("UPDATE students SET status = 'active' WHERE id IN (?)", [toActiveIds.slice(i, i + 500)]);
    }
    for (let i = 0; i < toRestoreFourthYrIds.length; i += 500) {
      await conn.query("UPDATE students SET status = 'active', year = 'Fourth Year' WHERE id IN (?)", [toRestoreFourthYrIds.slice(i, i + 500)]);
    }

    const promoValues = [];
    let idx = 0;
    for (const grp of grouped.values()) {
      const promoId = `status_${Date.now()}_${idx++}_${Math.random().toString(36).slice(2, 6)}`;
      promoValues.push([
        promoId,
        grp.collegeName,
        "status_toggle",
        grp.fromStatus,
        "",
        grp.toStatus,
        "",
        grp.count,
        String(promotedBy || "Admin").trim(),
        String(notes || "").trim()
      ]);
    }
    if (promoValues.length > 0) {
      await conn.query(
        `INSERT INTO student_promotions
          (id, college_name, mode, from_year, from_sem, to_year, to_sem, student_count, promoted_by, notes)
         VALUES ?`,
        [promoValues]
      );
    }

    await conn.commit();
    res.json({ ok: true, count: matchingRows.length, madeInactive, madeActive });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
});

app.put("/api/students/:id", async (req, res) => {
  const { id } = req.params;
  const { collegeName, year, sem, batch, status, department, registerNo, studentName, email, phone } = req.body;
  if (!collegeName || !year || !department || !studentName || !studentName.trim()) {
    return res.status(400).json({ ok: false, error: "College, Year, Department and Student Name are required" });
  }
  const cleanYear = normalizeAcademicYear(year);
  const cleanSem = sem !== undefined ? String(sem).trim() : defaultSemForYear(cleanYear);
  const cleanStatus = (status || "").trim() || (cleanYear === "Graduated" ? "graduated" : "active");
  try {
    await pool.query(
      `UPDATE students
       SET college_name = ?, year = ?, sem = ?, batch = ?, status = ?, department = ?, register_no = ?, student_name = ?, email = ?, phone = ?
       WHERE id = ?`,
      [
        collegeName.trim(),
        cleanYear,
        cleanSem,
        (batch || "").trim(),
        cleanStatus,
        department.trim(),
        (registerNo || "").trim(),
        studentName.trim(),
        (email || "").trim(),
        (phone || "").trim(),
        id
      ]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/students/bulk-delete", async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ ok: false, error: "Ids array required" });
  }
  try {
    await pool.query("DELETE FROM students WHERE id IN (?)", [ids]);
    res.json({ ok: true, count: ids.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/students/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM students WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Student Batches Endpoints
app.get("/api/batches", async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT id, name, created_at AS createdAt FROM student_batches ORDER BY name ASC");
    res.json({ ok: true, batches: rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/batches", async (req, res) => {
  const cleanName = String(req.body?.name || "").trim();
  if (!cleanName) {
    return res.status(400).json({ ok: false, error: "Batch name is required" });
  }
  if (cleanName.length > 40) {
    return res.status(400).json({ ok: false, error: "Batch name must be 40 characters or fewer" });
  }
  try {
    const [existing] = await pool.query("SELECT id, name FROM student_batches WHERE name = ? LIMIT 1", [cleanName]);
    if (existing.length > 0) {
      return res.status(400).json({ ok: false, error: `Batch "${cleanName}" already exists` });
    }
    const [result] = await pool.query("INSERT INTO student_batches (name) VALUES (?)", [cleanName]);
    res.json({ ok: true, batch: { id: result.insertId, name: cleanName } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/batches/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM student_batches WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Training Schedule Document (Google Doc style) Endpoints
app.get("/api/training-schedule", async (req, res) => {
  try {
    const clientName = req.query.clientName ? req.query.clientName.trim() : '';
    let query = "SELECT id, client_name AS clientName, title, content, updated_by AS updatedBy, updated_at AS updatedAt FROM training_schedule";
    let params = [];
    if (clientName) {
      query += " WHERE client_name = ? OR id = ? LIMIT 1";
      params = [clientName, `schedule-${clientName}`];
    }
    const [rows] = await pool.query(query, params);
    if (clientName) {
      if (rows && rows.length > 0) {
        res.json({ ok: true, schedule: rows[0] });
      } else {
        res.json({ ok: true, schedule: { id: `schedule-${clientName}`, clientName, title: `${clientName} Training Schedule`, content: '', updatedBy: '', updatedAt: null } });
      }
    } else {
      res.json({ ok: true, schedules: rows || [] });
    }
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/training-schedule", async (req, res) => {
  const { id, clientName, title, content, updatedBy } = req.body;
  try {
    const cName = (clientName || '').trim();
    const docId = id || (cName ? `schedule-${cName}` : 'default');
    const docTitle = (title || (cName ? `${cName} Training Schedule` : 'Training Schedule')).trim();
    const docContent = content !== undefined ? content : '';
    const docUpdatedBy = (updatedBy || '').trim();

    await pool.query(
      `INSERT INTO training_schedule (id, client_name, title, content, updated_by)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         client_name = VALUES(client_name),
         title = VALUES(title),
         content = VALUES(content),
         updated_by = VALUES(updated_by)`,
      [docId, cName, docTitle, docContent, docUpdatedBy]
    );

    res.json({
      ok: true,
      schedule: {
        id: docId,
        clientName: cName,
        title: docTitle,
        content: docContent,
        updatedBy: docUpdatedBy,
        updatedAt: new Date().toISOString()
      }
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Personal Notes & Documentation Endpoints (User's private notepad & documents)
app.get("/api/visit-notes", async (req, res) => {
  try {
    const userId = req.query.userId ? req.query.userId.trim() : (req.query.clientName ? req.query.clientName.trim() : 'personal');
    let query = "SELECT id, client_name AS clientName, title, content, documents, updated_by AS updatedBy, updated_at AS updatedAt FROM visit_notes WHERE id = ? OR client_name = ? LIMIT 1";
    const [rows] = await pool.query(query, [`notes-${userId}`, userId]);
    if (rows && rows.length > 0) {
      res.json({ ok: true, note: rows[0] });
    } else {
      res.json({ ok: true, note: { id: `notes-${userId}`, clientName: userId, title: 'My Notes & Documents', content: '', documents: [], updatedBy: '', updatedAt: null } });
    }
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/visit-notes", async (req, res) => {
  const { id, clientName, title, content, documents, updatedBy } = req.body;
  try {
    const uKey = (clientName || id || 'personal').trim();
    const docId = id || `notes-${uKey}`;
    const docTitle = (title || 'My Notes & Documents').trim();
    const docContent = content !== undefined ? content : '';
    const docsJson = documents ? (typeof documents === 'string' ? documents : JSON.stringify(documents)) : JSON.stringify([]);
    const docUpdatedBy = (updatedBy || '').trim();

    await pool.query(
      `INSERT INTO visit_notes (id, client_name, title, content, documents, updated_by)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         client_name = VALUES(client_name),
         title = VALUES(title),
         content = VALUES(content),
         documents = VALUES(documents),
         updated_by = VALUES(updated_by)`,
      [docId, uKey, docTitle, docContent, docsJson, docUpdatedBy]
    );

    res.json({
      ok: true,
      note: {
        id: docId,
        clientName: uKey,
        title: docTitle,
        content: docContent,
        documents: typeof docsJson === 'string' ? JSON.parse(docsJson) : docsJson,
        updatedBy: docUpdatedBy,
        updatedAt: new Date().toISOString()
      }
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Visit Notes & Documents Drive Endpoints (Folders by College, Files, Rich Notes, Links)
app.get("/api/visit-drive", async (req, res) => {
  try {
    const parentId = req.query.parentId !== undefined ? String(req.query.parentId) : null;
    const sql = parentId !== null
      ? `${DRIVE_META_SELECT} WHERE parent_id = ? ORDER BY (item_type = 'folder') DESC, updated_at DESC, name ASC`
      : `${DRIVE_META_SELECT} ORDER BY (item_type = 'folder') DESC, updated_at DESC, name ASC`;
    const [rows] = parentId !== null ? await pool.query(sql, [parentId]) : await pool.query(sql);
    res.json({ ok: true, items: rows || [] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/visit-drive/:id", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, item_type AS itemType, parent_id AS parentId, name, college_name AS collegeName,
       hint, color, mime_type AS mimeType, file_size AS fileSize, content, file_url AS fileUrl,
       created_by AS createdBy, updated_by AS updatedBy, created_at AS createdAt, updated_at AS updatedAt
       FROM visit_drive_items WHERE id = ? LIMIT 1`,
      [req.params.id]
    );
    if (!rows || rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Item not found" });
    }
    res.json({ ok: true, item: rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/visit-drive", async (req, res) => {
  const {
    id,
    itemType = "file",
    parentId = "",
    name,
    collegeName = "",
    hint = "",
    color = "",
    mimeType = "",
    fileSize = "",
    content = "",
    fileUrl = "",
    createdBy = "",
    updatedBy = ""
  } = req.body;

  if (!name || !String(name).trim()) {
    return res.status(400).json({ ok: false, error: "Item name is required" });
  }

  try {
    const itemId = id || `${itemType}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const cleanName = String(name).trim();
    const cleanParentId = String(parentId || "").trim();
    const cleanCollege = String(collegeName || "").trim();
    const cleanHint = String(hint || "").trim();
    const cleanColor = String(color || "").trim();
    const cleanMime = String(mimeType || "").trim();
    const cleanSize = String(fileSize || "").trim();
    const cleanAuthor = String(updatedBy || createdBy || "User").trim();
    const cleanCreator = String(createdBy || updatedBy || "User").trim();

    await pool.query(
      `INSERT INTO visit_drive_items
        (id, item_type, parent_id, name, college_name, hint, color, mime_type, file_size, content, file_url, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         parent_id = VALUES(parent_id),
         name = VALUES(name),
         college_name = VALUES(college_name),
         hint = VALUES(hint),
         color = VALUES(color),
         mime_type = VALUES(mime_type),
         file_size = VALUES(file_size),
         content = VALUES(content),
         file_url = COALESCE(NULLIF(VALUES(file_url), ''), file_url),
         updated_by = VALUES(updated_by)`,
      [itemId, itemType, cleanParentId, cleanName, cleanCollege, cleanHint, cleanColor, cleanMime, cleanSize, content || "", fileUrl || "", cleanCreator, cleanAuthor]
    );

    const [rows] = await pool.query(`${DRIVE_META_SELECT} WHERE id = ? LIMIT 1`, [itemId]);
    res.json({ ok: true, item: rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/visit-drive/bulk-folders", async (req, res) => {
  const { colleges = [], parentId = "", createdBy = "User", color = "#5945ed" } = req.body;
  if (!Array.isArray(colleges) || colleges.length === 0) {
    return res.status(400).json({ ok: false, error: "colleges array is required" });
  }
  try {
    const createdItems = await ensureDefaultClientFolders(colleges, {
      parentId,
      createdBy,
      color
    });
    res.json({ ok: true, items: createdItems });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.patch("/api/visit-drive/:id", async (req, res) => {
  const { id } = req.params;
  const { name, parentId, collegeName, hint, color, content, fileUrl, updatedBy } = req.body;
  try {
    const fields = [];
    const values = [];
    if (name !== undefined) { fields.push("name = ?"); values.push(String(name).trim()); }
    if (parentId !== undefined) { fields.push("parent_id = ?"); values.push(String(parentId || "").trim()); }
    if (collegeName !== undefined) { fields.push("college_name = ?"); values.push(String(collegeName || "").trim()); }
    if (hint !== undefined) { fields.push("hint = ?"); values.push(String(hint || "").trim()); }
    if (color !== undefined) { fields.push("color = ?"); values.push(String(color || "").trim()); }
    if (content !== undefined) { fields.push("content = ?"); values.push(content); }
    if (fileUrl !== undefined) { fields.push("file_url = ?"); values.push(fileUrl); }
    if (updatedBy !== undefined) { fields.push("updated_by = ?"); values.push(String(updatedBy || "").trim()); }

    if (fields.length === 0) {
      return res.status(400).json({ ok: false, error: "No fields to update" });
    }
    values.push(id);
    await pool.query(`UPDATE visit_drive_items SET ${fields.join(", ")} WHERE id = ?`, values);
    const [rows] = await pool.query(`${DRIVE_META_SELECT} WHERE id = ? LIMIT 1`, [id]);
    if (!rows || rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Item not found" });
    }
    res.json({ ok: true, item: rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/visit-drive/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const [allRows] = await pool.query("SELECT id, parent_id AS parentId FROM visit_drive_items");
    const toDelete = new Set([id]);
    let added = true;
    while (added) {
      added = false;
      for (const r of allRows) {
        if (r.parentId && toDelete.has(r.parentId) && !toDelete.has(r.id)) {
          toDelete.add(r.id);
          added = true;
        }
      }
    }
    const ids = Array.from(toDelete);
    if (ids.length > 0) {
      const placeholders = ids.map(() => "?").join(",");
      await pool.query(`DELETE FROM visit_drive_items WHERE id IN (${placeholders})`, ids);
    }
    res.json({ ok: true, deletedIds: ids });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Role Permissions Endpoint: Get & Update Role-Page Visibility
app.get("/api/role-permissions", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT role, pages FROM role_permissions");
    const rolePermissions = {};
    (rows || []).forEach((rp) => {
      try {
        rolePermissions[rp.role] = typeof rp.pages === 'string' ? JSON.parse(rp.pages) : rp.pages;
      } catch (e) {
        rolePermissions[rp.role] = [];
      }
    });
    res.json({ ok: true, permissions: rolePermissions });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/role-permissions", async (req, res) => {
  const { role, pages } = req.body;
  if (!role || !Array.isArray(pages)) {
    return res.status(400).json({ ok: false, error: "role and pages array required" });
  }
  try {
    await pool.query(
      `INSERT INTO role_permissions (role, pages) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE pages = VALUES(pages)`,
      [role.trim().toLowerCase(), JSON.stringify(pages)]
    );
    res.json({ ok: true, role, pages });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Notifications Endpoints
app.get("/api/notifications", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, type, title, message, target_roles AS targetRoles, target_user_id AS targetUserId,
       college_name AS collegeName, link_panel AS linkPanel, link_subtab AS linkSubtab,
       actor_name AS actorName, read_by AS readBy, created_at AS createdAt
       FROM notifications
       ORDER BY created_at DESC
       LIMIT 100`
    );
    res.json({ ok: true, notifications: rows || [] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/notifications/read", async (req, res) => {
  const { userId, notificationIds = [], markAll = false } = req.body;
  if (!userId) {
    return res.status(400).json({ ok: false, error: "userId is required" });
  }
  try {
    let rows;
    if (markAll) {
      [rows] = await pool.query("SELECT id, read_by AS readBy FROM notifications");
    } else if (Array.isArray(notificationIds) && notificationIds.length > 0) {
      const placeholders = notificationIds.map(() => "?").join(",");
      [rows] = await pool.query(`SELECT id, read_by AS readBy FROM notifications WHERE id IN (${placeholders})`, notificationIds);
    } else {
      return res.json({ ok: true });
    }

    for (const row of rows || []) {
      const arr = safeJsonParse(row.readBy, []);
      const list = Array.isArray(arr) ? arr : [];
      if (!list.includes(userId)) {
        list.push(userId);
        await pool.query("UPDATE notifications SET read_by = ? WHERE id = ?", [JSON.stringify(list), row.id]);
      }
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Easy Navigator Tables Endpoints
app.get("/api/navigator-tables", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, title, columns_json AS columnsJson, rows_json AS rowsJson, sort_order AS sortOrder, updated_by AS updatedBy, updated_at AS updatedAt FROM easy_navigator_tables ORDER BY sort_order ASC, id ASC"
    );
    const tables = (rows || []).map((t) => {
      const parsedCols = safeJsonParse(t.columnsJson, null);
      const parsedRows = safeJsonParse(t.rowsJson, []);
      return {
        id: t.id,
        title: t.title,
        ...(Array.isArray(parsedCols) && parsedCols.length > 0 ? { columns: parsedCols } : {}),
        rows: Array.isArray(parsedRows) ? parsedRows : [],
        updatedBy: t.updatedBy || "",
        updatedAt: t.updatedAt
      };
    });
    res.json({ ok: true, tables });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/navigator-tables/sync", async (req, res) => {
  const { tables, updatedBy = "" } = req.body;
  if (!Array.isArray(tables)) {
    return res.status(400).json({ ok: false, error: "tables array is required" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query("DELETE FROM easy_navigator_tables");
    for (let i = 0; i < tables.length; i++) {
      const tbl = tables[i] || {};
      const tblId = String(tbl.id || `tbl-${Date.now()}-${i}`).trim();
      const tblTitle = String(tbl.title || "Untitled Table").trim();
      const colsJson = Array.isArray(tbl.columns) && tbl.columns.length > 0 ? JSON.stringify(tbl.columns) : null;
      const rowsJson = JSON.stringify(Array.isArray(tbl.rows) ? tbl.rows : []);
      await conn.query(
        `INSERT INTO easy_navigator_tables (id, title, columns_json, rows_json, sort_order, updated_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [tblId, tblTitle, colsJson, rowsJson, i, String(updatedBy || "").trim()]
      );
    }
    await conn.commit();
    res.json({ ok: true, count: tables.length });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
});

// ==================== CALENDAR EVENTS API ====================
app.get("/api/calendar-events", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, title, description, DATE_FORMAT(event_date, '%Y-%m-%d') AS eventDate,
              repeat_days AS repeatDays, include_saturday AS includeSaturday,
              include_sunday AS includeSunday, priority, category,
              trainer_name AS trainerName, college_name AS collegeName, course_name AS courseName,
              created_by AS createdBy, created_by_role AS createdByRole,
              created_at AS createdAt, updated_at AS updatedAt
       FROM calendar_events
       ORDER BY event_date ASC, created_at ASC`
    );
    const events = (rows || []).map((r) => ({
      ...r,
      repeatDays: Number(r.repeatDays) || 1,
      includeSaturday: Boolean(r.includeSaturday),
      includeSunday: Boolean(r.includeSunday),
    }));
    res.json({ ok: true, events });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/calendar-events", async (req, res) => {
  try {
    const body = req.body || {};
    const id = String(body.id || `cal-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).trim();
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const eventDate = String(body.eventDate || "").trim();
    const repeatDays = Math.max(1, Math.min(365, parseInt(body.repeatDays, 10) || 1));
    const includeSaturday = body.includeSaturday === false || body.includeSaturday === 0 ? 0 : 1;
    const includeSunday = body.includeSunday === false || body.includeSunday === 0 ? 0 : 1;
    const priority = ["low", "high"].includes(String(body.priority || "").toLowerCase())
      ? String(body.priority).toLowerCase()
      : "low";
    const category = String(body.category || "General").trim() === "Training" ? "Training" : "General";
    const trainerName = category === "Training" ? String(body.trainerName || "").trim() : "";
    const collegeName = category === "Training" ? String(body.collegeName || "").trim() : "";
    const courseName = category === "Training" ? String(body.courseName || "").trim() : "";
    const createdBy = String(body.createdBy || "").trim();
    const createdByRole = String(body.createdByRole || "").trim();

    if (!title || !eventDate) {
      return res.status(400).json({ ok: false, error: "Title and start date are required." });
    }

    await pool.query(
      `INSERT INTO calendar_events
         (id, title, description, event_date, repeat_days, include_saturday, include_sunday, priority, category, trainer_name, college_name, course_name, created_by, created_by_role)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         description = VALUES(description),
         event_date = VALUES(event_date),
         repeat_days = VALUES(repeat_days),
         include_saturday = VALUES(include_saturday),
         include_sunday = VALUES(include_sunday),
         priority = VALUES(priority),
         category = VALUES(category),
         trainer_name = VALUES(trainer_name),
         college_name = VALUES(college_name),
         course_name = VALUES(course_name)`,
      [id, title, description, eventDate, repeatDays, includeSaturday, includeSunday, priority, category, trainerName, collegeName, courseName, createdBy, createdByRole]
    );

    res.json({
      ok: true,
      event: {
        id,
        title,
        description,
        eventDate,
        repeatDays,
        includeSaturday: Boolean(includeSaturday),
        includeSunday: Boolean(includeSunday),
        priority,
        category,
        trainerName,
        collegeName,
        courseName,
        createdBy,
        createdByRole,
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/calendar-events/:id", async (req, res) => {
  try {
    const id = String(req.params.id || "").trim();
    if (!id) return res.status(400).json({ ok: false, error: "Missing event id" });
    await pool.query("DELETE FROM calendar_events WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Call History endpoints (College Visits -> Call History)
app.get("/api/call-logs", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, DATE_FORMAT(call_date, '%Y-%m-%d') AS callDate,
              call_time AS callTime, client_name AS clientName,
              contact_person AS contactPerson, phone_number AS phoneNumber,
              call_type AS callType, purpose, outcome, notes,
              logged_by AS loggedBy,
              created_at AS createdAt, updated_at AS updatedAt
       FROM call_logs
       ORDER BY call_date DESC, created_at DESC`
    );
    res.json({ ok: true, logs: rows || [] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/call-logs", async (req, res) => {
  try {
    const body = req.body || {};
    const id = String(body.id || `call-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).trim();
    const callDate = String(body.callDate || "").slice(0, 10);
    const clientName = String(body.clientName || "").trim();
    const purpose = String(body.purpose || "").trim();
    if (!callDate || !clientName || !purpose) {
      return res.status(400).json({ ok: false, error: "callDate, clientName, and purpose are required" });
    }
    const callTime = String(body.callTime || "").trim();
    const contactPerson = String(body.contactPerson || "").trim();
    const phoneNumber = String(body.phoneNumber || "").trim();
    const callType = body.callType === "Inbound" ? "Inbound" : "Outbound";
    const outcome = String(body.outcome || "").trim();
    const notes = String(body.notes || "").trim();
    const loggedBy = String(body.loggedBy || "").trim();

    await pool.query(
      `INSERT INTO call_logs
         (id, call_date, call_time, client_name, contact_person, phone_number, call_type, purpose, outcome, notes, logged_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         call_date = VALUES(call_date),
         call_time = VALUES(call_time),
         client_name = VALUES(client_name),
         contact_person = VALUES(contact_person),
         phone_number = VALUES(phone_number),
         call_type = VALUES(call_type),
         purpose = VALUES(purpose),
         outcome = VALUES(outcome),
         notes = VALUES(notes),
         logged_by = VALUES(logged_by)`,
      [id, callDate, callTime, clientName, contactPerson, phoneNumber, callType, purpose, outcome, notes, loggedBy]
    );

    const [rows] = await pool.query(
      `SELECT id, DATE_FORMAT(call_date, '%Y-%m-%d') AS callDate,
              call_time AS callTime, client_name AS clientName,
              contact_person AS contactPerson, phone_number AS phoneNumber,
              call_type AS callType, purpose, outcome, notes,
              logged_by AS loggedBy,
              created_at AS createdAt, updated_at AS updatedAt
       FROM call_logs WHERE id = ?`,
      [id]
    );
    res.json({ ok: true, log: rows[0] || { id, callDate, callTime, clientName, contactPerson, phoneNumber, callType, purpose, outcome, notes, loggedBy } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/call-logs/:id", async (req, res) => {
  try {
    const id = String(req.params.id || "").trim();
    if (!id) return res.status(400).json({ ok: false, error: "Missing call log id" });
    await pool.query("DELETE FROM call_logs WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Direct test trigger (deprecated - sheet sync removed)
app.post("/api/sync/test", async (req, res) => {
  res.json({ ok: true, message: "Google Sheet sync is disabled" });
});

dbInitPromise.finally(() => {
  app.listen(PORT, () => {
    console.log(`Client Tracker API running on http://localhost:${PORT}`);
  });
});
