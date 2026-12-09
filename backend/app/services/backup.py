import io
import re
import sqlite3
import tempfile
import zipfile
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.core.exceptions import AppError
from app.core.security import utc_now
from app.models import Article


def _sanitize_filename(name: str) -> str:
    """Make a title or slug safe for Windows/Linux filenames inside a zip archive."""
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', "-", name).strip(" .-")
    return cleaned[:80] or "untitled"


def create_sqlite_backup_file(db_path: Path | None = None) -> tuple[Path, str]:
    """Create a WAL-consistent SQLite snapshot via sqlite3 online backup API."""
    source_path = db_path or settings.sqlite_file_path
    if not source_path or not source_path.exists():
        raise AppError(404, "数据库文件不存在，无法生成备份")

    timestamp = utc_now().strftime("%Y%m%d_%H%M%S")
    download_name = f"blog_backup_{timestamp}.db"
    fd, temp_name = tempfile.mkstemp(prefix="blog_backup_", suffix=".db")
    # Close fd immediately before unlinking/opening with sqlite3 on Windows
    import os
    os.close(fd)
    Path(temp_name).unlink(missing_ok=True)

    dest_path = Path(temp_name)
    src_conn = sqlite3.connect(str(source_path))
    dst_conn = sqlite3.connect(str(dest_path))
    try:
        src_conn.backup(dst_conn)
    finally:
        dst_conn.close()
        src_conn.close()

    return dest_path, download_name


def _yaml_escape(value: str) -> str:
    escaped = value.replace('"', '\\"')
    return f'"{escaped}"'


def create_markdown_zip_bytes(db: Session) -> tuple[io.BytesIO, str]:
    """Export all non-trashed articles with YAML Frontmatter into an in-memory zip."""
    stmt = (
        select(Article)
        .options(selectinload(Article.category), selectinload(Article.tags))
        .where(Article.status != "trashed")
        .order_by(Article.created_at.desc())
    )
    articles = db.scalars(stmt).all()

    buf = io.BytesIO()
    used_names: set[str] = set()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        for article in articles:
            cat_name = article.category.name if article.category else "未分类"
            tag_names = ", ".join(_yaml_escape(t.name) for t in article.tags)
            frontmatter_lines = [
                "---",
                f"title: {_yaml_escape(article.title)}",
                f"slug: {_yaml_escape(article.slug)}",
                f"category: {_yaml_escape(cat_name)}",
                f"tags: [{tag_names}]",
                f"status: {_yaml_escape(article.status)}",
                f"created_at: {_yaml_escape(article.created_at)}",
                f"published_at: {_yaml_escape(article.published_at or '')}",
                "---",
                "",
            ]
            md_body = "\n".join(frontmatter_lines) + (article.content or "")

            base_name = _sanitize_filename(article.slug or article.title)
            filename = f"{base_name}.md"
            if filename in used_names:
                filename = f"{base_name}-{article.id}.md"
            used_names.add(filename)

            zf.writestr(filename, md_body.encode("utf-8"))

    buf.seek(0)
    timestamp = utc_now().strftime("%Y%m%d_%H%M%S")
    return buf, f"blog_markdown_export_{timestamp}.zip"
