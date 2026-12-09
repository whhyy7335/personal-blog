import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Query, UploadFile
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import get_current_admin, get_db
from app.core.exceptions import AppError
from app.core.response import ok, paginate
from app.core.security import utc_now, utc_now_iso
from app.models.article import Article
from app.models.media import Media
from app.models.user import User
from app.schemas.media import MediaOut

router = APIRouter(prefix="/media", tags=["Admin Media"])

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp", "gif"}
EXT_TO_MIME = {
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "png": "image/png",
    "webp": "image/webp",
    "gif": "image/gif",
}


def _detect_image_type(header: bytes) -> str | None:
    """Validate actual image format via magic bytes."""
    if header.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if header.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    if len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        return "webp"
    return None


@router.get("")
def list_media(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """List uploaded media files paginated newest first."""
    total = db.scalar(select(func.count(Media.id))) or 0
    rows = db.scalars(
        select(Media)
        .order_by(Media.created_at.desc(), Media.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    items = [MediaOut.model_validate(m).model_dump() for m in rows]
    return paginate(items, total, page, page_size)


@router.post("/upload", status_code=201)
async def upload_media(
    file: UploadFile = File(...),
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Upload an image with extension, magic-byte, and size validation."""
    original_name = Path(file.filename or "image.png").name
    ext = original_name.rsplit(".", 1)[-1].lower() if "." in original_name else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise AppError(422, f"不支持的文件格式，仅允许：{', '.join(sorted(ALLOWED_EXTENSIONS))}")

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    content = await file.read()
    size = len(content)
    if size == 0:
        raise AppError(422, "不能上传空文件")
    if size > max_bytes:
        raise AppError(422, f"图片大小不能超过 {settings.MAX_UPLOAD_MB}MB")

    detected = _detect_image_type(content[:16])
    expected_family = "jpeg" if ext in {"jpg", "jpeg"} else ext
    if detected is None or detected != expected_family:
        raise AppError(422, "文件内容与图片扩展名不匹配或文件已损坏")

    now_dt = utc_now()
    sub_dir = Path(now_dt.strftime("%Y")) / now_dt.strftime("%m")
    target_dir = settings.resolved_upload_dir / sub_dir
    target_dir.mkdir(parents=True, exist_ok=True)

    stored_name = f"{uuid.uuid4().hex}.{ext}"
    target_file = target_dir / stored_name
    target_file.write_bytes(content)

    rel_posix = (sub_dir / stored_name).as_posix()
    url = f"/uploads/{rel_posix}"

    media = Media(
        uploader_id=current_admin.id,
        original_name=original_name,
        filename=stored_name,
        file_path=rel_posix,
        url=url,
        mime_type=EXT_TO_MIME[ext],
        size=size,
        created_at=utc_now_iso(),
    )
    db.add(media)
    db.commit()
    db.refresh(media)
    return ok(MediaOut.model_validate(media).model_dump(), message="图片上传成功")


@router.delete("/{media_id}")
def delete_media(
    media_id: int,
    force: bool = Query(default=False, description="是否忽略文章引用强制删除"),
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Delete media record and disk file, checking article references first."""
    media = db.get(Media, media_id)
    if not media:
        raise AppError(404, "媒体资源不存在")

    ref_count = db.scalar(
        select(func.count(Article.id)).where(
            Article.status != "trashed",
            or_(
                Article.cover_image == media.url,
                Article.content.contains(media.url),
            ),
        )
    ) or 0

    if ref_count > 0 and not force:
        raise AppError(
            422,
            f"该图片正被 {ref_count} 篇文章引用，确认强制删除吗？",
            data={"ref_count": ref_count},
        )

    disk_path = (settings.resolved_upload_dir / media.file_path).resolve()
    upload_root = settings.resolved_upload_dir.resolve()
    if disk_path.is_file() and upload_root in disk_path.parents:
        disk_path.unlink(missing_ok=True)

    db.delete(media)
    db.commit()
    return ok(message="媒体资源已删除")
