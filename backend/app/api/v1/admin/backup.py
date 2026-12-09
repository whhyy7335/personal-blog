from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.orm import Session

from app.core.deps import get_current_admin, get_db
from app.models.user import User
from app.services.backup import create_markdown_zip_bytes, create_sqlite_backup_file

router = APIRouter(prefix="/backup", tags=["Admin Backup"])


def _remove_temp_file(path: Path) -> None:
    path.unlink(missing_ok=True)


@router.get("/database")
def download_database_backup(
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
):
    """Download a WAL-consistent SQLite snapshot."""
    temp_path, download_name = create_sqlite_backup_file()
    background_tasks.add_task(_remove_temp_file, temp_path)
    return FileResponse(
        path=str(temp_path),
        filename=download_name,
        media_type="application/octet-stream",
    )


@router.get("/markdown")
def download_markdown_export(
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Export all non-trashed articles with YAML Frontmatter as a zip file."""
    zip_buf, download_name = create_markdown_zip_bytes(db)
    headers = {"Content-Disposition": f'attachment; filename="{download_name}"'}
    return StreamingResponse(zip_buf, media_type="application/zip", headers=headers)
