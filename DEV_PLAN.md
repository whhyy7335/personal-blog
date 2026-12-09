# 个人博客后台管理系统 — 开发计划（DEV_PLAN）

## 1. 文档信息与开发策略

| 项目 | 说明 |
| :--- | :--- |
| **关联需求文档** | [PRD.md](./PRD.md)（`v1.0.0`） |
| **技术栈** | 前端：`Vue 3` + `TypeScript` + `Element Plus` ｜ 后端：`FastAPI` + `SQLAlchemy 2.0` ｜ 数据库：`SQLite 3` |
| **参考开发者画像** | GitHub：[whhyy7335](https://github.com/whhyy7335)（个人全栈独立开发，Windows 环境） |
| **预计总工期** | 5 个迭代周期（合计约 **18 个有效开发日**，可按课余/业余节奏拆分为 3–4 周） |

### 1.1 基于开发者画像的定制开发策略

结合 [whhyy7335](https://github.com/whhyy7335) 公开仓库的技术积累与工作流特征，本开发计划采用如下针对性策略：

1. **发挥前端交互与自定义 UI 优势**：参考你在 `character-classic-ui`（HTML/交互 UI）与 `createful-web`（CSS 视觉设计）中的经验，后台管理端在保证 `Element Plus` 研发效率的同时，将重点打磨仪表盘卡片、媒体库画廊与 `md-editor-v3` 写作界面的交互体验。
2. **无缝衔接 Markdown 笔记沉淀习惯**：参考 `xueai.app-learning-notes` 的 Markdown 知识管理习惯，将“Markdown 编辑器图片粘贴上传”、“草稿自动保存”及“含 YAML Frontmatter 的 Markdown 批量导出”作为高优先体验闭环，方便将日常学习笔记一键整理为正式博文。
3. **适配 Windows 本地开发流**：参考 `notchprompt-win` 等 Windows 桌面环境实践，计划中的所有脚手架命令、虚拟环境激活、路径处理与启动脚本均优先适配 **Windows PowerShell + VS Code**，并提前规避 Windows 路径分隔符（`\`）与静态资源 URL（`/`）不一致的常见隐患。
4. **纵深打通（Vertical Slice）单人迭代法**：避免“先写完所有后端再写所有前端”带来的联调风险。每个 Sprint 均按“数据库/接口 -> 前端联调 -> 自测验收”纵深推进，确保每完成一个 Sprint 都能独立运行与演示。

---

## 2. 开发前准备与工程规范（Day 0）

### 2.1 本地开发环境检查（Windows PowerShell）

开始编码前，请确认本地已安装以下基础工具：

| 工具 | 最低版本要求 | 用途 | 检查命令（PowerShell） |
| :--- | :--- | :--- | :--- |
| **Python** | `3.10+` | 运行 FastAPI 后端与 Alembic | `python --version` |
| **Node.js / npm** | `18.x` 或 `20.x LTS` | 构建与运行 Vue 3 + Vite 前端 | `node -v` / `npm -v` |
| **Git** | `2.40+` | 版本控制与 GitHub 推送 | `git --version` |
| **SQLite 查看器** | DB Browser for SQLite / VS Code 插件 | 可视化检查 `blog.db` 表结构与数据 | - |

推荐 VS Code 扩展：`Vue (Official) Volar`、`Python`、`Pylance`、`ESLint`、`SQLite Viewer`。

### 2.2 Git 分支与提交规范

建议将项目初始化为 Git 仓库并推送至 GitHub（如 `whhyy7335/personal-blog-admin`）：

- **分支模型**：
  - `main`：稳定可运行主干分支，每个 Sprint 完成验收后合并。
  - `feat/<sprint-or-module>`：功能开发分支（如 `feat/sprint0-init`、`feat/sprint2-articles`）。
- **提交信息规范（Conventional Commits）**：
  - `feat(article): 添加文章软删除与回收站恢复接口`
  - `fix(media): 修复 Windows 下图片相对路径反斜杠问题`
  - `docs: 更新 README 启动说明`
  - `chore: 初始化后端 Alembic 迁移脚本`

### 2.3 仓库 `.gitignore` 必配清单

在项目根目录 `bolg/.gitignore` 中务必排除本地运行产物与敏感配置，严禁将密钥或本地数据库提交至 GitHub：

```gitignore
# 环境变量与密钥
.env
.env.local
.env.*.local

# Python 与后端运行产物
backend/.venv/
__pycache__/
*.py[cod]
backend/data/*.db
backend/data/*.db-wal
backend/data/*.db-shm
backend/uploads/

# 前端依赖与构建产物
frontend/node_modules/
frontend/dist/

# IDE 与系统文件
.vscode/
.DS_Store
Thumbs.db
```

---

## 3. 总体开发路线图与排期总览

```mermaid
flowchart LR
    S0["Sprint 0: 脚手架与数据库建模 (Day 1-2)"] --> S1["Sprint 1: 认证安全与后台框架 (Day 3-5)"]
    S1 --> S2["Sprint 2: 分类标签与文章闭环 (Day 6-10)"]
    S2 --> S3["Sprint 3: 媒体评论仪表盘与公开API (Day 11-14)"]
    S3 --> S4["Sprint 4: 设置备份测试与部署 (Day 15-18)"]
```

| 迭代周期 | 周期范围 | 迭代目标 | 核心交付物 | 对应 PRD 章节 |
| :--- | :--- | :--- | :--- | :--- |
| **Sprint 0** | Day 1–2（2 天） | 工程初始化、数据库建表与前后端连通 | `backend/` 与 `frontend/` 骨架、8 张 SQLite 表、健康检查联调 | 第 3、5、6.1 节 |
| **Sprint 1** | Day 3–5（3 天） | 管理员登录鉴权与后台布局框架 | JWT 登录/改密 API、登录限流、路由守卫、管理端侧边栏布局 | 第 4.1 节 |
| **Sprint 2** | Day 6–10（5 天） | 博客核心内容生产闭环（MVP） | 分类/标签 CRUD、文章全生命周期管理、`md-editor-v3` 写作与自动保存 | 第 4.3–4.5 节 |
| **Sprint 3** | Day 11–14（4 天） | 互动、媒体资源、数据洞察与公开接口 | 本地图片库与粘贴上传、评论审核回复、仪表盘 ECharts、Public APIs | 第 4.2、4.6–4.7、6.3 节 |
| **Sprint 4** | Day 15–18（4 天） | 系统设置、容灾备份、自动化测试与部署 | 站点设置、SQLite 快照与 Markdown Zip 导出、`pytest` 用例、Docker 部署 | 第 4.8、7、8 节 |

---

## 4. 分阶段详细开发任务清单（WBS）

### Sprint 0：脚手架搭建、数据库建模与联调链路打通（Day 1–2）

**目标**：完成目录结构初始化、SQLite 8 张表建模与迁移，并跑通前端 Vite 代理请求后端 `/api/v1/health`。

#### 后端任务（FastAPI + SQLite）
- [ ] 在 `bolg/backend` 创建 Python 虚拟环境（`python -m venv .venv`）并安装核心依赖：`fastapi`, `uvicorn[standard]`, `sqlalchemy`, `alembic`, `pydantic-settings`, `pyjwt`, `passlib[bcrypt]`, `python-multipart`。
- [ ] 编写 `app/core/config.py`，使用 `pydantic-settings` 从 `.env` 读取 `DATABASE_URL`、`JWT_SECRET_KEY`、`UPLOAD_DIR`、`CORS_ORIGINS` 等配置，并提供 `.env.example`。
- [ ] 编写 `app/db/session.py`，配置 SQLAlchemy Engine 并注册连接事件钩子，强制每次连接执行：
  - `PRAGMA foreign_keys = ON`
  - `PRAGMA journal_mode = WAL`
  - `PRAGMA synchronous = NORMAL`
  - `PRAGMA busy_timeout = 5000`
- [ ] 编写统一的响应工具 `app/core/response.py`（封装 `{code: 0, message, data}` 与分页模型）以及全局异常处理器（统一捕获 `HTTPException` 与 `RequestValidationError`）。
- [ ] 在 `app/models/` 下按 PRD 第 5.2 节定义全部 8 个 ORM 模型：`User`、`Category`、`Tag`、`Article`、`ArticleTag`、`Comment`、`Media`、`SiteSetting`，并声明 PRD 第 5.3 节中的核心索引。
- [ ] 初始化 Alembic（`alembic init alembic`），生成初始迁移脚本并执行 `alembic upgrade head` 验证建表成功。
- [ ] 编写 `scripts/init_db.py` 初始化脚本：自动创建默认管理员账号（密码读取环境变量或默认提示修改）、初始化受保护分类“未分类”（`slug: uncategorized`）以及默认 `site_settings` 键值。
- [ ] 实现 `/api/v1/health` 健康检查接口（校验数据库连接可用）。

#### 前端任务（Vue 3 + Vite）
- [ ] 在 `bolg/frontend` 使用 `npm create vite@latest . -- --template vue-ts` 初始化工程。
- [ ] 安装核心依赖：`element-plus`, `@element-plus/icons-vue`, `pinia`, `vue-router`, `axios`。
- [ ] 配置 `vite.config.ts`：设置 `@/` 路径别名及开发代理（将 `/api` 与 `/uploads` 代理至 `http://127.0.0.1:8000`）。
- [ ] 编写 `src/utils/request.ts` 封装 Axios 实例，统一解析 `{code, message, data}` 响应结构并在异常时弹出 `ElMessage.error`。

#### Sprint 0 验收标准（DoD）
- `backend/data/blog.db` 成功生成，8 张表、外键约束与索引均可通过 SQLite 工具查验。
- 访问 `http://127.0.0.1:8000/docs` 可正常查看 Swagger 接口文档；前端页面成功调用 `/api/v1/health` 并展示返回结果。

---

### Sprint 1：认证安全与后台主框架（Day 3–5）

**目标**：实现安全的管理员认证体系与后台基础框架，确保所有管理路由与接口受保护。

#### 后端任务
- [ ] 编写 `app/core/security.py`：封装 `hash_password` / `verify_password`（Bcrypt）以及 `create_access_token` / `decode_access_token`（PyJWT）。
- [ ] 实现登录防爆破限流器（内存滑动窗口或 TTL 缓存）：同一 IP 或账号连续失败 5 次锁定 5 分钟，返回 `429 Too Many Requests`。
- [ ] 实现依赖注入 `get_current_admin`：解析 `Authorization: Bearer <token>`，校验签名、过期时间与用户 `is_active` / `role == 'admin'` 状态。
- [ ] 开发认证接口（`app/api/v1/admin/auth.py`）：
  - `POST /api/v1/admin/auth/login`（校验账密、更新 `last_login_at`、签发 JWT）
  - `GET /api/v1/admin/auth/me`（返回当前管理员信息，脱敏隐藏 `password_hash`）
  - `PUT /api/v1/admin/auth/password`（校验原密码与新密码复杂度 >= 8 位含字母数字）

#### 前端任务
- [ ] 编写 `src/stores/auth.ts`（Pinia）：管理 `token`（持久化至 `localStorage`）、`userInfo`、登录/登出 action。
- [ ] 完善 Axios 请求拦截器（自动附加 `Bearer` Token）与响应拦截器（捕获 `401` 时清理状态并跳转 `/login?redirect=...`）。
- [ ] 配置 `src/router/index.ts` 与全局前置守卫 `beforeEach`：未登录访问后台页面重定向登录页，已登录访问 `/login` 重定向仪表盘。
- [ ] 开发登录页 `src/views/LoginView.vue`：支持表单校验、Enter 键提交、Loading 防重复点击。
- [ ] 开发后台主布局 `src/layouts/AdminLayout.vue`：可折叠侧边菜单（仪表盘、文章、分类、标签、评论、媒体、系统设置）、顶部面包屑、管理员头像下拉菜单（修改密码弹窗、退出登录）。

#### Sprint 1 验收标准（DoD）
- 未登录状态下请求任意 `/api/v1/admin/*` 受保护接口返回 `401`。
- 连续输入错误密码 5 次触发 `429` 锁定提示；正确登录后可正常进入后台主框架，刷新页面登录态不丢失，修改密码后旧密码失效。

---

### Sprint 2：分类、标签与文章核心生产闭环（Day 6–10）

**目标**：完成核心 MVP——博主可在后台完整进行分类管理、标签管理、Markdown 文章撰写、草稿保存、发布与回收站管理。

#### 后端任务
- [ ] **分类模块**（`app/api/v1/admin/categories.py`）：
  - 实现 `GET / POST / PUT / DELETE` 全套接口，查询列表时聚合统计每类下的文章数量。
  - 校验 `name` 与 `slug` 全局唯一；禁止删除系统默认分类 `uncategorized`。
  - 删除安全规则：若存在关联文章，默认返回 `422` 提示先迁移，或支持传参 `?reassign_to_default=true` 自动将文章归入 `uncategorized`。
- [ ] **标签模块**（`app/api/v1/admin/tags.py`）：
  - 实现 `GET / POST / PUT / DELETE` 接口，支持关键词检索与文章计数统计。
  - 校验 `name`、`slug` 唯一及 Hex 色值格式；删除时借助外键 `ON DELETE CASCADE` 自动解除 `article_tags` 关联。
- [ ] **文章模块**（`app/api/v1/admin/articles.py`）：
  - `GET /api/v1/admin/articles`：支持关键词（标题/摘要）、状态（`draft`/`published`/`trashed`）、分类 ID、标签 ID 筛选，支持排序与分页。
  - `POST` 与 `PUT` 接口：校验 `slug` 合法性（`^[a-z0-9]+(?:-[a-z0-9]+)*$`）及全库唯一性；`summary` 留空时自动提取 Markdown 纯文本前 150 字；首次置为 `published` 自动写入 `published_at`。
  - `PATCH /api/v1/admin/articles/{id}/status`：实现 PRD 第 4.3 节状态机流转校验（发布、撤回草稿、软删除写入 `deleted_at`、从回收站恢复至草稿）。
  - `POST /api/v1/admin/articles/batch` 与 `DELETE /api/v1/admin/articles/{id}`：支持批量操作；仅 `trashed` 状态允许物理彻底删除。

#### 前端任务
- [ ] 开发分类管理页 `src/views/CategoryView.vue`：表格展示、新增/编辑弹窗、安全删除确认交互。
- [ ] 开发标签管理页 `src/views/TagView.vue`：标签色彩徽章展示、颜色选择器弹窗、搜索与删除。
- [ ] 开发文章列表页 `src/views/ArticleListView.vue`：
  - 顶部状态 Tab 切换（全部 / 已发布 / 草稿 / 回收站）+ 多条件筛选栏。
  - 批量勾选操作栏（批量发布、撤回、移入回收站、彻底删除）。
  - 行内快捷开关或状态变更操作。
- [ ] 安装 `md-editor-v3`，开发文章编辑页 `src/views/ArticleEditView.vue`：
  - 左右分栏 Markdown 写作与实时预览、字数统计。
  - 右侧/抽屉属性面板：标题、自动生成/手动编辑 `slug`、摘要、分类下拉、标签多选（支持输入回车行内创建新标签）、封面图、置顶/推荐/允许评论开关。
  - **草稿自动保存**：编辑中定时每 30 秒暂存 `localStorage`（防止浏览器意外关闭），已建文章防抖自动提交后端草稿保存。

#### Sprint 2 验收标准（DoD）
- 分类、标签与文章的增删改查及所有唯一性冲突提示均正常生效。
- 文章从新建草稿 -> 自动保存 -> 发布 -> 撤回 -> 移入回收站 -> 恢复 -> 永久删除全流程闭环无报错。

---

### Sprint 3：媒体上传、评论管理、仪表盘与公开接口（Day 11–14）

**目标**：打通图片上传与编辑器联动、访客评论审核闭环、首页数据图表展示及前台所需公开 API。

#### 后端任务
- [ ] **媒体模块**（`app/api/v1/admin/media.py`）：
  - 在 `main.py` 挂载 `/uploads` 静态文件目录（`StaticFiles`）。
  - `POST /api/v1/admin/media/upload`：校验扩展名白名单（`jpg/jpeg/png/webp/gif`）、校验文件头 Magic Bytes、校验大小 `<= 5MB`；按 `uploads/YYYY/MM/` 目录生成 UUID 文件名保存（注意 URL 统一使用 `/`），写入 `media` 表并返回 URL。
  - `GET /api/v1/admin/media`：分页返回媒体列表。
  - `DELETE /api/v1/admin/media/{id}`：检查 `articles.cover_image` 与 `articles.content` 是否引用该 URL；若被引用且未传 `?force=true` 返回引用文章数提示，确认后删库并删除磁盘文件。
- [ ] **评论模块**（`app/api/v1/admin/comments.py`）：
  - 分页列表支持按状态（`pending/approved/rejected/spam`）与文章过滤。
  - 单条/批量状态更新（`PATCH` / `POST batch-status`）、删除评论。
  - `POST /api/v1/admin/comments/{id}/reply`：博主回复，自动设置 `is_admin=1` 与 `status='approved'`。
- [ ] **仪表盘聚合接口**（`app/api/v1/admin/dashboard.py`）：
  - `GET /api/v1/admin/dashboard/stats`：汇总 KPI（已发布数、草稿数、分类数、标签数、待审评论数、总阅读量）、近 7/30 天按本地时区聚合趋势数据（无数据补 0）、最近 5 条待审评论与最近 5 篇草稿。
- [ ] **配套公开接口**（`app/api/v1/public/`）：
  - 实现 `site-info`、已发布 `articles` 列表与详情（按 `slug` 查询并自增 `view_count`）、`categories`、`tags`、文章评论列表与访客评论提交（受 `allow_comment`、`comment_need_audit` 开关及提交限流控制）。

#### 前端任务
- [ ] 开发媒体库页面 `src/views/MediaView.vue`：瀑布流/网格画廊、多图拖拽上传、一键复制 Markdown 链接与 URL、带引用警告的删除确认。
- [ ] 封装通用组件 `src/components/MediaPicker.vue` 并集成至文章封面选择；同时在 `md-editor-v3` 的 `onUploadImg` 钩子中对接媒体上传接口，实现写作时直接截图粘贴插图。
- [ ] 开发评论管理页 `src/views/CommentView.vue`：状态 Tab、单条/批量审核按钮、博主回复弹窗、HTML 文本安全展示。
- [ ] 安装 `echarts`，开发仪表盘页面 `src/views/DashboardView.vue`：KPI 统计卡片、近 7/30 天切换折线/柱状图、待审评论快捷处理区、最近草稿快捷编辑入口与常用快捷按钮。

#### Sprint 3 验收标准（DoD）
- 在 Markdown 编辑器粘贴图片可自动上传并渲染预览；媒体库删除被引用的图片时会给出明确警告。
- 通过公开接口模拟访客发表评论后，后台待审数增加，管理员可在后台通过并回复；仪表盘数据与图表准确呈现。

---

### Sprint 4：系统设置、数据备份、测试与部署上线（Day 15–18）

**目标**：完善站点设置、一键容灾备份与导出能力，补充自动化测试并完成生产构建与容器化部署配置。

#### 后端任务
- [ ] **系统设置接口**（`app/api/v1/admin/settings.py`）：
  - `GET` 与 `PUT /api/v1/admin/settings`：批量读写站点标题、副标题、SEO 描述、Logo、Favicon、页脚版权、ICP 备案号、博主昵称/头像/Bio/社交链接 JSON、评论总开关与先审后发开关。
- [ ] **数据备份与导出接口**（`app/api/v1/admin/backup.py`）：
  - `GET /api/v1/admin/backup/database`：在临时目录使用 Python `sqlite3` 原生 `.backup()` API 生成 WAL 一致性快照 `blog_backup_YYYYMMDD_HHMMSS.db`，通过 `FileResponse` / `StreamingResponse` 下载并在完成后清理临时文件。
  - `GET /api/v1/admin/backup/markdown`：遍历所有文章，生成带标准 YAML Frontmatter（`title`, `slug`, `category`, `tags`, `status`, `created_at`, `published_at`）的 `.md` 文件并内存打包为 `.zip` 返回下载。
- [ ] **生产安全加固**：环境变量控制是否关闭 `/docs` 与 `/redoc`，收紧 `CORS_ORIGINS`，补充结构化请求日志。

#### 前端任务
- [ ] 开发系统设置页 `src/views/SettingsView.vue`：分 Tab 表单（站点基本设置、博主个人名片、评论与显示策略、数据备份与导出区），支持从媒体库挑选 Logo/Favicon/头像，支持一键触发 `.db` 与 `.zip` 文件流下载。
- [ ] 全站 UI/UX 走查：PC 端与平板端（`>= 768px`）响应式折叠检查、高危操作二次确认检查、安装 `dompurify` 对预览/评论渲染做 XSS 安全检查。
- [ ] 生产构建验证：执行 `npm run build` 检查 TypeScript 类型（`vue-tsc --noEmit`）与 Vite 打包产物体积。

#### 测试与部署收尾
- [ ] 编写后端 `pytest` 自动化测试套件（`backend/tests/`）：覆盖认证鉴权、登录限流、文章状态机、分类安全删除、图片上传格式/大小拦截、SQLite 备份完整性校验。
- [ ] 编写 `Dockerfile`（前后端分离或 Nginx 托管前端静态文件 + 反代 FastAPI）与 `docker-compose.yml`（挂载 `./backend/data` 与 `./backend/uploads` 持久化卷）。
- [ ] 编写 Windows 本地一键启动脚本（`start-dev.ps1`）与完整 `README.md`（含架构图、启动步骤、默认账号初始化说明），提交并推送至 GitHub。

#### Sprint 4 验收标准（DoD）
- `pytest` 核心测试用例全部通过；`npm run build` 零错误零类型告警。
- 导出的 `.db` 快照可用 SQLite 工具正常打开且数据完整；导出的 `.zip` 内每篇 `.md` 文件 Frontmatter 格式规范。
- 依据 `README.md` 在全新环境下可顺利启动并登录使用。

---

## 5. 前后端协作与接口联调工作流

单人全栈开发建议按以下 **Schema-First（契约先行）** 四步法推进每个功能模块，避免反复返工：

1. **定义 Pydantic Schema**：先在 `backend/app/schemas/` 定义请求体与响应体字段及校验规则。
2. **实现 FastAPI 路由并在 `/docs` 自测**：利用 FastAPI 自带的 Swagger UI 注入 Bearer Token 验证接口入参、状态码与 SQLite 落库结果。
3. **编写前端 TS 类型与 API 封装**：在 `frontend/src/api/` 下建立对应模块文件（如 `article.ts`、`media.ts`），与后端 Schema 字段保持 1:1 类型对齐。
4. **开发页面并联调异常分支**：不仅测“正常流程”，同步测“字段为空、slug 重复、401 过期、删除受阻”等边界分支。

---

## 6. 测试与质量验收计划

### 6.1 后端自动化测试矩阵（`pytest` + `FastAPI TestClient`）

| 测试模块 | 必测用例 | 预期结果 |
| :--- | :--- | :--- |
| **认证安全** | 未携带 Token 请求管理接口；连续 5 次错误密码登录 | 返回 `401`；第 6 次触发 `429` |
| **文章生命周期** | 新建草稿 -> 发布 -> 校验 `published_at` -> 软删除 -> 恢复 -> 永久删除 | 状态流转严格符合状态机；重复 `slug` 返回 `422` |
| **分类与标签** | 删除含文章分类；删除 `uncategorized`；删除已绑定文章的标签 | 拦截或安全迁移；默认分类不可删；标签删除不误删文章 |
| **媒体上传** | 上传伪装扩展名的 `.txt` 为 `.png`；上传 >5MB 文件；删除被引用的图片 | Magic Bytes 校验拦截；超限拦截；未传 `force=true` 返回引用警告 |
| **备份导出** | WAL 模式写入新文章后立即触发 `/backup/database` 与 `/backup/markdown` | 下载的 `.db` 包含最新写入文章；`.zip` 可正常解压 |

### 6.2 前端与安全手工验收清单

- [ ] **XSS 攻击防御测试**：在文章正文与访客评论中插入 `<script>alert(1)</script>` 及 `<img src=x onerror=alert(1)>`，确认页面渲染与后台管理列表均不会执行脚本。
- [ ] **Token 过期体验测试**：手动清空或篡改 `localStorage` 中的 Token，在后台点击任意请求，确认自动提示并跳转登录页，登录后跳回原路径。
- [ ] **草稿防丢失测试**：在文章编辑页输入内容后直接刷新浏览器，确认草稿可恢复或已自动保存。
- [ ] **响应式检查**：在 `1920x1080` 桌面端与 `768x1024` 平板宽度下检查侧边栏折叠与表格横向滚动正常。

---

## 7. Windows + Vue 3 + FastAPI + SQLite 常见踩坑指南

| 场景 | 常见问题 | 解决方案 |
| :--- | :--- | :--- |
| **SQLite 外键不生效** | SQLite 默认关闭外键约束，导致 `ON DELETE CASCADE` / `SET NULL` 失效 | 必须在 SQLAlchemy `connect` 事件监听器中为**每个新连接**执行 `PRAGMA foreign_keys=ON` |
| **WAL 模式直接复制 `.db` 损坏** | 开启 WAL 后最新数据在 `.db-wal` 中，直接 `shutil.copy` 数据库文件会丢数据 | 备份接口必须使用 `sqlite3` 的 `src_conn.backup(dst_conn)` 在线热备份 API |
| **Windows 路径反斜杠污染 URL** | 使用 `os.path.join` 或 `str(Path)` 生成图片路径时带出 `\`（如 `2026\12\a.png`） | 入库与拼接对外 URL 时统一调用 `Path(...).as_posix()` 转为 `/` |
| **UTC 与本地时间显示偏差** | 数据库存 ISO-8601 UTC 字符串，前端直接展示会少 8 小时 | 后端统一存带 `Z` 的 UTC 时间；前端使用 `dayjs` 统一转换为本地 `YYYY-MM-DD HH:mm:ss` |
| **编辑器图片上传跨域/鉴权** | `md-editor-v3` 默认上传组件不会自动携带 JWT Header | 使用 `onUploadImg` 回调函数，内部改用封装好的 Axios 实例上传图片并返回 URL 数组 |
