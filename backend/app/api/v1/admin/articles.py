import re
from fastapi import APIRouter, BackgroundTasks, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.deps import get_current_admin, get_db
from app.core.exceptions import AppError
from app.core.response import ok, paginate
from app.core.security import utc_now_iso
from app.models.article import Article, ArticleTag
from app.models.comment import Comment
from app.models.taxonomy import Category, Tag
from app.models.user import User
from app.schemas.article import (
    ArticleBatchRequest,
    ArticleCategoryBrief,
    ArticleCreate,
    ArticleDetailOut,
    ArticleListItem,
    ArticleStatusPatch,
    ArticleTagBrief,
    ArticleUpdate,
)
from app.services.git_deploy import sync_and_schedule_deploy

router = APIRouter(prefix="/articles", tags=["Admin Articles"])

VALID_TRANSITIONS: dict[str, set[str]] = {
    "draft": {"published", "trashed"},
    "published": {"draft", "trashed"},
    "trashed": {"draft"},
}


def _strip_markdown(md_text: str) -> str:
    """Extract readable plain text snippet from Markdown content."""
    text = re.sub(r"```[\s\S]*?```", " ", md_text)
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"[#>*_`~\-]+", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:150]


def _comment_counts(db: Session, article_ids: list[int]) -> dict[int, int]:
    if not article_ids:
        return {}
    rows = db.execute(
        select(Comment.article_id, func.count(Comment.id))
        .where(Comment.article_id.in_(article_ids))
        .group_by(Comment.article_id)
    ).all()
    return {aid: cnt for aid, cnt in rows}


def _serialize_article(article: Article, comment_count: int = 0, include_content: bool = False) -> dict:
    category = (
        ArticleCategoryBrief.model_validate(article.category).model_dump()
        if article.category
        else None
    )
    tags = [ArticleTagBrief.model_validate(t).model_dump() for t in article.tags]
    base = ArticleListItem(
        id=article.id,
        title=article.title,
        slug=article.slug,
        summary=article.summary,
        cover_image=article.cover_image,
        status=article.status,
        is_pinned=bool(article.is_pinned),
        is_featured=bool(article.is_featured),
        allow_comment=bool(article.allow_comment),
        view_count=article.view_count,
        comment_count=comment_count,
        category=category,
        tags=tags,
        published_at=article.published_at,
        deleted_at=article.deleted_at,
        created_at=article.created_at,
        updated_at=article.updated_at,
    ).model_dump()
    if include_content:
        return ArticleDetailOut(
            **base,
            content=article.content,
            author_id=article.author_id,
            category_id=article.category_id,
            tag_ids=[t.id for t in article.tags],
        ).model_dump()
    return base


def _validate_category_and_tags(db: Session, category_id: int | None, tag_ids: list[int]) -> list[Tag]:
    if category_id is not None and not db.get(Category, category_id):
        raise AppError(422, "所选分类不存在")
    if not tag_ids:
        return []
    unique_ids = list(dict.fromkeys(tag_ids))
    tags = db.scalars(select(Tag).where(Tag.id.in_(unique_ids))).all()
    if len(tags) != len(unique_ids):
        raise AppError(422, "包含不存在的标签 ID")
    return list(tags)


@router.get("")
def list_articles(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    keyword: str | None = Query(default=None),
    status: str | None = Query(default=None),
    category_id: int | None = Query(default=None),
    tag_id: int | None = Query(default=None),
    sort_by: str = Query(default="created_at", pattern="^(created_at|published_at|view_count|updated_at)$"),
    sort_order: str = Query(default="desc", pattern="^(asc|desc)$"),
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """List articles with pagination, search, filters, and sorting."""
    stmt = select(Article).options(selectinload(Article.category), selectinload(Article.tags))
    count_stmt = select(func.count(Article.id))

    filters = []
    if status:
        filters.append(Article.status == status)
    else:
        filters.append(Article.status != "trashed")

    if keyword and keyword.strip():
        kw = f"%{keyword.strip()}%"
        filters.append(or_(Article.title.ilike(kw), Article.summary.ilike(kw)))

    if category_id is not None:
        filters.append(Article.category_id == category_id)

    if tag_id is not None:
        tag_subq = select(ArticleTag.article_id).where(ArticleTag.tag_id == tag_id)
        filters.append(Article.id.in_(tag_subq))

    for f in filters:
        stmt = stmt.where(f)
        count_stmt = count_stmt.where(f)

    sort_col = getattr(Article, sort_by)
    order_expr = sort_col.desc() if sort_order == "desc" else sort_col.asc()
    stmt = stmt.order_by(Article.is_pinned.desc(), order_expr, Article.id.desc())
    stmt = stmt.offset((page - 1) * page_size).limit(page_size)

    total = db.scalar(count_stmt) or 0
    articles = db.scalars(stmt).all()
    counts = _comment_counts(db, [a.id for a in articles])
    items = [_serialize_article(a, counts.get(a.id, 0), include_content=False) for a in articles]
    return paginate(items, total, page, page_size)


@router.post("", status_code=201)
def create_article(
    payload: ArticleCreate,
    background_tasks: BackgroundTasks,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Create a new article (draft or published)."""
    if db.scalar(select(Article).where(Article.slug == payload.slug)):
        raise AppError(422, f"文章 Slug「{payload.slug}」已被占用")

    tags = _validate_category_and_tags(db, payload.category_id, payload.tag_ids)
    now = utc_now_iso()
    summary = payload.summary.strip() or _strip_markdown(payload.content)
    published_at = payload.published_at
    if payload.status == "published" and not published_at:
        published_at = now

    article = Article(
        author_id=current_admin.id,
        category_id=payload.category_id,
        title=payload.title,
        slug=payload.slug,
        summary=summary,
        content=payload.content,
        cover_image=payload.cover_image,
        status=payload.status,
        is_pinned=1 if payload.is_pinned else 0,
        is_featured=1 if payload.is_featured else 0,
        allow_comment=1 if payload.allow_comment else 0,
        published_at=published_at,
        created_at=now,
        updated_at=now,
        tags=tags,
    )
    db.add(article)
    db.commit()

    created = db.scalar(
        select(Article)
        .options(selectinload(Article.category), selectinload(Article.tags))
        .where(Article.id == article.id)
    )
    if payload.status == "published":
        sync_and_schedule_deploy(db, background_tasks, f"发布文章《{article.title}》")
    return ok(_serialize_article(created, 0, include_content=True), message="文章创建成功")


@router.get("/{article_id}")
def get_article(
    article_id: int,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Get full article detail for editing."""
    article = db.scalar(
        select(Article)
        .options(selectinload(Article.category), selectinload(Article.tags))
        .where(Article.id == article_id)
    )
    if not article:
        raise AppError(404, "文章不存在")
    counts = _comment_counts(db, [article.id])
    return ok(_serialize_article(article, counts.get(article.id, 0), include_content=True))


@router.put("/{article_id}")
def update_article(
    article_id: int,
    payload: ArticleUpdate,
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Update article metadata, content, and tag associations."""
    article = db.scalar(
        select(Article)
        .options(selectinload(Article.category), selectinload(Article.tags))
        .where(Article.id == article_id)
    )
    if not article:
        raise AppError(404, "文章不存在")
    if article.status == "trashed":
        raise AppError(422, "回收站中的文章不可直接编辑，请先恢复为草稿")

    if db.scalar(select(Article).where(Article.slug == payload.slug, Article.id != article_id)):
        raise AppError(422, f"文章 Slug「{payload.slug}」已被占用")

    tags = _validate_category_and_tags(db, payload.category_id, payload.tag_ids)
    now = utc_now_iso()
    was_published = article.status == "published"

    article.category_id = payload.category_id
    article.title = payload.title
    article.slug = payload.slug
    article.summary = payload.summary.strip() or _strip_markdown(payload.content)
    article.content = payload.content
    article.cover_image = payload.cover_image
    article.status = payload.status
    article.is_pinned = 1 if payload.is_pinned else 0
    article.is_featured = 1 if payload.is_featured else 0
    article.allow_comment = 1 if payload.allow_comment else 0
    if payload.published_at is not None:
        article.published_at = payload.published_at
    elif payload.status == "published" and not article.published_at:
        article.published_at = now
    article.updated_at = now
    article.tags = tags

    db.commit()
    db.refresh(article)
    updated = db.scalar(
        select(Article)
        .options(selectinload(Article.category), selectinload(Article.tags))
        .where(Article.id == article_id)
    )
    counts = _comment_counts(db, [article_id])
    if was_published or payload.status == "published":
        sync_and_schedule_deploy(db, background_tasks, f"更新文章《{article.title}》")
    return ok(_serialize_article(updated, counts.get(article_id, 0), include_content=True), message="文章保存成功")


def _apply_status_transition(article: Article, target_status: str, now: str) -> None:
    if article.status == target_status:
        return
    allowed = VALID_TRANSITIONS.get(article.status, set())
    if target_status not in allowed:
        raise AppError(422, f"不允许从状态「{article.status}」流转到「{target_status}」")

    if target_status == "published" and not article.published_at:
        article.published_at = now
    if target_status == "trashed":
        article.deleted_at = now
    elif article.status == "trashed" and target_status == "draft":
        article.deleted_at = None

    article.status = target_status
    article.updated_at = now


@router.patch("/{article_id}/status")
def patch_article_status(
    article_id: int,
    payload: ArticleStatusPatch,
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Transition article status (publish, unpublish to draft, soft delete, restore)."""
    article = db.get(Article, article_id)
    if not article:
        raise AppError(404, "文章不存在")

    prev_status = article.status
    _apply_status_transition(article, payload.status, utc_now_iso())
    db.commit()
    if prev_status == "published" or article.status == "published":
        sync_and_schedule_deploy(
            db,
            background_tasks,
            f"变更文章《{article.title}》状态为 {article.status}",
        )
    return ok({"id": article.id, "status": article.status}, message="文章状态更新成功")


@router.post("/batch")
def batch_articles(
    payload: ArticleBatchRequest,
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Batch publish, draft, trash, restore, or permanently delete articles."""
    articles = db.scalars(select(Article).where(Article.id.in_(payload.ids))).all()
    if not articles:
        raise AppError(404, "未找到目标文章")

    now = utc_now_iso()
    if payload.action == "delete":
        non_trashed = [a.id for a in articles if a.status != "trashed"]
        if non_trashed:
            raise AppError(422, "仅回收站中的文章允许彻底删除，请先移入回收站")
        for art in articles:
            db.delete(art)
    else:
        action_to_status = {
            "publish": "published",
            "draft": "draft",
            "trash": "trashed",
            "restore": "draft",
        }
        target_status = action_to_status[payload.action]
        for art in articles:
            _apply_status_transition(art, target_status, now)

    db.commit()
    sync_and_schedule_deploy(db, background_tasks, f"批量操作文章 ({payload.action})")
    return ok({"affected": len(articles)}, message="批量操作成功")


@router.delete("/{article_id}")
def delete_article_permanently(
    article_id: int,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Permanently delete a trashed article."""
    article = db.get(Article, article_id)
    if not article:
        raise AppError(404, "文章不存在")
    if article.status != "trashed":
        raise AppError(422, "仅回收站中的文章允许永久删除，请先软删除移入回收站")

    db.delete(article)
    db.commit()
    return ok(message="文章已永久删除")
