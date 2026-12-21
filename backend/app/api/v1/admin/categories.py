from fastapi import APIRouter, BackgroundTasks, Depends, Query
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.deps import get_current_admin, get_db
from app.core.exceptions import AppError
from app.core.response import ok
from app.core.security import utc_now_iso
from app.models.article import Article
from app.models.taxonomy import Category
from app.models.user import User
from app.schemas.taxonomy import CategoryCreate, CategoryOut, CategoryUpdate
from app.services.git_deploy import sync_and_schedule_deploy

router = APIRouter(prefix="/categories", tags=["Admin Categories"])


def _category_counts(db: Session) -> dict[int, int]:
    rows = db.execute(
        select(Article.category_id, func.count(Article.id))
        .where(Article.category_id.is_not(None), Article.status != "trashed")
        .group_by(Article.category_id)
    ).all()
    return {cat_id: count for cat_id, count in rows if cat_id is not None}


@router.get("")
def list_categories(
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """List all categories ordered by sort_order with non-trashed article counts."""
    categories = db.scalars(select(Category).order_by(Category.sort_order.asc(), Category.id.asc())).all()
    counts = _category_counts(db)
    data = []
    for cat in categories:
        item = CategoryOut.model_validate(cat).model_dump()
        item["article_count"] = counts.get(cat.id, 0)
        data.append(item)
    return ok(data)


@router.post("", status_code=201)
def create_category(
    payload: CategoryCreate,
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Create a new category with unique name and slug."""
    if db.scalar(select(Category).where(Category.name == payload.name)):
        raise AppError(422, f"分类名称「{payload.name}」已存在")
    if db.scalar(select(Category).where(Category.slug == payload.slug)):
        raise AppError(422, f"分类 Slug「{payload.slug}」已存在")

    now = utc_now_iso()
    cat = Category(
        name=payload.name,
        slug=payload.slug,
        description=payload.description,
        sort_order=payload.sort_order,
        created_at=now,
        updated_at=now,
    )
    db.add(cat)
    db.commit()
    db.refresh(cat)
    item = CategoryOut.model_validate(cat).model_dump()
    item["article_count"] = 0
    sync_and_schedule_deploy(db, background_tasks, f"新增分类「{cat.name}」")
    return ok(item, message="分类创建成功")


@router.put("/{category_id}")
def update_category(
    category_id: int,
    payload: CategoryUpdate,
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Update an existing category."""
    cat = db.get(Category, category_id)
    if not cat:
        raise AppError(404, "分类不存在")

    if cat.slug == "uncategorized" and payload.slug != "uncategorized":
        raise AppError(422, "系统默认分类的 Slug 不可修改")

    dup_name = db.scalar(select(Category).where(Category.name == payload.name, Category.id != category_id))
    if dup_name:
        raise AppError(422, f"分类名称「{payload.name}」已被占用")

    dup_slug = db.scalar(select(Category).where(Category.slug == payload.slug, Category.id != category_id))
    if dup_slug:
        raise AppError(422, f"分类 Slug「{payload.slug}」已被占用")

    cat.name = payload.name
    cat.slug = payload.slug
    cat.description = payload.description
    cat.sort_order = payload.sort_order
    cat.updated_at = utc_now_iso()
    db.commit()
    db.refresh(cat)
    counts = _category_counts(db)
    item = CategoryOut.model_validate(cat).model_dump()
    item["article_count"] = counts.get(cat.id, 0)
    sync_and_schedule_deploy(db, background_tasks, f"更新分类「{cat.name}」")
    return ok(item, message="分类更新成功")


@router.delete("/{category_id}")
def delete_category(
    category_id: int,
    background_tasks: BackgroundTasks,
    reassign_to_default: bool = Query(default=False, description="是否将关联文章迁移至未分类"),
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Safely delete a category, blocking or reassigning linked articles."""
    cat = db.get(Category, category_id)
    if not cat:
        raise AppError(404, "分类不存在")

    if cat.slug == "uncategorized":
        raise AppError(422, "系统默认分类「未分类」不可删除")

    linked_count = db.scalar(
        select(func.count(Article.id)).where(Article.category_id == category_id)
    ) or 0

    if linked_count > 0:
        if not reassign_to_default:
            raise AppError(
                422,
                f"该分类下存在 {linked_count} 篇文章（含草稿或回收站），请先迁移文章或勾选自动迁移至「未分类」",
            )
        default_cat = db.scalar(select(Category).where(Category.slug == "uncategorized"))
        if not default_cat:
            now = utc_now_iso()
            default_cat = Category(
                name="未分类",
                slug="uncategorized",
                description="系统默认分类，不可删除",
                sort_order=999,
                created_at=now,
                updated_at=now,
            )
            db.add(default_cat)
            db.flush()

        db.execute(
            update(Article).where(Article.category_id == category_id).values(category_id=default_cat.id)
        )
        db.flush()
        db.expire(cat)

    db.delete(cat)
    db.commit()
    sync_and_schedule_deploy(db, background_tasks, "删除分类")
    return ok(message="分类删除成功")
