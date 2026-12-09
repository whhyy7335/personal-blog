from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.core.deps import get_current_admin, get_db
from app.core.response import ok
from app.models.article import Article
from app.models.comment import Comment
from app.models.taxonomy import Category, Tag
from app.models.user import User

router = APIRouter(prefix="/dashboard", tags=["Admin Dashboard"])


def _parse_utc_to_local_date(iso_str: str | None, tz: ZoneInfo) -> str | None:
    if not iso_str:
        return None
    try:
        dt = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(tz).strftime("%Y-%m-%d")
    except ValueError:
        return None


@router.get("/stats")
def get_dashboard_stats(
    days: int = Query(default=7, ge=7, le=30),
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Aggregate KPI cards, 7/30 day trends, pending comments, and recent drafts."""
    # Normalize days to 7 or 30
    window_days = 30 if days > 7 else 7

    published_count = db.scalar(select(func.count(Article.id)).where(Article.status == "published")) or 0
    draft_count = db.scalar(select(func.count(Article.id)).where(Article.status == "draft")) or 0
    category_count = db.scalar(select(func.count(Category.id))) or 0
    tag_count = db.scalar(select(func.count(Tag.id))) or 0
    pending_comment_count = db.scalar(select(func.count(Comment.id)).where(Comment.status == "pending")) or 0
    total_views = db.scalar(select(func.coalesce(func.sum(Article.view_count), 0)).where(Article.status != "trashed")) or 0

    try:
        tz = ZoneInfo(settings.TIMEZONE)
    except Exception:
        tz = timezone.utc

    today_local = datetime.now(tz).date()
    date_keys = [(today_local - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(window_days - 1, -1, -1)]
    publish_map = {d: 0 for d in date_keys}
    view_map = {d: 0 for d in date_keys}

    articles_for_trend = db.scalars(select(Article).where(Article.status != "trashed")).all()
    for art in articles_for_trend:
        pub_date = _parse_utc_to_local_date(art.published_at, tz)
        if pub_date and pub_date in publish_map:
            publish_map[pub_date] += 1
        upd_date = _parse_utc_to_local_date(art.published_at or art.created_at, tz)
        if upd_date and upd_date in view_map:
            view_map[upd_date] += art.view_count

    pending_comments = db.scalars(
        select(Comment)
        .options(selectinload(Comment.article))
        .where(Comment.status == "pending")
        .order_by(Comment.created_at.desc(), Comment.id.desc())
        .limit(5)
    ).all()

    recent_drafts = db.scalars(
        select(Article)
        .where(Article.status == "draft")
        .order_by(Article.updated_at.desc(), Article.id.desc())
        .limit(5)
    ).all()

    return ok(
        {
            "kpi": {
                "published_count": published_count,
                "draft_count": draft_count,
                "category_count": category_count,
                "tag_count": tag_count,
                "pending_comment_count": pending_comment_count,
                "total_views": total_views,
            },
            "trends": {
                "dates": date_keys,
                "publish_counts": [publish_map[d] for d in date_keys],
                "view_counts": [view_map[d] for d in date_keys],
            },
            "pending_comments": [
                {
                    "id": c.id,
                    "author_name": c.author_name,
                    "content": c.content,
                    "article_id": c.article_id,
                    "article_title": c.article.title if c.article else "",
                    "created_at": c.created_at,
                }
                for c in pending_comments
            ],
            "recent_drafts": [
                {
                    "id": a.id,
                    "title": a.title,
                    "updated_at": a.updated_at,
                }
                for a in recent_drafts
            ],
        }
    )
