-- Migration 039: Add google_forms to assessment_forms platform ENUM
-- Feature: Google Forms external platform support and ingestion adapter

ALTER TABLE assessment_forms 
  MODIFY COLUMN platform ENUM('fillout', 'tally', 'google_forms', 'internal') NOT NULL DEFAULT 'fillout';
