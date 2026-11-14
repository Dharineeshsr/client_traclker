-- ==============================================================================
-- Client Tracker & Training Portal: TiDB / MySQL Database Schema
-- Compatible with: TiDB Cloud Serverless, MySQL 8.0+, MySQL Workbench
-- ==============================================================================

CREATE DATABASE IF NOT EXISTS `client_tracker` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `client_tracker`;

-- 1. USERS TABLE (Admin & Faculty Accounts)
CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `role` ENUM('admin', 'faculty') NOT NULL DEFAULT 'faculty',
  `name` VARCHAR(120) NOT NULL,
  `username` VARCHAR(60) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `department` VARCHAR(120) NOT NULL DEFAULT 'General',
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

-- 5. TRAINING DETAILS TABLE (Online & Offline Offerings)
CREATE TABLE IF NOT EXISTS `training_details` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `training_type` ENUM('online', 'offline') NOT NULL DEFAULT 'online',
  `duration` VARCHAR(80) NOT NULL DEFAULT '',
  `start_date` VARCHAR(30) NULL DEFAULT '',
  `end_date` VARCHAR(30) NULL DEFAULT '',
  `time` VARCHAR(80) NOT NULL DEFAULT '',
  `college_name` VARCHAR(120) NOT NULL,
  `year` VARCHAR(60) NOT NULL DEFAULT '',
  `training` VARCHAR(255) NOT NULL,
  `strength` VARCHAR(40) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_training_type` (`training_type`),
  INDEX `idx_college_name` (`college_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- INITIAL SEED DATA
-- ==============================================================================

-- Seed Admin and Default Faculties
INSERT INTO `users` (`id`, `role`, `name`, `username`, `password`, `department`, `clients`)
VALUES
  ('u-admin', 'admin', 'System Admin', 'admin', 'admin123', 'Administration', ''),
  ('u-fac-1', 'faculty', 'Dr. Priya Sharma', 'priya', 'pass123', 'Computer Science', 'NPR, AVS, SINCET, IFET, IG, ARJUN'),
  ('u-fac-2', 'faculty', 'Prof. Arjun Nair', 'arjun', 'pass123', 'Management Studies', 'NPR, AVS, SINCET, IFET, IG, ARJUN')
ON DUPLICATE KEY UPDATE `name`=VALUES(`name`);

-- Seed Default Colleges
INSERT IGNORE INTO `clients` (`name`)
VALUES
  ('NPR'),
  ('AVS'),
  ('SINCET'),
  ('IFET'),
  ('IG'),
  ('ARJUN');

-- Seed Sample Training Offerings
INSERT INTO `training_details` (`id`, `training_type`, `duration`, `start_date`, `end_date`, `time`, `college_name`, `year`, `training`, `strength`)
VALUES
  ('tr-1', 'online', '3 Days', '', '', '09:30 AM - 04:30 PM', 'NPR', '3rd Year', 'Full Stack Web Development', '120'),
  ('tr-2', 'online', '5 Days', '', '', '10:00 AM - 04:00 PM', 'AVS', '2nd Year', 'Python & Data Science', '90'),
  ('tr-3', 'online', '2 Days', '', '', '09:00 AM - 03:00 PM', 'SINCET', '1st Year', 'Soft Skills & Aptitude', '150'),
  ('tr-4', 'offline', '4 Days', '2026-11-15', '2026-11-18', '09:30 AM - 04:30 PM', 'IFET', '3rd Year', 'Embedded Systems & IoT', '80')
ON DUPLICATE KEY UPDATE `training`=VALUES(`training`);
