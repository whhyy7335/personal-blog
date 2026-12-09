# 个人博客后台管理系统

基于 **Vue 3 + FastAPI + SQLite** 的轻量级、前后端分离、易于自托管的个人博客后台管理系统。

## 技术栈

- **前端**：Vue 3 (`<script setup lang="ts">`) + TypeScript + Vite + Element Plus + Pinia + Vue Router 4 + Axios + `md-editor-v3` + ECharts + DOMPurify
- **后端**：Python 3.10+ + FastAPI + Pydantic v2 + SQLAlchemy 2.0 + Alembic + PyJWT + Bcrypt
- **数据库**：SQLite 3（强制开启 `WAL` 模式、`foreign_keys = ON`、`busy_timeout = 5000`）

## 核心功能

- **认证安全**：JWT Bearer 登录鉴权、防爆破限流（5 次失败锁定 5 分钟）、密码复杂度校验
- **仪表盘**：KPI 核心统计、近 7/30 天发文与阅读趋势（ECharts）、待审评论与最近草稿快捷入口
- **文章管理**：Markdown 实时预览编辑器、图片粘贴/拖拽上传、草稿自动保存（本地 + 云端）、置顶/推荐/允许评论控制、软删除与回收站恢复
- **分类与标签**：唯一性校验、系统默认「未分类」保护及文章自动迁移、标签颜色与行内快速创建
- **评论管理**：状态筛选、单条/批量审核、博主快捷回复（`is_admin` 标识）
- **媒体资源**：本地 `uploads/YYYY/MM/` 分目录 UUID 存储、Magic Bytes 文件头校验、引用检测防误删
- **系统设置与备份**：站点配置与博主名片维护、SQLite 在线快照备份（`.db`）、带 YAML Frontmatter 的 Markdown 批量导出（`.zip`）

## Windows 本地开发启动

### 1. 后端准备（首次）

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe scripts\init_db.py
.\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
```

> 默认管理员账号：`admin` / `Admin123456`（可在 `backend/.env` 中修改，首次登录后请及时修改密码）。

### 2. 前端准备（首次）

```powershell
cd frontend
npm install
npm run dev
```

启动后访问：`http://localhost:5173`，API 文档地址：`http://127.0.0.1:8000/docs`。

### 3. 一键启动脚本

完成首次依赖安装后，可直接运行根目录脚本同时拉起前后端服务：

```powershell
.\start-dev.ps1
```

## Docker 部署

```powershell
docker compose up -d --build
```

部署后访问 `http://localhost:8080`，SQLite 数据与上传图片持久化保存在 `./backend/data` 与 `./backend/uploads`。

## 运行测试

```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```
