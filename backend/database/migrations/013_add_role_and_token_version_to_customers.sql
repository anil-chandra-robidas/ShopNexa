-- Migration 013: Add role and token_version columns to customers table
-- Justification:
--   1. role enables minimal RBAC ('customer', 'admin') without adding unnecessary tables.
--      Public registration always defaults/forces 'customer'.
--   2. token_version allows instant invalidation of all prior JWTs on password change.

ALTER TABLE `customers`
  ADD COLUMN `role` ENUM('customer', 'admin') NOT NULL DEFAULT 'customer' AFTER `status`,
  ADD COLUMN `token_version` INT UNSIGNED NOT NULL DEFAULT 1 AFTER `role`,
  ADD KEY `idx_customers_role` (`role`);
