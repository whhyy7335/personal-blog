import json
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password, utc_now_iso
from app.db.base import Base
from app.db.session import SessionLocal, engine
import app.models  # noqa: F401
from app.models import Category, SiteSetting, User


DEFAULT_SITE_SETTINGS: dict[str, tuple[str, str]] = {
    "site_title": ("我的个人博客", "站点主标题"),
    "site_subtitle": ("记录技术思考与生活点滴", "站点副标题"),
    "site_description": ("基于 Vue 3、FastAPI 与 SQLite 构建的轻量级个人博客", "站点 SEO 描述"),
    "site_logo": ("", "站点 Logo URL"),
    "site_favicon": ("", "站点 Favicon URL"),
    "footer_copyright": ("© 2026 Personal Blog. All rights reserved.", "页脚版权文案"),
    "icp_number": ("", "ICP 备案号"),
    "blogger_nickname": ("博主", "博主公开昵称"),
    "blogger_avatar": ("", "博主头像 URL"),
    "blogger_bio": ("热爱技术、记录成长的独立开发者。", "博主个人简介"),
    "social_links": (
        json.dumps(
            {
                "github": "https://github.com/whhyy7335",
                "twitter": "https://x.com/whhyy709",
                "reddit": "https://www.reddit.com/user/Novel_Review2687/",
                "email": "",
                "website": "",
            },
            ensure_ascii=False,
        ),
        "社交链接 JSON",
    ),
    "comment_enabled": ("true", "全站是否开启评论"),
    "comment_need_audit": ("true", "评论是否先审后发"),
    "posts_per_page": ("10", "前台每页文章展示数量"),
}


def init_database(db: Session | None = None) -> None:
    """Idempotently seed default admin, protected category, and site settings."""
    Base.metadata.create_all(bind=engine)
    own_session = db is None
    session = db or SessionLocal()
    try:
        # 1. Seed admin user if users table is empty
        existing_admin = session.scalar(select(User).limit(1))
        if not existing_admin:
            now = utc_now_iso()
            admin = User(
                username=settings.DEFAULT_ADMIN_USERNAME,
                email=settings.DEFAULT_ADMIN_EMAIL,
                password_hash=hash_password(settings.DEFAULT_ADMIN_PASSWORD),
                nickname=settings.DEFAULT_ADMIN_NICKNAME,
                role="admin",
                is_active=1,
                created_at=now,
                updated_at=now,
            )
            session.add(admin)

        # 2. Seed protected default category 'uncategorized'
        default_cat = session.scalar(select(Category).where(Category.slug == "uncategorized"))
        if not default_cat:
            now = utc_now_iso()
            session.add(
                Category(
                    name="未分类",
                    slug="uncategorized",
                    description="系统默认分类，不可删除",
                    sort_order=999,
                    created_at=now,
                    updated_at=now,
                )
            )

        # 3. Seed default site settings
        now = utc_now_iso()
        for key, (val, desc) in DEFAULT_SITE_SETTINGS.items():
            if not session.get(SiteSetting, key):
                session.add(
                    SiteSetting(
                        key=key,
                        value=val,
                        description=desc,
                        updated_at=now,
                    )
                )

        session.commit()
    finally:
        if own_session:
            session.close()


if __name__ == "__main__":
    init_database()
    print(
        f"Database initialized successfully at {settings.resolved_database_url}. "
        f"Default admin: {settings.DEFAULT_ADMIN_USERNAME} / {settings.DEFAULT_ADMIN_PASSWORD} (please change after login)"
    )
