-- Migration: 063-add-occupation-prefixes-and-form-messages.sql
-- Adds canonical gender-aware honorific prefix columns to `occupations`
-- and customizable per-form dispatch message templates to `assessment_forms`.

SET @dbname = DATABASE();

-- 1. occupations.prefix_male_ar
SET @c1 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'occupations' AND COLUMN_NAME = 'prefix_male_ar');
SET @s1 = IF(@c1 = 0, 'ALTER TABLE occupations ADD COLUMN prefix_male_ar VARCHAR(40) NULL AFTER category', 'SELECT 1');
PREPARE stmt1 FROM @s1; EXECUTE stmt1; DEALLOCATE PREPARE stmt1;

-- 2. occupations.prefix_female_ar
SET @c2 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'occupations' AND COLUMN_NAME = 'prefix_female_ar');
SET @s2 = IF(@c2 = 0, 'ALTER TABLE occupations ADD COLUMN prefix_female_ar VARCHAR(40) NULL AFTER prefix_male_ar', 'SELECT 1');
PREPARE stmt2 FROM @s2; EXECUTE stmt2; DEALLOCATE PREPARE stmt2;

-- 3. occupations.prefix_male_en
SET @c3 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'occupations' AND COLUMN_NAME = 'prefix_male_en');
SET @s3 = IF(@c3 = 0, 'ALTER TABLE occupations ADD COLUMN prefix_male_en VARCHAR(40) NULL AFTER prefix_female_ar', 'SELECT 1');
PREPARE stmt3 FROM @s3; EXECUTE stmt3; DEALLOCATE PREPARE stmt3;

-- 4. occupations.prefix_female_en
SET @c4 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'occupations' AND COLUMN_NAME = 'prefix_female_en');
SET @s4 = IF(@c4 = 0, 'ALTER TABLE occupations ADD COLUMN prefix_female_en VARCHAR(40) NULL AFTER prefix_male_en', 'SELECT 1');
PREPARE stmt4 FROM @s4; EXECUTE stmt4; DEALLOCATE PREPARE stmt4;

-- 5. assessment_forms.dispatch_message_ar
SET @c5 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'assessment_forms' AND COLUMN_NAME = 'dispatch_message_ar');
SET @s5 = IF(@c5 = 0, 'ALTER TABLE assessment_forms ADD COLUMN dispatch_message_ar TEXT NULL AFTER description_en', 'SELECT 1');
PREPARE stmt5 FROM @s5; EXECUTE stmt5; DEALLOCATE PREPARE stmt5;

-- 6. assessment_forms.dispatch_message_en
SET @c6 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'assessment_forms' AND COLUMN_NAME = 'dispatch_message_en');
SET @s6 = IF(@c6 = 0, 'ALTER TABLE assessment_forms ADD COLUMN dispatch_message_en TEXT NULL AFTER dispatch_message_ar', 'SELECT 1');
PREPARE stmt6 FROM @s6; EXECUTE stmt6; DEALLOCATE PREPARE stmt6;
