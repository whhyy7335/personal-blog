from fastapi import APIRouter, BackgroundTasks, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.deps import get_current_admin, get_db
from app.core.exceptions import AppError
from app.core.response import ok, paginate
from app.core.security import utc_now_iso
from app.models.article import Article
from app.models.comment import Comment
from app.models.user import User
from app.schemas.comment import (
    CommentBatchStatus,
    CommentOut,
    CommentReplyCreate,
    CommentStatusPatch,
)
from app.services.git_deploy import sync_and_schedule_deploy

router = APIRouter(prefix="/comments", tags=["Admin Comments"])


def _serialize_comment(comment: Comment) -> dict:
    return CommentOut(
        id=comment.id,
        article_id=comment.article_id,
        article_title=comment.article.title if comment.article else "",
        article_slug=comment.article.slug if comment.article else "",
        parent_id=comment.parent_id,
        author_name=comment.author_name,
        author_email=comment.author_email,
        author_url=comment.author_url,
        content=comment.content,
        ip_address=comment.ip_address,
        status=comment.status,
        is_admin=bool(comment.is_admin),
        created_at=comment.created_at,
    ).model_dump()


@router.get("")
def list_comments(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    status: str | None = Query(default=None),
    article_id: int | None = Query(default=None),
    keyword: str | None = Query(default=None),
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """List comments with status, article, and keyword filters."""
    stmt = select(Comment).options(selectinload(Comment.article))
    count_stmt = select(func.count(Comment.id))

    filters = []
    if status:
        filters.append(Comment.status == status)
    if article_id is not None:
        filters.append(Comment.article_id == article_id)
    if keyword and keyword.strip():
        kw = f"%{keyword.strip()}%"
        filters.append(Comment.content.ilike(kw) | Comment.author_name.ilike(kw))

    for f in filters:
        stmt = stmt.where(f)
        count_stmt = count_stmt.where(f)

    stmt = stmt.order_by(Comment.created_at.desc(), Comment.id.desc())
    stmt = stmt.offset((page - 1) * page_size).limit(page_size)

    total = db.scalar(count_stmt) or 0
    comments = db.scalars(stmt).all()
    return paginate([_serialize_comment(c) for c in comments], total, page, page_size)


@router.patch("/{comment_id}/status")
def update_comment_status(
    comment_id: int,
    payload: CommentStatusPatch,
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Approve, reject, or mark a comment as spam."""
    comment = db.get(Comment, comment_id)
    if not comment:
        raise AppError(404, "评论不存在")
    comment.status = payload.status
    db.commit()
    sync_and_schedule_deploy(db, background_tasks, f"审核评论 #{comment.id} ({comment.status})")
    return ok({"id": comment.id, "status": comment.status}, message="评论状态已更新")


@router.post("/batch-status")
def batch_update_comment_status(
    payload: CommentBatchStatus,
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Batch update status for multiple comments."""
    comments = db.scalars(select(Comment).where(Comment.id.in_(payload.ids))).all()
    if not comments:
        raise AppError(404, "未找到目标评论")
    for c in comments:
        c.status = payload.status
    db.commit()
    sync_and_schedule_deploy(db, background_tasks, f"批量审核评论 ({payload.status})")
    return ok({"affected": len(comments)}, message="批量审核成功")


@router.post("/{comment_id}/reply", status_code=201)
def reply_comment(
    comment_id: int,
    payload: CommentReplyCreate,
    background_tasks: BackgroundTasks,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Admin replies to a comment; auto-approved with is_admin=1."""
    parent = db.get(Comment, comment_id)
    if not parent:
        raise AppError(404, "目标评论不存在")

    reply = Comment(
        article_id=parent.article_id,
        parent_id=parent.id,
        author_name=current_admin.nickname or current_admin.username,
        author_email=current_admin.email,
        author_url=None,
        content=payload.content,
        ip_address="admin",
        status="approved",
        is_admin=1,
        created_at=utc_now_iso(),
    )
    db.add(reply)
    db.commit()
    created = db.scalar(
        select(Comment).options(selectinload(Comment.article)).where(Comment.id == reply.id)
    )
    sync_and_schedule_deploy(db, background_tasks, f"回复评论 #{comment_id}")
    return ok(_serialize_comment(created), message="回复成功")


@router.delete("/{comment_id}")
def delete_comment(
    comment_id: int,
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Delete a comment (cascades child replies)."""
    comment = db.get(Comment, comment_id)
    if not comment:
        raise AppError(404, "评论不存在")
    db.delete(comment)
    db.commit()
    sync_and_schedule_deploy(db, background_tasks, f"删除评论 #{comment_id}")
    return ok(message="评论已删除")
