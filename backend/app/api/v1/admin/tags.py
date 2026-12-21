from fastapi import APIRouter, BackgroundTasks, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import get_current_admin, get_db
from app.core.exceptions import AppError
from app.core.response import ok
from app.core.security import utc_now_iso
from app.models.article import Article, ArticleTag
from app.models.taxonomy import Tag
from app.models.user import User
from app.schemas.taxonomy import TagCreate, TagOut, TagUpdate
from app.services.git_deploy import sync_and_schedule_deploy

router = APIRouter(prefix="/tags", tags=["Admin Tags"])


def _tag_counts(db: Session) -> dict[int, int]:
    rows = db.execute(
        select(ArticleTag.tag_id, func.count(ArticleTag.article_id))
        .join(Article, Article.id == ArticleTag.article_id)
        .where(Article.status != "trashed")
        .group_by(ArticleTag.tag_id)
    ).all()
    return {tag_id: count for tag_id, count in rows}


@router.get("")
def list_tags(
    keyword: str | None = Query(default=None),
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """List tags with optional keyword filter and article counts."""
    stmt = select(Tag).order_by(Tag.id.desc())
    if keyword and keyword.strip():
        kw = f"%{keyword.strip()}%"
        stmt = stmt.where(Tag.name.ilike(kw) | Tag.slug.ilike(kw))
    tags = db.scalars(stmt).all()
    counts = _tag_counts(db)
    data = []
    for tag in tags:
        item = TagOut.model_validate(tag).model_dump()
        item["article_count"] = counts.get(tag.id, 0)
        data.append(item)
    return ok(data)


@router.post("", status_code=201)
def create_tag(
    payload: TagCreate,
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Create a new tag."""
    if db.scalar(select(Tag).where(Tag.name == payload.name)):
        raise AppError(422, f"标签名称「{payload.name}」已存在")
    if db.scalar(select(Tag).where(Tag.slug == payload.slug)):
        raise AppError(422, f"标签 Slug「{payload.slug}」已存在")

    tag = Tag(
        name=payload.name,
        slug=payload.slug,
        color=payload.color,
        created_at=utc_now_iso(),
    )
    db.add(tag)
    db.commit()
    db.refresh(tag)
    item = TagOut.model_validate(tag).model_dump()
    item["article_count"] = 0
    sync_and_schedule_deploy(db, background_tasks, f"新增标签「{tag.name}」")
    return ok(item, message="标签创建成功")


@router.put("/{tag_id}")
def update_tag(
    tag_id: int,
    payload: TagUpdate,
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Update an existing tag."""
    tag = db.get(Tag, tag_id)
    if not tag:
        raise AppError(404, "标签不存在")

    if db.scalar(select(Tag).where(Tag.name == payload.name, Tag.id != tag_id)):
        raise AppError(422, f"标签名称「{payload.name}」已被占用")
    if db.scalar(select(Tag).where(Tag.slug == payload.slug, Tag.id != tag_id)):
        raise AppError(422, f"标签 Slug「{payload.slug}」已被占用")

    tag.name = payload.name
    tag.slug = payload.slug
    tag.color = payload.color
    db.commit()
    db.refresh(tag)
    counts = _tag_counts(db)
    item = TagOut.model_validate(tag).model_dump()
    item["article_count"] = counts.get(tag.id, 0)
    sync_and_schedule_deploy(db, background_tasks, f"更新标签「{tag.name}」")
    return ok(item, message="标签更新成功")


@router.delete("/{tag_id}")
def delete_tag(
    tag_id: int,
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Delete tag and unlink article_tags via cascade."""
    tag = db.get(Tag, tag_id)
    if not tag:
        raise AppError(404, "标签不存在")
    db.delete(tag)
    db.commit()
    sync_and_schedule_deploy(db, background_tasks, "删除标签")
    return ok(message="标签删除成功")
