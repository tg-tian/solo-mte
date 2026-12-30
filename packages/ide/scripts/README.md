# 场景平台部署脚本说明

一个 IDE 实例可供多个租户使用。浏览器从同源 `/api/runtime/sys/v1.0/userinfos/data` 读取 `userInfo.tenantId`。IDE 向元建模后端请求 `GET /active-scene?tenantId=...`，加载当前租户唯一生效的已发布场景。入口 URL 不用传场景 ID。用户不能自行切换。无生效场景时显示空状态。

## 初始化

在后端服务器的脚本目录运行。假设两个包分别属于租户 110000 和 120000。

```bash
bash sp-initialize.sh /root/industrial.zip 110000
bash sp-initialize.sh /root/agricultural.zip 120000
```

- 新包在 `scene.json` 和 `manifest.json` 内记录 `tenantId`，可省略第二个参数。也可用环境变量 `SOLO_TENANT_ID` 指定目标。参数优先于环境变量。包内租户与目标不一致时拒绝导入。只有 `userId` 的旧包必须明确提供目标租户。
- 在同一租户下可多次导入不同的场景包。最后导入或发布的已发布场景生效。导入其他草稿不影响当前场景。取消发布、删除或解除当前场景关联后，IDE 不会自动选取其他场景。
- 场景和区域逻辑 ID 仍需分别全局唯一。共享领域、模板、设备模型和组件须提前授予目标租户，重复导入不会覆盖共享定义。
- 初始化只导入业务数据，不部署 IDE 静态文件，也不把物理设备直接接入新场景。

## 部署和升级

1. 使用 `sp-install.sh` 安装或更新公共服务，保留已有数据卷。确认元建模服务已支持租户。现有库升级时对每个业务库执行 `sql/tenant-resources.sql`，与元建模后端的 `sql/v8_tenant_resources.sql` 一致。完全空的库用含基础结构的场景包初始化。
2. `sp-initialize.sh` 转调 `sp-import.sh`。后者检查目标租户，在独立临时目录解包，仅对空库导入基础 SQL，再执行租户表和根区域兼容脚本，最后把 ZIP 和租户提交给 `POST /scenes/import`。包根目录必须有 `scene.json`，空库还需要 `sql/lowcodeDemo.sql` 或唯一的基础 SQL 文件。默认访问本机 8080，可用 `SOLO_BACKEND_URL` 指定同一数据库对应的后端根地址。
3. 从旧版升级时按元建模后端的 `USER_RESOURCE_FILTERING.md` 核对实际租户和场景，使用 `sql/migrate_user_to_tenant.sql` 迁移或由管理员分配。不要按用户编号自动推算租户。授权和生效场景写入 MySQL。
4. 设备接入服务的 `PERMISSIONS_SCOPE_URL` 应指向本环境元建模服务 `/internal/device-scope`，服务密钥与后端一致。设备库根地址与权限服务使用同一后端。需要保留已接入设备时，在设备项目运行 `npm run migrate:devices -- 110000 28` 预览并核对，添加 `--apply` 才会写入。该命令只复制目标租户和当前场景获准访问的设备。
5. 部署 Workbench 和 IDE 的前端构建产物，保留同源 `/api`、`/solo-mte-8080`、`/workbench`、`/devices`、`/deviceShadows`、`/discoverDevices`、`/providers`、`/system`、`/ws` 的转发以及查询参数和会话。普通接口信任传入的租户，外部访问应由网关按 iGIX 会话核验。

## 验证

使用同一租户的两个账号进入相同 IDE 地址，两者应看到同一场景、区域和已接入设备。在其他租户中登录，场景及设备绑定按各自授权展示。Workbench 可以编辑本租户的多个场景，只有标记为“当前场景”的卡片提供进入入口。管理租户的管理员可在权限管理中更改生效场景。

## 兼容脚本

- `sp-deploy.sh` 兼容旧调用方式，转调 `sp-import.sh <scene.zip> [tenantId]`。不覆盖全局配置或重启 IDE。
- `sp-templates.sh` 将页面和控件模板写入全局静态索引。`sp-templates-clean.sh` 按模板 ID 清理这些文件，无法恢复被覆盖的旧内容。租户初始化不自动调用这两个脚本，避免把租户的模板发布到共享索引。
