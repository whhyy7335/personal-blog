# 个人博客后台管理系统 — 产品需求规格说明书（PRD）

## 1. 文档信息与版本记录

| 项目 | 说明 |
| :--- | :--- |
| **文档名称** | 个人博客后台管理系统产品需求规格说明书（PRD） |
| **当前版本** | `v1.0.0` |
| **编写日期** | `2026-12-02` |
| **技术栈** | 前端：`Vue 3` ｜ 后端：`FastAPI` ｜ 数据库：`SQLite` |
| **目标读者** | 产品经理、前端开发工程师、后端开发工程师、测试工程师、个人站长 |

### 1.1 版本变更记录

| 版本 | 日期 | 修改人 | 变更摘要 |
| :--- | :--- | :--- | :--- |
| `v1.0.0` | `2026-12-02` | 系统架构与产品规划 | 初始版本，完成架构选型、8 大功能模块、SQLite 表结构、API 规范与里程碑规划 |

### 1.2 术语与缩略语

| 术语 | 解释 |
| :--- | :--- |
| **SPA** | Single Page Application，单页应用 |
| **JWT** | JSON Web Token，用于后台管理员无状态身份认证 |
| **Slug** | URL 友好别名（如 `my-first-post`），用于文章、分类、标签的可读路由与 SEO |
| **WAL** | Write-Ahead Logging，SQLite 预写式日志模式，提升读写并发性能 |
| **ORM** | Object-Relational Mapping，对象关系映射（本系统采用 SQLAlchemy 2.0） |
| **KPI** | Key Performance Indicator，关键数据指标 |

---

## 2. 项目概述

### 2.1 背景与目标

本系统旨在为个人博主提供一套**轻量级、低运维成本、前后端分离、易于自托管（Self-hosted）**的个人博客后台管理系统。通过 `Vue 3` 构建现代化的管理控制台，结合 `FastAPI` 高性能异步接口与自动文档能力，配合单文件嵌入式数据库 `SQLite`，无需复杂外部数据库中间件即可在低配云服务器、NAS 或本地环境一键部署运行。

核心建设目标：
1. **极简高效的创作体验**：提供所见即所得的 Markdown 写作、草稿自动保存、图片拖拽粘贴上传与一键发布能力。
2. **完备的内容与互动管理**：支持文章生命周期管理、分类/标签体系维护、访客评论审核与博主回复。
3. **开箱即用的运维与数据安全**：支持站点配置管理、访问趋势统计、SQLite 数据库单文件一键备份与 Markdown 文章批量导出。

### 2.2 用户角色与权限说明

系统内置角色体系，当前以单博主管理为核心，同时通过 `users.role` 字段预留后续多作者扩展能力：

| 角色标识 | 角色名称 | 权限范围 |
| :--- | :--- | :--- |
| `admin` | 博主 / 超级管理员 | 拥有后台全部功能权限：仪表盘查看、文章全生命周期 CRUD、分类与标签管理、评论审核/回复/删除、媒体上传与删除、站点配置修改、数据备份与导出、修改个人密码 |
| `visitor` | 博客访客（前台） | 仅可通过公开接口浏览已发布文章、分类/标签列表、站点公开配置及提交评论，无权访问任何 `/api/v1/admin/*` 接口 |

### 2.3 产品范围界定

- **本期包含（In-Scope）**：
  - 个人博客后台管理端全部 Web 页面与交互功能（认证、仪表盘、文章、分类、标签、评论、媒体、系统设置）。
  - 后台管理端全套 RESTful API（`/api/v1/admin/*`）。
  - 为保障博客前台可联动运行，同步提供配套公开只读与评论提交接口（`/api/v1/public/*`）。
- **本期不包含（Out-of-Scope for v1.0）**：
  - 多租户 SaaS 化、开放注册与多用户协同审批流。
  - 付费专栏、会员订阅、在线支付等商业化功能。
  - 前台展示站点（Blog Frontend）的完整视觉页面开发（仅提供公开 API 契约支撑）。

---

## 3. 系统架构与技术栈

### 3.1 系统总体架构

系统采用经典的前后端分离架构，前端通过 Axios 与后端 FastAPI 进行 RESTful JSON 通信，后端通过 SQLAlchemy 2.0 读写 SQLite 数据库，并将上传的媒体文件持久化至本地磁盘目录，同时支持通过静态文件路由或反向代理（Nginx/Caddy）直接提供访问。

```mermaid
flowchart LR
    User["博主 / 管理员浏览器"] -->|"HTTPS / HTTP"| SPA["Vue 3 + Element Plus SPA"]
    SPA -->|"REST API + JWT Bearer"| API["FastAPI 应用服务 (Uvicorn)"]
    API -->|"Pydantic v2 校验"| Router["Admin / Public 路由层"]
    Router -->|"SQLAlchemy 2.0 ORM"| DB[("SQLite 3 数据库 (WAL 模式)")]
    Router -->|"文件读写"| Media["本地媒体存储 (uploads/YYYY/MM/)"]
    API -->|"StaticFiles / Nginx 映射"| User
```

### 3.2 技术栈选型清单

| 层级 | 技术/组件 | 选型版本/说明 | 选型理由 |
| :--- | :--- | :--- | :--- |
| **前端框架** | `Vue 3` + `TypeScript` | Composition API (`<script setup>`) | 类型安全、逻辑复用性好、生态成熟 |
| **前端构建** | `Vite` | Vite 5+ | 极速冷启动与热更新（HMR） |
| **UI 组件库** | `Element Plus` | 最新稳定版 | 中后台表单、表格、弹窗、分页组件完备，开发效率高 |
| **状态与路由** | `Pinia` + `Vue Router 4` | 官方推荐组合 | 轻量状态管理（Token/用户信息）与动态路由守卫 |
| **Markdown 编辑器** | `md-editor-v3` | Vue 3 原生支持 | 支持分栏实时预览、代码高亮、图片拖拽/粘贴上传、目录生成 |
| **HTTP 与图表** | `Axios` + `ECharts` | 请求拦截 + 数据可视化 | 统一注入 JWT 与处理 401；仪表盘趋势图渲染 |
| **后端框架** | `FastAPI` + `Uvicorn` | Python 3.10+ | 高性能异步框架，原生集成 OpenAPI (`/docs`) 自动接口文档 |
| **数据校验** | `Pydantic v2` | FastAPI 内置 | 强类型请求/响应 Schema 校验与序列化 |
| **ORM 与迁移** | `SQLAlchemy 2.0` + `Alembic` | 支持 `aiosqlite` 异步或同步 Session | 防止 SQL 注入，支持数据库结构版本化平滑迁移 |
| **安全认证** | `PyJWT` + `passlib[bcrypt]` | JWT + Bcrypt 哈希 | 无状态身份令牌与行业标准慢哈希密码存储 |
| **数据库** | `SQLite 3` | 开启 `WAL` 与外键约束 | 单文件零配置部署，满足个人博客读写负载 |

### 3.3 推荐项目目录结构（Monorepo）

```text
bolg/
├── PRD.md                        # 本需求规格说明书
├── backend/                      # FastAPI 后端工程
│   ├── app/
│   │   ├── main.py               # 应用入口、CORS、静态资源挂载、Lifespan
│   │   ├── core/                 # 配置(.env)、安全(JWT/Bcrypt)、异常处理、依赖注入
│   │   ├── db/                   # SQLAlchemy Engine(WAL/FK)、Session、Base
│   │   ├── models/               # ORM 数据表模型
│   │   ├── schemas/              # Pydantic 请求/响应模型
│   │   ├── api/v1/               # admin/ 与 public/ 路由模块
│   │   └── services/             # 业务逻辑与数据备份导出服务
│   ├── alembic/                  # 数据库迁移脚本
│   ├── data/                     # SQLite 数据库文件存放目录 (blog.db)
│   ├── uploads/                  # 本地媒体文件存储 (YYYY/MM/)
│   └── requirements.txt
└── frontend/                     # Vue 3 后台管理端工程
    ├── src/
    │   ├── api/                  # Axios 实例与分模块 API 请求封装
    │   ├── router/               # 路由表与认证守卫
    │   ├── stores/               # Pinia 状态管理 (auth, site)
    │   ├── layouts/              # 后台主框架布局 (侧边栏、顶栏、面包屑)
    │   ├── views/                # 登录、仪表盘、文章、分类、标签、评论、媒体、设置页面
    │   └── components/           # 通用业务组件 (MarkdownEditor, MediaPicker 等)
    ├── package.json
    └── vite.config.ts
```

---

## 4. 核心功能需求

### 4.1 认证与账号安全

- **功能描述**：保护后台管理界面与敏感写接口，确保仅通过认证的管理员可访问后台资源。
- **核心子功能**：
  1. **管理员登录**：支持通过 `username`（或 `email`）+ `password` 登录，校验通过后签发 JWT Access Token（默认有效期 `24 小时`，可配置）。
  2. **当前用户信息获取**：前端刷新页面时调用 `/api/v1/admin/auth/me` 恢复管理员基本信息（昵称、头像、角色）。
  3. **退出登录**：前端清除本地持久化 Token 与 Pinia 状态，并跳转至登录页（可选支持服务端 Token 黑名单或版本号失效机制）。
  4. **修改密码**：需校验“原密码”正确性，新密码需满足复杂度要求（至少 8 位，包含字母与数字），修改成功后强制失效旧凭证并提示重新登录。
- **业务规则与边界条件**：
  - **登录防暴力破解**：同一 IP 或同一账号连续登录失败 5 次后，触发临时锁定或冷却限制（如锁定 5 分钟并返回 `429 Too Many Requests`）。
  - **401 自动拦截**：Axios 响应拦截器捕获 `HTTP 401` 时，自动清理本地 Token、提示“登录已过期”并重定向至 `/login?redirect=<current_path>`。
  - **初始化管理员**：首次启动系统若 `users` 表为空，通过 CLI 初始化脚本或环境变量自动创建默认管理员账号，并在首次登录后引导修改密码。
- **验收标准**：
  - 未登录访问任何 `/admin/*` 路由或 `/api/v1/admin/*` 接口（除登录外）均被拦截并跳转/返回 `401`。
  - 密码在数据库中必须以 `bcrypt` 密文存储，接口响应绝不返回 `password_hash`。

---

### 4.2 仪表盘（Dashboard）

- **功能描述**：登录后默认首页，集中呈现博客核心运行指标、创作活跃度及待办事项。
- **核心子功能**：
  1. **KPI 统计卡片**：展示「已发布文章数」、「草稿数」、「分类总数」、「标签总数」、「待审核评论数」、「全站累计阅读量」。
  2. **发文与访问趋势图（ECharts）**：支持切换“近 7 天 / 近 30 天”维度，展示每日发文数量与文章阅读量变化曲线。
  3. **快捷待办列表**：展示最近 5 条待审核评论（支持快捷“通过 / 拒绝 / 跳转详情”）以及最近编辑的 5 篇草稿（支持一键进入编辑页）。
  4. **快捷入口**：提供“新建文章”、“上传图片”、“导出备份”快捷按钮。
- **业务规则**：
  - 已软删除（处于回收站 `trashed`）的文章不计入“已发布文章数”与“草稿数”。
  - 趋势图统计时间按系统配置的时区（默认 `Asia/Shanghai`）聚合展示，无数据日期补 `0`。
- **验收标准**：仪表盘所有数据均实时聚合自 SQLite，加载时间 < 500ms，图表自适应屏幕缩放。

---

### 4.3 文章管理

- **功能描述**：系统最核心的内容生产模块，支持文章的撰写、编辑、分类归属、打标、发布控制与生命周期管理。

#### 文章生命周期状态流转

```mermaid
stateDiagram-v2
    [*] --> draft : "新建草稿 / 自动保存"
    draft --> published : "立即发布"
    published --> draft : "撤回为草稿"
    draft --> trashed : "移入回收站"
    published --> trashed : "移入回收站"
    trashed --> draft : "恢复至草稿"
    trashed --> [*] : "永久删除 (不可逆)"
```

- **核心子功能**：
  1. **文章列表与多维检索**：
     - 分页表格展示：封面缩略图、标题、分类、标签徽章、状态标签、置顶/推荐标识、阅读量、评论数、发布时间/更新时间、操作列。
     - 检索与筛选：按标题/摘要关键词搜索；按状态（全部 / 已发布 / 草稿 / 回收站）、分类、标签过滤；支持按创建时间、发布时间、阅读量排序。
     - 批量操作：批量发布、批量撤回草稿、批量移入回收站、回收站内批量彻底删除。
  2. **Markdown 编辑器（新建 / 编辑页）**：
     - 集成 `md-editor-v3`，支持左右分栏实时预览、全屏写作、代码语法高亮、字数统计与预计阅读时长计算。
     - 支持工具栏上传、拖拽图片及剪贴板粘贴图片，自动调用媒体上传接口并插入 `![alt](url)` 语法。
  3. **文章属性设置面板**：
     - **基础信息**：文章标题（必填，最大 200 字符）、自定义 URL `slug`（支持按标题自动生成拼音/英文 slug 并校验全库唯一性）、文章摘要（选填，留空时后端/前端自动截取正文纯文本前 150 字）。
     - **组织归类**：单选分类、多选标签（支持在输入框直接回车创建新标签）。
     - **视觉与策略**：封面图（支持直接上传或从媒体库选择）、置顶开关（`is_pinned`）、推荐开关（`is_featured`）、允许评论开关（`allow_comment`，默认开启）。
  4. **草稿自动保存**：编辑页面每 30 秒或内容变更防抖后，本地 `localStorage` 暂存并在已创建文章时静默调用保存接口，避免意外关闭丢失内容。
- **业务规则与边界条件**：
  - `slug` 仅允许小写字母、数字与连字符 `-`，若与其他文章（含回收站内文章）重复，保存时返回明确冲突提示。
  - 从 `draft` 首次变更为 `published` 且 `published_at` 为空时，自动写入当前 UTC 时间作为发布时间；再次编辑已发布文章不覆盖首次发布时间（除非手动修改）。
  - 删除普通文章默认执行**软删除**（标记 `status = 'trashed'` 并记录 `deleted_at`）；仅在“回收站”执行“永久删除”时才物理删除记录（并级联清理 `article_tags` 与关联评论）。
- **验收标准**：支持 Markdown 正文无损保存与渲染；草稿、发布、撤回、软删除、恢复、永久删除全流程状态流转准确无误。

---

### 4.4 分类管理

- **功能描述**：为文章提供结构化的树形（一期扁平单级）频道归类。
- **核心子功能**：
  1. 分类列表：展示名称、`slug`、描述、排序权重（`sort_order`）、关联文章数、创建时间。
  2. 新增 / 编辑分类：校验名称与 `slug` 全局唯一，支持调整排序号（数字越小越靠前）。
  3. 删除分类：二次确认弹窗。
- **业务规则与边界条件**：
  - **安全删除机制**：若该分类下仍有关联文章（含草稿与回收站），禁止直接静默破坏外键；提供两种明确策略（默认采用方案 A，或弹窗由管理员二选一）：
    - 方案 A（推荐）：拦截删除并提示“该分类下存在 N 篇文章，请先迁移文章或选择迁移至默认分类「未分类」”。
    - 方案 B：确认删除后自动将关联文章的 `category_id` 设为 `NULL` 或默认“未分类”ID。
  - 系统预设保护分类“未分类”（`slug: uncategorized`），不允许删除。
- **验收标准**：分类名称和 `slug` 不可重复；删除存在文章的分类不会产生脏数据或数据库外键异常。

---

### 4.5 标签管理

- **功能描述**：为文章提供多维度、灵活的关键词索引。
- **核心子功能**：
  1. 标签列表：支持按名称搜索，展示标签名、`slug`、标签颜色（十六进制色值如 `#409EFF`）、关联文章数。
  2. 新增 / 编辑标签：提供预设颜色选择器，校验名称与 `slug` 唯一性。
  3. 删除标签：二次确认后删除标签及其在 `article_tags` 中间表中的关联关系，不影响文章本身。
  4. 行内快速创建：在文章编辑页选择标签时，输入不存在的标签名可直接创建并绑定。
- **验收标准**：标签支持与文章多对多绑定；删除标签后，关联文章的标签列表同步移除该标签且文章数据完好。

---

### 4.6 评论管理

- **功能描述**：统一审核、管理访客评论，并支持博主以官方身份回复互动。
- **核心子功能**：
  1. **评论列表与筛选**：展示评论内容、所属文章标题（点击可跳转预览）、评论者昵称/邮箱/网站、IP 地址、状态（待审核 `pending` / 已通过 `approved` / 已拒绝 `rejected` / 垃圾 `spam`）、提交时间。
  2. **审核操作**：支持单条与批量操作（一键通过、标为拒绝、标为垃圾评论）。
  3. **管理员回复**：博主可在后台直接对任意评论发起回复，系统自动将该回复状态置为 `approved` 并打上 `is_admin = true` 标识，前台可展示“博主”认证徽章。
  4. **删除评论**：永久删除违规评论；若存在子回复，级联删除或提示确认。
- **业务规则与边界条件**：
  - 若系统设置开启“评论先审后发”，访客通过公开接口提交的评论初始状态为 `pending`，不会在前台展示；关闭则直接置为 `approved`。
  - 评论内容后端存储原文或做安全转义，前端渲染时严禁执行未过滤的 HTML/JS 脚本（防存储型 XSS）。
- **验收标准**：管理员可顺畅完成筛选、审核、回复、删除全操作；仪表盘“待审核评论数”随审核操作实时变化。

---

### 4.7 媒体资源管理

- **功能描述**：集中管理博客使用的封面图与正文配图，支持本地磁盘存储与便捷引用。
- **核心子功能**：
  1. **文件上传**：支持拖拽、点击上传及在文章编辑器内直接粘贴截图；后端按 `uploads/YYYY/MM/` 分目录存储，文件名使用 `UUID` 重命名防止覆盖与中文路径乱码。
  2. **媒体库画廊**：以网格卡片/列表模式展示已上传图片，显示缩略图、原始文件名、文件大小、图片宽高（可选）、上传时间。
  3. **快捷引用**：点击“复制 Markdown 链接”或“复制 URL”一键复制到剪贴板；在文章封面选择时可直接从媒体库弹窗选取。
  4. **删除资源**：删除数据库记录并同步清理磁盘物理文件。
- **业务规则与边界条件**：
  - **格式与大小限制**：仅允许图片白名单（`jpg`, `jpeg`, `png`, `webp`, `gif`），单文件默认上限 `5MB`；后端需同时校验文件扩展名与实际文件头（Magic Bytes / Content-Type），严禁上传可执行脚本或 SVG（除非额外做 SVG XSS 净化）。
  - **引用提示**：删除图片前，检索 `articles.cover_image` 与 `articles.content` 中是否引用了该图片 URL，若存在引用则弹出警告“该图片正被 N 篇文章引用，确认删除吗？”。
- **验收标准**：非法格式或超限文件被拒绝并返回清晰错误提示；成功上传后可通过静态路径正常加载图片。

---

### 4.8 系统设置与数据备份

- **功能描述**：配置博客全局元数据、博主名片信息，并提供可靠的数据容灾导出能力。
- **核心子功能**：
  1. **站点基础配置**：站点标题、副标题、站点描述（SEO Meta）、Logo、Favicon、页脚版权文案、ICP 备案号。
  2. **博主个人名片**：博主昵称、头像、个人简介（Bio）、社交链接（GitHub、Email、X/微博等 JSON 配置）。
  3. **互动与安全开关**：是否开启全站评论、是否开启“评论先审后发”、每页文章展示数量。
  4. **数据备份与导出**：
     - **SQLite 数据库一键备份**：调用 SQLite 原生 Online Backup API（确保在 WAL 模式下生成一致性快照）并打包下载 `blog_backup_YYYYMMDD_HHMMSS.db`。
     - **Markdown 批量导出**：将所有文章（含 YAML Frontmatter：标题、分类、标签、发布时间、slug）打包为 `.zip` 压缩包下载，便于迁移与离线归档。
- **验收标准**：修改配置后公开接口 `/api/v1/public/site-info` 立即生效；导出的 `.db` 文件可正常被 SQLite 工具打开且数据完整无损。

---

## 5. 数据库设计（SQLite Schema）

### 5.1 实体关系图（ER Diagram）

```mermaid
erDiagram
    users ||--o{ articles : "writes"
    categories ||--o{ articles : "categorizes"
    articles ||--o{ article_tags : "has"
    tags ||--o{ article_tags : "tagged_in"
    articles ||--o{ comments : "receives"
    comments ||--o{ comments : "replies_to"
    users ||--o{ media : "uploads"

    users {
        INTEGER id PK
        TEXT username UK
        TEXT email UK
        TEXT password_hash
        TEXT nickname
        TEXT role
    }
    categories {
        INTEGER id PK
        TEXT name UK
        TEXT slug UK
        INTEGER sort_order
    }
    tags {
        INTEGER id PK
        TEXT name UK
        TEXT slug UK
        TEXT color
    }
    articles {
        INTEGER id PK
        INTEGER author_id FK
        INTEGER category_id FK
        TEXT title
        TEXT slug UK
        TEXT status
        INTEGER view_count
        TEXT deleted_at
    }
    article_tags {
        INTEGER article_id PK,FK
        INTEGER tag_id PK,FK
    }
    comments {
        INTEGER id PK
        INTEGER article_id FK
        INTEGER parent_id FK
        TEXT author_name
        TEXT status
        INTEGER is_admin
    }
    media {
        INTEGER id PK
        INTEGER uploader_id FK
        TEXT filename
        TEXT file_path
        TEXT url
        INTEGER size
    }
    site_settings {
        TEXT key PK
        TEXT value
        TEXT description
    }
```

### 5.2 数据表详细定义

> **时间字段约定**：所有时间字段在 SQLite 中以 `TEXT` 类型存储标准 ISO-8601 UTC 字符串（例如 `2026-12-02T03:13:14Z`），由应用层统一格式化与时区转换。布尔字段在 SQLite 中以 `INTEGER`（`0` / `1`）存储。

#### 1. `users`（用户/管理员表）

| 字段名 | 类型 | 约束 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | - | 主键 ID |
| `username` | `TEXT` | `NOT NULL UNIQUE` | - | 登录用户名（3-32 字符） |
| `email` | `TEXT` | `NOT NULL UNIQUE` | - | 管理员邮箱 |
| `password_hash` | `TEXT` | `NOT NULL` | - | Bcrypt 加密后的密码哈希 |
| `nickname` | `TEXT` | `NOT NULL` | - | 前台/后台展示昵称 |
| `avatar` | `TEXT` | `NULL` | `NULL` | 头像 URL |
| `bio` | `TEXT` | `NULL` | `NULL` | 个人简介 |
| `role` | `TEXT` | `NOT NULL` | `'admin'` | 角色标识（`admin`） |
| `is_active` | `INTEGER` | `NOT NULL` | `1` | 账号是否启用（1 启用，0 禁用） |
| `last_login_at` | `TEXT` | `NULL` | `NULL` | 最近登录时间 |
| `created_at` | `TEXT` | `NOT NULL` | - | 创建时间 |
| `updated_at` | `TEXT` | `NOT NULL` | - | 更新时间 |

#### 2. `categories`（文章分类表）

| 字段名 | 类型 | 约束 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | - | 主键 ID |
| `name` | `TEXT` | `NOT NULL UNIQUE` | - | 分类名称 |
| `slug` | `TEXT` | `NOT NULL UNIQUE` | - | URL 别名 |
| `description` | `TEXT` | `NULL` | `''` | 分类描述 |
| `sort_order` | `INTEGER` | `NOT NULL` | `0` | 排序权重（升序） |
| `created_at` | `TEXT` | `NOT NULL` | - | 创建时间 |
| `updated_at` | `TEXT` | `NOT NULL` | - | 更新时间 |

#### 3. `tags`（文章标签表）

| 字段名 | 类型 | 约束 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | - | 主键 ID |
| `name` | `TEXT` | `NOT NULL UNIQUE` | - | 标签名称 |
| `slug` | `TEXT` | `NOT NULL UNIQUE` | - | URL 别名 |
| `color` | `TEXT` | `NOT NULL` | `'#409EFF'` | 标签展示颜色（Hex） |
| `created_at` | `TEXT` | `NOT NULL` | - | 创建时间 |

#### 4. `articles`（文章主表）

| 字段名 | 类型 | 约束 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | - | 主键 ID |
| `author_id` | `INTEGER` | `NOT NULL REFERENCES users(id)` | - | 作者 ID |
| `category_id` | `INTEGER` | `NULL REFERENCES categories(id) ON DELETE SET NULL` | `NULL` | 所属分类 ID |
| `title` | `TEXT` | `NOT NULL` | - | 文章标题 |
| `slug` | `TEXT` | `NOT NULL UNIQUE` | - | 文章唯一 URL 别名 |
| `summary` | `TEXT` | `NOT NULL` | `''` | 文章摘要 |
| `content` | `TEXT` | `NOT NULL` | `''` | Markdown 原文内容 |
| `cover_image` | `TEXT` | `NULL` | `NULL` | 封面图 URL |
| `status` | `TEXT` | `NOT NULL` | `'draft'` | 状态：`draft` / `published` / `trashed` |
| `is_pinned` | `INTEGER` | `NOT NULL` | `0` | 是否置顶（0/1） |
| `is_featured` | `INTEGER` | `NOT NULL` | `0` | 是否推荐（0/1） |
| `allow_comment` | `INTEGER` | `NOT NULL` | `1` | 是否允许评论（0/1） |
| `view_count` | `INTEGER` | `NOT NULL` | `0` | 累计阅读量 |
| `published_at` | `TEXT` | `NULL` | `NULL` | 首次发布时间 |
| `deleted_at` | `TEXT` | `NULL` | `NULL` | 软删除（移入回收站）时间 |
| `created_at` | `TEXT` | `NOT NULL` | - | 创建时间 |
| `updated_at` | `TEXT` | `NOT NULL` | - | 最后更新时间 |

#### 5. `article_tags`（文章-标签关联表）

| 字段名 | 类型 | 约束 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `article_id` | `INTEGER` | `NOT NULL REFERENCES articles(id) ON DELETE CASCADE` | - | 文章 ID（联合主键） |
| `tag_id` | `INTEGER` | `NOT NULL REFERENCES tags(id) ON DELETE CASCADE` | - | 标签 ID（联合主键） |

#### 6. `comments`（评论表）

| 字段名 | 类型 | 约束 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | - | 主键 ID |
| `article_id` | `INTEGER` | `NOT NULL REFERENCES articles(id) ON DELETE CASCADE` | - | 关联文章 ID |
| `parent_id` | `INTEGER` | `NULL REFERENCES comments(id) ON DELETE CASCADE` | `NULL` | 父评论 ID（用于嵌套回复） |
| `author_name` | `TEXT` | `NOT NULL` | - | 评论者昵称 |
| `author_email` | `TEXT` | `NOT NULL` | - | 评论者邮箱 |
| `author_url` | `TEXT` | `NULL` | `NULL` | 评论者个人主页 |
| `content` | `TEXT` | `NOT NULL` | - | 评论正文 |
| `ip_address` | `TEXT` | `NULL` | `NULL` | 提交者 IP 地址 |
| `status` | `TEXT` | `NOT NULL` | `'pending'` | 状态：`pending` / `approved` / `rejected` / `spam` |
| `is_admin` | `INTEGER` | `NOT NULL` | `0` | 是否为博主回复（0/1） |
| `created_at` | `TEXT` | `NOT NULL` | - | 评论提交时间 |

#### 7. `media`（媒体资源表）

| 字段名 | 类型 | 约束 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | - | 主键 ID |
| `uploader_id` | `INTEGER` | `NOT NULL REFERENCES users(id)` | - | 上传者 ID |
| `original_name` | `TEXT` | `NOT NULL` | - | 原始文件名 |
| `filename` | `TEXT` | `NOT NULL` | - | 磁盘存储文件名（UUID） |
| `file_path` | `TEXT` | `NOT NULL` | - | 相对存储路径（如 `2026/12/xxx.png`） |
| `url` | `TEXT` | `NOT NULL` | - | 对外访问 URL |
| `mime_type` | `TEXT` | `NOT NULL` | - | MIME 类型（如 `image/png`） |
| `size` | `INTEGER` | `NOT NULL` | - | 文件字节大小 |
| `created_at` | `TEXT` | `NOT NULL` | - | 上传时间 |

#### 8. `site_settings`（站点配置键值对表）

| 字段名 | 类型 | 约束 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `key` | `TEXT` | `PRIMARY KEY` | - | 配置键名（如 `site_title`, `comment_need_audit`） |
| `value` | `TEXT` | `NOT NULL` | `''` | 配置值（支持 JSON 字符串） |
| `description` | `TEXT` | `NULL` | `''` | 配置项说明 |
| `updated_at` | `TEXT` | `NOT NULL` | - | 更新时间 |

### 5.3 SQLite 最佳实践与索引策略

1. **连接初始化 Pragma**：每次建立 SQLite 连接时强制执行：
   ```sql
   PRAGMA foreign_keys = ON;
   PRAGMA journal_mode = WAL;
   PRAGMA synchronous = NORMAL;
   PRAGMA busy_timeout = 5000;
   ```
2. **核心索引规划**：
   - 唯一索引：`users(username)`, `users(email)`, `categories(slug)`, `tags(slug)`, `articles(slug)`。
   - 查询加速索引：
     - `idx_articles_status_created` ON `articles(status, created_at DESC)`
     - `idx_articles_category_status` ON `articles(category_id, status)`
     - `idx_articles_pinned_published` ON `articles(is_pinned DESC, published_at DESC)`
     - `idx_comments_article_status` ON `comments(article_id, status, created_at)`
     - `idx_comments_status` ON `comments(status, created_at DESC)`

---

## 6. RESTful API 接口规范

### 6.1 通信与响应约定

- **基础前缀**：`/api/v1`
- **认证方式**：受保护的 `/api/v1/admin/*` 接口必须在请求头携带 `Authorization: Bearer <access_token>`。
- **统一响应结构**：
  ```json
  {
    "code": 0,
    "message": "success",
    "data": {}
  }
  ```
- **统一分页数据结构**（置于 `data` 内）：
  ```json
  {
    "items": [],
    "total": 42,
    "page": 1,
    "page_size": 10
  }
  ```
- **状态码约定**：
  - `200 OK` / `201 Created`：请求成功（业务 `code: 0`）。
  - `400 Bad Request` / `422 Unprocessable Entity`：参数格式校验失败或业务规则冲突（如 `slug` 重复、分类下仍有文章）。
  - `401 Unauthorized`：未提供 Token、Token 失效或账号密码错误。
  - `403 Forbidden`：权限不足或账号已禁用。
  - `404 Not Found`：目标资源不存在。
  - `429 Too Many Requests`：触发登录或评论提交限流。

### 6.2 后台管理端接口清单（Admin APIs）

| 模块 | 方法 | 路径 | 说明 |
| :--- | :--- | :--- | :--- |
| **认证** | `POST` | `/api/v1/admin/auth/login` | 管理员登录签发 JWT |
| | `GET` | `/api/v1/admin/auth/me` | 获取当前登录管理员信息 |
| | `PUT` | `/api/v1/admin/auth/password` | 修改当前管理员密码 |
| **仪表盘** | `GET` | `/api/v1/admin/dashboard/stats` | 获取核心 KPI、近 7/30 天发文与阅读趋势、待办列表 |
| **文章** | `GET` | `/api/v1/admin/articles` | 分页/搜索/多条件筛选文章列表 |
| | `POST` | `/api/v1/admin/articles` | 创建新文章（草稿或直接发布） |
| | `GET` | `/api/v1/admin/articles/{id}` | 获取文章详情（含标签 ID 列表） |
| | `PUT` | `/api/v1/admin/articles/{id}` | 全量更新文章信息与内容 |
| | `PATCH` | `/api/v1/admin/articles/{id}/status` | 快捷切换文章状态（发布/撤回/软删除/恢复） |
| | `POST` | `/api/v1/admin/articles/batch` | 批量状态操作或批量彻底删除 |
| | `DELETE` | `/api/v1/admin/articles/{id}` | 彻底删除回收站内的文章 |
| **分类** | `GET` | `/api/v1/admin/categories` | 获取全部分类及关联文章计数 |
| | `POST` | `/api/v1/admin/categories` | 新增分类 |
| | `PUT` | `/api/v1/admin/categories/{id}` | 更新分类 |
| | `DELETE` | `/api/v1/admin/categories/{id}` | 删除分类（校验文章归属） |
| **标签** | `GET` | `/api/v1/admin/tags` | 获取全部标签（支持关键词过滤）及文章计数 |
| | `POST` | `/api/v1/admin/tags` | 新增标签 |
| | `PUT` | `/api/v1/admin/tags/{id}` | 更新标签 |
| | `DELETE` | `/api/v1/admin/tags/{id}` | 删除标签 |
| **评论** | `GET` | `/api/v1/admin/comments` | 分页与按状态筛选评论列表 |
| | `PATCH` | `/api/v1/admin/comments/{id}/status` | 单条审核评论（通过/拒绝/垃圾） |
| | `POST` | `/api/v1/admin/comments/batch-status` | 批量审核评论 |
| | `POST` | `/api/v1/admin/comments/{id}/reply` | 博主后台快捷回复评论 |
| | `DELETE` | `/api/v1/admin/comments/{id}` | 删除评论 |
| **媒体** | `GET` | `/api/v1/admin/media` | 分页获取媒体资源列表 |
| | `POST` | `/api/v1/admin/media/upload` | 上传图片（Multipart Form-Data） |
| | `DELETE` | `/api/v1/admin/media/{id}` | 删除媒体记录与物理文件（支持 `?force=true` 强制删除被引用文件） |
| **设置与备份** | `GET` | `/api/v1/admin/settings` | 获取全部系统设置与博主信息 |
| | `PUT` | `/api/v1/admin/settings` | 批量更新系统设置与博主信息 |
| | `GET` | `/api/v1/admin/backup/database` | 下载一致性 SQLite `.db` 快照文件 |
| | `GET` | `/api/v1/admin/backup/markdown` | 导出所有文章 Markdown 打包 `.zip` 文件 |

### 6.3 配套前台公开接口清单（Public APIs）

| 模块 | 方法 | 路径 | 说明 |
| :--- | :--- | :--- | :--- |
| **站点** | `GET` | `/api/v1/public/site-info` | 获取公开站点元数据与博主名片 |
| **文章** | `GET` | `/api/v1/public/articles` | 获取已发布文章分页列表（支持分类/标签/搜索过滤） |
| | `GET` | `/api/v1/public/articles/{slug}` | 按 `slug` 获取已发布文章详情（自增 `view_count`） |
| **分类/标签** | `GET` | `/api/v1/public/categories` | 获取公开分类列表及已发布文章数 |
| | `GET` | `/api/v1/public/tags` | 获取公开标签列表及已发布文章数 |
| **评论** | `GET` | `/api/v1/public/articles/{slug}/comments` | 获取某篇文章已通过审核的评论树 |
| | `POST` | `/api/v1/public/articles/{slug}/comments` | 访客提交新评论（受限流与 `allow_comment` 控制） |

---

## 7. 非功能性需求（Non-Functional Requirements）

### 7.1 性能要求

- **接口响应时间**：常规列表与详情查询接口在单机常规配置下 `P95 < 200ms`；仪表盘聚合接口 `P95 < 500ms`。
- **前端加载性能**：生产构建启用路由懒加载（`defineAsyncComponent` / 动态 `import`）与 Gzip/Brotli 压缩，首屏可交互时间（FCP）`< 1.5s`。
- **数据库并发**：开启 SQLite WAL 模式并设置 `busy_timeout = 5000`，确保并发读取与后台写操作不触发 `database is locked` 异常。

### 7.2 安全性要求

- **密码与令牌安全**：管理员密码使用 `bcrypt` 哈希存储；JWT 签名密钥（`JWT_SECRET_KEY`）必须通过环境变量注入，禁止硬编码在代码仓库中。
- **XSS 与注入防护**：全部数据库操作使用 SQLAlchemy 参数化查询杜绝 SQL 注入；Markdown 渲染与评论输出启用 XSS 净化（如 `DOMPurify` 或后端白名单过滤）。
- **文件上传安全**：严格限制扩展名与实际文件 Magic Bytes，强制随机 UUID 重命名，上传目录禁止脚本解析执行。
- **跨域与限流**：生产环境严格配置 `CORS_ORIGINS` 白名单；登录接口与公开评论提交接口启用速率限制。

### 7.3 可用性与交互体验

- **响应式适配**：管理后台重点优化 PC 桌面端（`>= 1280px`）与平板端（`>= 768px`），侧边栏支持折叠。
- **防误操作**：涉及彻底删除文章、删除分类、删除媒体、重置设置等高危操作必须弹出二次确认框。
- **明确反馈**：所有表单校验失败需定位到具体字段并给出中文错误说明；异步请求需展示 Loading 态防止重复提交。

### 7.4 可维护性与部署

- **接口文档**：依托 FastAPI 原生能力在开发环境暴露 `/docs`（Swagger UI）与 `/redoc`，生产环境支持通过环境变量一键关闭。
- **日志与配置**：通过 `.env` 管理运行环境、数据库路径、上传上限、JWT 过期时间；后端输出结构化访问与错误日志。
- **部署与容灾**：提供 `Dockerfile` / `docker-compose.yml`（或 `systemd` + `Nginx` 配置），将 `data/` 与 `uploads/` 挂载为持久化卷，建议宿主定期执行 SQLite `.backup` 异地备份。

---

## 8. 开发里程碑与分期规划（Roadmap）

| 阶段 | 里程碑名称 | 核心交付内容 | 预期目标 |
| :--- | :--- | :--- | :--- |
| **Phase 1** | **核心骨架与 MVP** | 1. 前后端工程初始化、SQLite + Alembic 建表<br>2. 管理员 JWT 登录与鉴权守卫<br>3. 分类/标签 CRUD<br>4. 文章 CRUD 与 `md-editor-v3` 写作发布 | 博主可登录后台完成写文章、分类打标并发布上线 |
| **Phase 2** | **互动、媒体与运营闭环** | 1. 媒体资源上传与媒体库画廊（含编辑器粘贴上传）<br>2. 评论审核、博主回复与删除<br>3. 仪表盘 KPI 与 ECharts 趋势图表<br>4. 配套公开只读 API 联调 | 完成博客内容运营、互动管理与数据洞察闭环 |
| **Phase 3** | **系统设置、备份与部署** | 1. 站点基础配置与博主名片设置<br>2. 一键下载 SQLite 快照与 Markdown Zip 导出<br>3. 回收站批量操作、安全加固、Docker 容器化部署与验收测试 | 系统达到生产可用状态，支持一键部署与容灾备份 |

---

## 9. 风险与应对措施

| 风险项 | 潜在影响 | 应对措施 |
| :--- | :--- | :--- |
| **SQLite 写入锁竞争** | 高并发写评论或同时写文章时可能出现写锁等待超时 | 启用 `WAL` 模式 + `busy_timeout=5000`；文章阅读量 `view_count` 后续可引入内存缓冲批量落库 |
| **单机磁盘数据丢失** | 服务器故障导致 `blog.db` 与 `uploads/` 图片永久丢失 | 后台内置一键备份下载功能；运维层配置定时脚本将快照同步至对象存储或网盘 |
| **Markdown 与评论 XSS 攻击** | 访客提交恶意脚本或在文章中引入不安全 HTML 导致后台 Cookie/Token 泄露 | JWT 鉴权头走 `Authorization` Header（不依赖自动携带的 Cookie 防 CSRF）；前端渲染严格执行标签白名单过滤 |
