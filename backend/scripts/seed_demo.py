import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from sqlalchemy import func, select

from app.db.session import SessionLocal
from app.models import Article, Category, Comment, SiteSetting, Tag, User
from scripts.init_db import init_database


def _iso_days_ago(days: int) -> str:
    dt = datetime.now(timezone.utc) - timedelta(days=days)
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def seed_demo() -> None:
    """Idempotently populate demo categories, tags, articles, and comments if articles table is empty."""
    init_database()
    db = SessionLocal()
    try:
        existing_count = db.scalar(select(func.count(Article.id))) or 0
        if existing_count > 0:
            print(f"Skipping demo seed: database already has {existing_count} article(s).")
            return

        admin = db.scalar(select(User).where(User.role == "admin").limit(1))
        if not admin:
            raise RuntimeError("No admin user found; run init_db.py first.")

        now = _iso_days_ago(0)

        def get_or_create_cat(name: str, slug: str, desc: str, sort_order: int) -> Category:
            cat = db.scalar(select(Category).where(Category.slug == slug))
            if cat:
                return cat
            cat = Category(
                name=name,
                slug=slug,
                description=desc,
                sort_order=sort_order,
                created_at=now,
                updated_at=now,
            )
            db.add(cat)
            db.flush()
            return cat

        def get_or_create_tag(name: str, slug: str, color: str) -> Tag:
            tag = db.scalar(select(Tag).where(Tag.slug == slug))
            if tag:
                return tag
            tag = Tag(name=name, slug=slug, color=color, created_at=now)
            db.add(tag)
            db.flush()
            return tag

        cat_tech = get_or_create_cat("技术手账", "tech-notes", "前端、后端与工程实践记录", 1)
        cat_life = get_or_create_cat("生活随笔", "daily-life", "时间切片、灵感碎片与日常思考", 2)

        tag_vue = get_or_create_tag("Vue 3", "vue3", "#42b883")
        tag_fastapi = get_or_create_tag("FastAPI", "fastapi", "#009688")
        tag_daily = get_or_create_tag("日常", "daily", "#f59e0b")

        a1 = Article(
            author_id=admin.id,
            category_id=cat_tech.id,
            title="你好，世界：把博客做成一间会呼吸的数字客厅",
            slug="hello-living-digital-room",
            summary="用 Vue 3、FastAPI 与 SQLite 搭一个跟随真实时间日升月落、也能看见博主此刻在做什么的轻量个人博客。",
            content="""## 为什么重新做这样一个博客？

大部分博客要么像冷冰冰的文档站，要么堆满复杂的插件。我希望这里更像一间**有真实时间流动的数字客厅**：

- **随时间变化的天空**：清晨 6 点日出、正午晴空、18 点黄昏，夜幕降临后自动切入深空护眼暗色；也可以打开右上角的**时间机器**，手动拖动 0–24h 看看光影流转。
- **此刻正在做什么**：首页的实时状态卡片会记录我现在是在写代码、听歌，还是已经休息。
- **把想法写成手账**：用 Markdown 记录下技术踩坑和生活里的微小片段。

## 后端轻量架构速览

数据库采用单文件 SQLite，配合连接级 WAL 与外键约束，兼顾零配置部署与并发稳健性：

```python
def apply_sqlite_pragmas(dbapi_connection, _record) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys = ON;")
    cursor.execute("PRAGMA journal_mode = WAL;")
    cursor.execute("PRAGMA busy_timeout = 5000;")
    cursor.close()
```

### 接下来想写什么

1. 前端昼夜渐变与时间机器交互的细节打磨
2. 用 FastAPI + SQLite Online Backup API 做零停机备份
3. 一些读完的书与深夜散步记事

欢迎在下方留一封短笺，告诉我你到访时这里的天空是什么颜色。
""",
            status="published",
            cover_image="/art/cover-journal.jpg",
            is_pinned=1,
            is_featured=1,
            allow_comment=1,
            view_count=42,
            published_at=_iso_days_ago(2),
            created_at=_iso_days_ago(2),
            updated_at=_iso_days_ago(1),
            tags=[tag_vue, tag_fastapi],
        )

        a2 = Article(
            author_id=admin.id,
            category_id=cat_tech.id,
            title="SQLite WAL 模式与 Windows 下的路径踩坑手记",
            slug="sqlite-wal-windows-notes",
            summary="记录在本项目中使用 SQLAlchemy 2.0 搭配 SQLite WAL 模式，以及处理本地图片上传路径时的几个实用细节。",
            content="""## 1. 为什么必须使用 Online Backup API

开启 `WAL` 模式后，最新的写入会先落在 `.db-wal` 文件里，如果直接拷贝 `.db` 文件，快照很可能丢失刚写入的数据。通过 Python 标准库 `sqlite3.Connection.backup()` 可以在线生成一致性快照。

## 2. Windows 路径与 URL 分隔符

在 Windows 上，`pathlib.Path` 拼接相对路径默认会使用反斜杠 `\\`，如果直接存进数据库作为图片 URL，浏览器访问就会出问题。统一调用 `.as_posix()` 是最稳妥的做法：

```python
rel_posix = (sub_dir / stored_name).as_posix()
url = f"/uploads/{rel_posix}"
```

## 3. 小结

把这些小坑记下来，下次搭新项目就能直接复用，少走弯路。
""",
            status="published",
            is_pinned=0,
            is_featured=1,
            allow_comment=1,
            view_count=18,
            published_at=_iso_days_ago(5),
            created_at=_iso_days_ago(5),
            updated_at=_iso_days_ago(5),
            tags=[tag_fastapi],
        )

        a3 = Article(
            author_id=admin.id,
            category_id=cat_life.id,
            title="十二月晴天，适合把桌面理干净",
            slug="december-sunny-desk",
            summary="把电脑里的杂乱文件夹整理了一遍，顺手把博客的夜间配色微调成了更柔和的深灰蓝。",
            content="""## 整理带来一点松弛感

上午趁着阳光不错，把桌上缠在一起的数据线理顺了，也把很久没看的书签清掉大半。

写代码和整理房间其实很像：把命名对齐、把边界画清，很多烦躁就会自己消散。

> 保持轻盈，继续出发。
""",
            status="published",
            is_pinned=0,
            is_featured=0,
            allow_comment=1,
            view_count=11,
            published_at=_iso_days_ago(9),
            created_at=_iso_days_ago(9),
            updated_at=_iso_days_ago(9),
            tags=[tag_daily],
        )

        db.add_all([a1, a2, a3])
        db.flush()

        c1 = Comment(
            article_id=a1.id,
            parent_id=None,
            author_name="路过的旅人",
            author_email="traveler@example.com",
            author_url="",
            content="右上角的时间机器好好玩！拖到傍晚的霞光色太舒服了。",
            ip_address="127.0.0.1",
            status="approved",
            is_admin=0,
            created_at=_iso_days_ago(1),
        )
        db.add(c1)
        db.flush()

        c2 = Comment(
            article_id=a1.id,
            parent_id=c1.id,
            author_name=admin.nickname or "博主",
            author_email=admin.email,
            author_url="",
            content="谢谢喜欢！白天和夜晚还会自动切换成更护眼的阅读配色。",
            ip_address="admin",
            status="approved",
            is_admin=1,
            created_at=now,
        )
        db.add(c2)

        # Ensure default blogger_status exists
        if not db.get(SiteSetting, "blogger_status"):
            db.add(
                SiteSetting(
                    key="blogger_status",
                    value=json.dumps(
                        {
                            "state": "coding",
                            "label": "正在写代码",
                            "app_name": "VS Code",
                            "note": "今天也在认真记录生活与技术。",
                            "updated_at": now,
                        },
                        ensure_ascii=False,
                    ),
                    description="博主实时状态",
                    updated_at=now,
                )
            )

        db.commit()
        print("Seeded 3 demo articles, 2 categories, 3 tags, and 2 sample comments.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_demo()
