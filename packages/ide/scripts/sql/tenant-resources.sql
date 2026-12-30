-- 租户资源与生效场景。旧用户表原样保留，禁止根据重复的 user_id 推断租户。
CREATE TABLE IF NOT EXISTS tenant_resource_rel (
    tenant_id BIGINT NOT NULL,
    resource_type VARCHAR(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    resource_id BIGINT NOT NULL,
    scene_owner BIGINT GENERATED ALWAYS AS (IF(resource_type = 'SCENE', resource_id, NULL)) STORED,
    PRIMARY KEY (tenant_id, resource_type, resource_id),
    UNIQUE KEY uk_tenant_scene_owner (scene_owner),
    KEY idx_tenant_resource (resource_type, resource_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS tenant_active_scene (
    tenant_id BIGINT NOT NULL PRIMARY KEY,
    scene_id BIGINT NOT NULL,
    KEY idx_active_scene (scene_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 无记录时继承模型范围，空数组明确禁止所有物理设备。
CREATE TABLE IF NOT EXISTS tenant_device_scope (
    tenant_id BIGINT NOT NULL PRIMARY KEY,
    device_ids JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
