-- Migration 014: Create revoked_tokens table for JWT logout revocation
-- Justification:
--   Stores only the unique JWT ID (jti) and expiration timestamp (never raw tokens).
--   Enables immediate revocation on POST /api/auth/logout and safe cleanup after expires_at.

CREATE TABLE IF NOT EXISTS `revoked_tokens` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `jti` VARCHAR(64) NOT NULL,
  `customer_id` INT NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `revoked_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_revoked_tokens_jti` (`jti`),
  KEY `idx_revoked_tokens_customer_id` (`customer_id`),
  KEY `idx_revoked_tokens_expires_at` (`expires_at`),
  CONSTRAINT `fk_revoked_tokens_customer`
    FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
