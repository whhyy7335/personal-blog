from fastapi import APIRouter, BackgroundTasks, Depends, Header, Query, Request
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.v1.admin.articles import _serialize_article
from app.api.v1.admin.settings import load_settings_dict, save_blogger_status
from app.core.config import settings
from app.core.deps import get_db
from app.core.exceptions import AppError
from app.core.response import ok, paginate
from app.core.security import comment_rate_limiter, utc_now_iso
from app.models.article import Article, ArticleTag
from app.models.comment import Comment
from app.models.taxonomy import Category, Tag
from app.schemas.comment import PublicCommentCreate
from app.schemas.setting import BloggerStatus
from app.services.git_deploy import sync_and_schedule_deploy

router = APIRouter(tags=["Public Blog"])


@router.get("/site-info")
def get_public_site_info(db: Session = Depends(get_db)):
    """Get public site metadata and blogger profile."""
    return ok(load_settings_dict(db))


@router.get("/status")
def get_public_status(db: Session = Depends(get_db)):
    """Get live blogger presence status (Sleepy style)."""
    return ok(load_settings_dict(db)["blogger_status"])


@router.post("/status/report")
def report_public_status(
    payload: BloggerStatus,
    background_tasks: BackgroundTasks,
    x_status_key: str = Header(default=""),
    db: Session = Depends(get_db),
):
    """Webhook endpoint for external devices/shortcuts to report blogger presence."""
    if not settings.STATUS_WEBHOOK_KEY or x_status_key != settings.STATUS_WEBHOOK_KEY:
        raise AppError(403, "状态上报密钥未配置或校验失败")
    saved = save_blogger_status(db, payload)
    sync_and_schedule_deploy(
        db,
        background_tasks,
        f"上报此刻状态：{saved.get('label') or saved.get('state')}",
    )
    return ok(saved, message="状态上报成功")


@router.get("/articles")
def list_public_articles(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
    category_slug: str | None = Query(default=None),
    tag_slug: str | None = Query(default=None),
    keyword: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    """List published articles for blog visitors."""
    stmt = (
        select(Article)
        .options(selectinload(Article.category), selectinload(Article.tags))
        .where(Article.status == "published")
    )
    count_stmt = select(func.count(Article.id)).where(Article.status == "published")

    if category_slug:
        cat = db.scalar(select(Category).where(Category.slug == category_slug))
        if not cat:
            return paginate([], 0, page, page_size)
        stmt = stmt.where(Article.category_id == cat.id)
        count_stmt = count_stmt.where(Article.category_id == cat.id)

    if tag_slug:
        tag = db.scalar(select(Tag).where(Tag.slug == tag_slug))
        if not tag:
            return paginate([], 0, page, page_size)
        subq = select(ArticleTag.article_id).where(ArticleTag.tag_id == tag.id)
        stmt = stmt.where(Article.id.in_(subq))
        count_stmt = count_stmt.where(Article.id.in_(subq))

    if keyword and keyword.strip():
        kw = f"%{keyword.strip()}%"
        cond = or_(Article.title.ilike(kw), Article.summary.ilike(kw))
        stmt = stmt.where(cond)
        count_stmt = count_stmt.where(cond)

    stmt = (
        stmt.order_by(Article.is_pinned.desc(), Article.published_at.desc(), Article.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )

    total = db.scalar(count_stmt) or 0
    articles = db.scalars(stmt).all()
    article_ids = [a.id for a in articles]
    approved_counts: dict[int, int] = {}
    if article_ids:
        rows = db.execute(
            select(Comment.article_id, func.count(Comment.id))
            .where(Comment.article_id.in_(article_ids), Comment.status == "approved")
            .group_by(Comment.article_id)
        ).all()
        approved_counts = {aid: cnt for aid, cnt in rows}

    items = [_serialize_article(a, approved_counts.get(a.id, 0), include_content=False) for a in articles]
    return paginate(items, total, page, page_size)


@router.get("/articles/{slug}")
def get_public_article(slug: str, db: Session = Depends(get_db)):
    """Get a published article by slug and increment view_count."""
    article = db.scalar(
        select(Article)
        .options(selectinload(Article.category), selectinload(Article.tags))
        .where(Article.slug == slug, Article.status == "published")
    )
    if not article:
        raise AppError(404, "文章不存在或尚未发布")

    article.view_count += 1
    db.commit()
    db.refresh(article)
    approved_count = (
        db.scalar(
            select(func.count(Comment.id)).where(
                Comment.article_id == article.id, Comment.status == "approved"
            )
        )
        or 0
    )
    return ok(_serialize_article(article, approved_count, include_content=True))


@router.get("/categories")
def list_public_categories(db: Session = Depends(get_db)):
    """List categories with published article counts."""
    categories = db.scalars(select(Category).order_by(Category.sort_order.asc(), Category.id.asc())).all()
    rows = db.execute(
        select(Article.category_id, func.count(Article.id))
        .where(Article.category_id.is_not(None), Article.status == "published")
        .group_by(Article.category_id)
    ).all()
    counts = {cid: cnt for cid, cnt in rows if cid is not None}
    return ok(
        [
            {
                "id": c.id,
                "name": c.name,
                "slug": c.slug,
                "description": c.description,
                "article_count": counts.get(c.id, 0),
            }
            for c in categories
        ]
    )


@router.get("/tags")
def list_public_tags(db: Session = Depends(get_db)):
    """List tags with published article counts."""
    tags = db.scalars(select(Tag).order_by(Tag.id.desc())).all()
    rows = db.execute(
        select(ArticleTag.tag_id, func.count(ArticleTag.article_id))
        .join(Article, Article.id == ArticleTag.article_id)
        .where(Article.status == "published")
        .group_by(ArticleTag.tag_id)
    ).all()
    counts = {tid: cnt for tid, cnt in rows}
    return ok(
        [
            {
                "id": t.id,
                "name": t.name,
                "slug": t.slug,
                "color": t.color,
                "article_count": counts.get(t.id, 0),
            }
            for t in tags
        ]
    )


@router.get("/articles/{slug}/comments")
def list_article_comments(slug: str, db: Session = Depends(get_db)):
    """Return nested tree of approved comments for a published article."""
    article = db.scalar(select(Article).where(Article.slug == slug, Article.status == "published"))
    if not article:
        raise AppError(404, "文章不存在或尚未发布")

    rows = db.scalars(
        select(Comment)
        .where(Comment.article_id == article.id, Comment.status == "approved")
        .order_by(Comment.created_at.asc(), Comment.id.asc())
    ).all()

    nodes: dict[int, dict] = {}
    roots: list[dict] = []
    for c in rows:
        nodes[c.id] = {
            "id": c.id,
            "parent_id": c.parent_id,
            "author_name": c.author_name,
            "author_url": c.author_url,
            "content": c.content,
            "is_admin": bool(c.is_admin),
            "created_at": c.created_at,
            "replies": [],
        }

    for node in nodes.values():
        pid = node["parent_id"]
        if pid and pid in nodes:
            nodes[pid]["replies"].append(node)
        else:
            roots.append(node)

    return ok(roots)


@router.post("/articles/{slug}/comments", status_code=201)
def create_public_comment(
    slug: str,
    payload: PublicCommentCreate,
    request: Request,
    db: Session = Depends(get_db),
):
    """Visitor submits a new comment subject to settings and IP rate limits."""
    site_cfg = load_settings_dict(db)
    if not site_cfg["comment_enabled"]:
        raise AppError(403, "全站评论功能已关闭")

    article = db.scalar(select(Article).where(Article.slug == slug, Article.status == "published"))
    if not article:
        raise AppError(404, "文章不存在或尚未发布")
    if article.allow_comment != 1:
        raise AppError(403, "该文章已关闭评论")

    client_ip = request.client.host if request.client else "unknown"
    retry_after = comment_rate_limiter.check_and_consume(f"comment:{client_ip}")
    if retry_after > 0:
        raise AppError(429, f"评论提交过于频繁，请 {retry_after} 秒后再试")

    if payload.parent_id is not None:
        parent = db.get(Comment, payload.parent_id)
        if not parent or parent.article_id != article.id or parent.status != "approved":
            raise AppError(422, "回复的目标评论不存在")

    status = "pending" if site_cfg["comment_need_audit"] else "approved"
    comment = Comment(
        article_id=article.id,
        parent_id=payload.parent_id,
        author_name=payload.author_name,
        author_email=payload.author_email,
        author_url=payload.author_url,
        content=payload.content,
        ip_address=client_ip,
        status=status,
        is_admin=0,
        created_at=utc_now_iso(),
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)

    msg = "评论提交成功，审核通过后将展示" if status == "pending" else "评论发表成功"
    return ok({"id": comment.id, "status": comment.status}, message=msg)
