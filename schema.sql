-- ==============================================================================
-- Client Tracker & Training Portal: TiDB / MySQL Database Schema
-- Compatible with: TiDB Cloud Serverless, MySQL 8.0+, MySQL Workbench
-- ==============================================================================

CREATE DATABASE IF NOT EXISTS `client_tracker` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `client_tracker`;

-- 1. USERS TABLE (Admin, Coordinator, Trainer & AO Accounts)
CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `role` VARCHAR(30) NOT NULL DEFAULT 'coordinator',
  `name` VARCHAR(120) NOT NULL,
  `first_name` VARCHAR(60) NULL DEFAULT '',
  `last_name` VARCHAR(60) NULL DEFAULT '',
  `username` VARCHAR(60) NOT NULL UNIQUE,
  `email` VARCHAR(120) NULL DEFAULT '',
  `password` VARCHAR(255) NOT NULL,
  `department` VARCHAR(120) NOT NULL DEFAULT 'General',
  `dob` VARCHAR(30) NULL DEFAULT '',
  `gender` VARCHAR(20) NULL DEFAULT '',
  `phone` VARCHAR(30) NULL DEFAULT '',
  `avatar` MEDIUMTEXT NULL,
  `clients` TEXT NULL COMMENT 'Comma-separated assigned client college names',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_username` (`username`),
  INDEX `idx_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. CLIENT COLLEGES TABLE (Global College Directory)
CREATE TABLE IF NOT EXISTS `clients` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(120) NOT NULL UNIQUE,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_client_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. SUBMISSION REPORTS TABLE (Daily Reports header)
CREATE TABLE IF NOT EXISTS `reports` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `faculty_id` VARCHAR(64) NOT NULL,
  `report_date` DATE NOT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uniq_faculty_date` (`faculty_id`, `report_date`),
  INDEX `idx_report_date` (`report_date`),
  INDEX `idx_faculty_id` (`faculty_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. REPORT CLIENT DETAILS TABLE (Year-wise activities, calendar, grievance)
CREATE TABLE IF NOT EXISTS `report_clients` (
  `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `report_id` VARCHAR(64) NOT NULL,
  `client_name` VARCHAR(120) NOT NULL,
  -- Year 1
  `act_y1_status` VARCHAR(20) NOT NULL DEFAULT '',
  `act_y1_remarks` TEXT NULL,
  -- Year 2
  `act_y2_status` VARCHAR(20) NOT NULL DEFAULT '',
  `act_y2_remarks` TEXT NULL,
  -- Year 3
  `act_y3_status` VARCHAR(20) NOT NULL DEFAULT '',
  `act_y3_remarks` TEXT NULL,
  -- Year 4
  `act_y4_status` VARCHAR(50) NULL DEFAULT '',
  `act_y4_remarks` TEXT NULL,
  -- Calendar
  `calendar_status` VARCHAR(20) NOT NULL DEFAULT '',
  `calendar_remarks` TEXT NULL,
  -- Grievance
  `grievance_status` VARCHAR(10) NOT NULL DEFAULT '',
  `grievance` TEXT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_report_id` (`report_id`),
  INDEX `idx_client_name` (`client_name`),
  FOREIGN KEY (`report_id`) REFERENCES `reports` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. GRIEVANCE RESOLUTIONS TABLE
CREATE TABLE IF NOT EXISTS `grievance_resolutions` (
  `id` VARCHAR(150) NOT NULL PRIMARY KEY,
  `report_id` VARCHAR(64) NULL,
  `client_name` VARCHAR(120) NOT NULL,
  `report_date` VARCHAR(30) NOT NULL,
  `status` ENUM('solved', 'not_solved', 'skipped') NOT NULL DEFAULT 'not_solved',
  `remarks` TEXT NULL,
  `updated_by` VARCHAR(150) NULL DEFAULT '',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_griev_client_date` (`client_name`, `report_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. TRAINING DETAILS TABLE (Online & Offline Offerings + Attendance & AO Timing)
CREATE TABLE IF NOT EXISTS `training_details` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `training_type` ENUM('online', 'offline') NOT NULL DEFAULT 'online',
  `duration` VARCHAR(80) NOT NULL DEFAULT '',
  `start_date` VARCHAR(30) NULL DEFAULT '',
  `end_date` VARCHAR(30) NULL DEFAULT '',
  `time` VARCHAR(80) NOT NULL DEFAULT '',
  `college_name` VARCHAR(120) NOT NULL,
  `year` VARCHAR(60) NOT NULL DEFAULT '',
  `sem` VARCHAR(50) NULL DEFAULT '',
  `training` VARCHAR(255) NOT NULL,
  `strength` VARCHAR(40) NOT NULL DEFAULT '',
  `trainer` VARCHAR(120) NOT NULL DEFAULT '',
  `attendance` LONGTEXT NULL,
  `assigned_ao_id` VARCHAR(100) NULL DEFAULT '',
  `assigned_ao_name` VARCHAR(150) NULL DEFAULT '',
  `attendance_deadline_date` VARCHAR(50) NULL DEFAULT '',
  `attendance_end_date` VARCHAR(50) NULL DEFAULT '',
  `attendance_deadline_time` VARCHAR(50) NULL DEFAULT '',
  `extension_requests` JSON NULL,
  `timing_history` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_training_type` (`training_type`),
  INDEX `idx_college_name` (`college_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. COLLEGE VISITS TABLE (Our Faculty & Other Faculty Visits)
CREATE TABLE IF NOT EXISTS `college_visits` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `visit_type` ENUM('our_faculty', 'other_faculty') NOT NULL DEFAULT 'our_faculty',
  `start_date` VARCHAR(30) NULL DEFAULT '',
  `end_date` VARCHAR(30) NULL DEFAULT '',
  `duration` VARCHAR(80) NOT NULL DEFAULT '',
  `college_name` VARCHAR(120) NOT NULL,
  `training` VARCHAR(255) NOT NULL DEFAULT '',
  `strength` VARCHAR(40) NOT NULL DEFAULT '',
  `details` TEXT NULL,
  `document_name` VARCHAR(255) NULL,
  `document_url` LONGTEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_visit_type` (`visit_type`),
  INDEX `idx_college_name` (`college_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. TRAINING PROGRAMS CATALOG (Master list of all courses offered)
CREATE TABLE IF NOT EXISTS `training_programs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(255) NOT NULL UNIQUE,
  `syllabus_name` VARCHAR(255) NULL,
  `syllabus_url` LONGTEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_program_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. COLLEGE TRAININGS TABLE (Mapped training programs for each client college)
CREATE TABLE IF NOT EXISTS `college_trainings` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `college_name` VARCHAR(120) NOT NULL,
  `training_name` VARCHAR(255) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uniq_col_train` (`college_name`, `training_name`),
  INDEX `idx_col` (`college_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. TRAINERS DIRECTORY
CREATE TABLE IF NOT EXISTS `trainers` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(120) NOT NULL UNIQUE,
  `expertise` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. STUDENTS DIRECTORY
CREATE TABLE IF NOT EXISTS `students` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `college_name` VARCHAR(120) NOT NULL,
  `year` VARCHAR(50) NOT NULL,
  `sem` VARCHAR(30) NULL DEFAULT '',
  `batch` VARCHAR(40) NULL DEFAULT '',
  `department` VARCHAR(100) NOT NULL,
  `register_no` VARCHAR(60) NULL DEFAULT '',
  `student_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(120) NULL DEFAULT '',
  `phone` VARCHAR(30) NULL DEFAULT '',
  `status` VARCHAR(20) NOT NULL DEFAULT 'active',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_col_yr_dept` (`college_name`, `year`, `department`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11B. STUDENT YEAR & SEMESTER PROMOTION HISTORY
CREATE TABLE IF NOT EXISTS `student_promotions` (
  `id` VARCHAR(150) NOT NULL PRIMARY KEY,
  `college_name` VARCHAR(120) NOT NULL,
  `mode` VARCHAR(30) NOT NULL DEFAULT 'semester',
  `from_year` VARCHAR(50) NOT NULL DEFAULT '',
  `from_sem` VARCHAR(30) NOT NULL DEFAULT '',
  `to_year` VARCHAR(50) NOT NULL DEFAULT '',
  `to_sem` VARCHAR(30) NOT NULL DEFAULT '',
  `student_count` INT NOT NULL DEFAULT 0,
  `promoted_by` VARCHAR(150) NOT NULL DEFAULT '',
  `notes` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_promo_college` (`college_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. TRAINING SCHEDULE DOCUMENTS
CREATE TABLE IF NOT EXISTS `training_schedule` (
  `id` VARCHAR(150) NOT NULL PRIMARY KEY,
  `client_name` VARCHAR(150) NULL DEFAULT '',
  `title` VARCHAR(255) NOT NULL DEFAULT 'Training Schedule',
  `content` LONGTEXT NULL,
  `updated_by` VARCHAR(150) NULL DEFAULT '',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. PERSONAL VISIT NOTES
CREATE TABLE IF NOT EXISTS `visit_notes` (
  `id` VARCHAR(150) NOT NULL PRIMARY KEY,
  `client_name` VARCHAR(150) NULL DEFAULT '',
  `title` VARCHAR(255) NOT NULL DEFAULT 'Visit Notes & Documentation',
  `content` LONGTEXT NULL,
  `documents` JSON NULL,
  `updated_by` VARCHAR(150) NULL DEFAULT '',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. VISIT DRIVE ITEMS (College folders, files, notes, links)
CREATE TABLE IF NOT EXISTS `visit_drive_items` (
  `id` VARCHAR(150) NOT NULL PRIMARY KEY,
  `item_type` VARCHAR(30) NOT NULL DEFAULT 'file',
  `parent_id` VARCHAR(150) NOT NULL DEFAULT '',
  `name` VARCHAR(255) NOT NULL,
  `college_name` VARCHAR(150) NOT NULL DEFAULT '',
  `hint` VARCHAR(255) NOT NULL DEFAULT '',
  `color` VARCHAR(30) NOT NULL DEFAULT '',
  `mime_type` VARCHAR(150) NOT NULL DEFAULT '',
  `file_size` VARCHAR(60) NOT NULL DEFAULT '',
  `content` LONGTEXT NULL,
  `file_url` LONGTEXT NULL,
  `created_by` VARCHAR(150) NOT NULL DEFAULT '',
  `updated_by` VARCHAR(150) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_drive_parent` (`parent_id`),
  INDEX `idx_drive_college` (`college_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` VARCHAR(150) NOT NULL PRIMARY KEY,
  `type` VARCHAR(50) NOT NULL DEFAULT 'info',
  `title` VARCHAR(255) NOT NULL,
  `message` TEXT NOT NULL,
  `target_roles` VARCHAR(150) NOT NULL DEFAULT 'admin,coordinator',
  `target_user_id` VARCHAR(150) NOT NULL DEFAULT '',
  `college_name` VARCHAR(150) NOT NULL DEFAULT '',
  `link_panel` VARCHAR(80) NOT NULL DEFAULT '',
  `link_subtab` VARCHAR(80) NOT NULL DEFAULT '',
  `actor_name` VARCHAR(150) NOT NULL DEFAULT '',
  `read_by` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_notif_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. ROLE PERMISSIONS
CREATE TABLE IF NOT EXISTS `role_permissions` (
  `role` VARCHAR(50) NOT NULL PRIMARY KEY,
  `pages` JSON NOT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. EASY NAVIGATOR TABLES (Shared links & custom tables across devices)
CREATE TABLE IF NOT EXISTS `easy_navigator_tables` (
  `id` VARCHAR(150) NOT NULL PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `columns_json` JSON NULL,
  `rows_json` JSON NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `updated_by` VARCHAR(150) NULL DEFAULT '',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. STUDENT BATCHES (Standardized batch options like 2025-2029)
CREATE TABLE IF NOT EXISTS `student_batches` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(40) NOT NULL UNIQUE,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. CALL LOGS (College Visits -> Call History)
CREATE TABLE IF NOT EXISTS `call_logs` (
  `id` VARCHAR(150) NOT NULL PRIMARY KEY,
  `call_date` DATE NOT NULL,
  `call_time` VARCHAR(20) NULL DEFAULT '',
  `client_name` VARCHAR(255) NOT NULL,
  `contact_person` VARCHAR(255) NULL DEFAULT '',
  `phone_number` VARCHAR(50) NULL DEFAULT '',
  `call_type` VARCHAR(30) NOT NULL DEFAULT 'Outbound',
  `purpose` VARCHAR(255) NOT NULL DEFAULT '',
  `outcome` VARCHAR(255) NULL DEFAULT '',
  `notes` TEXT NULL,
  `logged_by` VARCHAR(150) NULL DEFAULT '',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. CALENDAR EVENTS (Monthly Calendar)
CREATE TABLE IF NOT EXISTS `calendar_events` (
  `id` VARCHAR(150) NOT NULL PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `description` TEXT NULL,
  `event_date` DATE NOT NULL,
  `start_time` VARCHAR(10) NULL DEFAULT '',
  `end_time` VARCHAR(10) NULL DEFAULT '',
  `repeat_days` INT NOT NULL DEFAULT 1,
  `include_saturday` TINYINT(1) NOT NULL DEFAULT 1,
  `include_sunday` TINYINT(1) NOT NULL DEFAULT 1,
  `priority` VARCHAR(20) NOT NULL DEFAULT 'low',
  `category` VARCHAR(80) NULL DEFAULT 'General',
  `trainer_name` VARCHAR(150) NULL DEFAULT '',
  `college_name` VARCHAR(255) NULL DEFAULT '',
  `course_name` VARCHAR(255) NULL DEFAULT '',
  `created_by` VARCHAR(150) NULL DEFAULT '',
  `created_by_role` VARCHAR(50) NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- INITIAL SEED DATA
-- ==============================================================================

INSERT INTO `users` (`id`, `role`, `name`, `username`, `password`, `department`, `clients`)
VALUES
  ('u-admin', 'admin', 'System Admin', 'admin', 'admin123', 'Administration', '')
ON DUPLICATE KEY UPDATE `name`=VALUES(`name`);

INSERT IGNORE INTO `clients` (`name`)
VALUES
  ('NPR'),
  ('AVS'),
  ('SINCET'),
  ('IFET'),
  ('IG'),
  ('ARJUN');
