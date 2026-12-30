-- Root areas have no parent. This change preserves existing parent values.
ALTER TABLE area MODIFY COLUMN parent_id BIGINT NULL DEFAULT NULL;
