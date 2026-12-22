import json
import logging
import shutil
import subprocess
import threading
from pathlib import Path
from typing import Any

from fastapi import BackgroundTasks
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import BASE_DIR, settings
from app.core.security import utc_now_iso
from app.models.article import Article
from app.models.comment import Comment
from app.models.media import Media
from app.models.taxonomy import Category, Tag

logger = logging.getLogger(__name__)

REPO_ROOT = BASE_DIR.parent
SITE_DATA_REL_PATH = "frontend/src/data/siteData.json"
SITE_DATA_PATH = REPO_ROOT / "frontend" / "src" / "data" / "siteData.json"
PUBLIC_UPLOADS_REL_PATH = "frontend/public/uploads"
PUBLIC_UPLOADS_DIR = REPO_ROOT / "frontend" / "public" / "uploads"

_GIT_LOCK = threading.Lock()
_STATUS_LOCK = threading.Lock()

_DEPLOY_STATUS: dict[str, Any] = {
    "state": "idle",
    "last_message": "",
    "last_commit": None,
    "last_synced_at": None,
    "last_error": None,
    "repo_url": "https://github.com/whhyy7335/personal-blog",
    "actions_url": "https://github.com/whhyy7335/personal-blog/actions",
}


def _update_status(**kwargs: Any) -> dict[str, Any]:
    with _STATUS_LOCK:
        _DEPLOY_STATUS.update(kwargs)
        return dict(_DEPLOY_STATUS)


def get_git_deploy_status() -> dict[str, Any]:
    with _STATUS_LOCK:
        data = dict(_DEPLOY_STATUS)
    data["auto_git_deploy"] = bool(settings.AUTO_GIT_DEPLOY)
    data["file_path"] = SITE_DATA_REL_PATH
    return data


def _normalize_portable_asset(url: str | None) -> str:
    """Convert local /uploads/... or /personal-blog/art/... paths to portable relative paths and sync upload files."""
    if not url:
        return ""
    val = url.strip()
    if val.startswith(("http://", "https://", "data:", "blob:")):
        return val
    if val.startswith("/personal-blog/"):
        val = val[len("/personal-blog/"):]
    elif val.startswith("/"):
        val = val.lstrip("/")

    if val.startswith("uploads/"):
        rel_part = val[len("uploads/"):]
        src_file = settings.resolved_upload_dir / rel_part
        if src_file.is_file():
            dst_file = PUBLIC_UPLOADS_DIR / rel_part
            dst_file.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src_file, dst_file)
    return val


def build_site_data_snapshot(db: Session) -> dict[str, Any]:
    """Export current public blog & content snapshot from SQLite into a portable JSON dict."""
    from app.api.v1.admin.articles import _serialize_article
    from app.api.v1.admin.settings import load_settings_dict

    site_info = load_settings_dict(db)
    site_info["site_logo"] = _normalize_portable_asset(site_info.get("site_logo"))
    site_info["site_favicon"] = _normalize_portable_asset(site_info.get("site_favicon"))
    site_info["blogger_avatar"] = _normalize_portable_asset(site_info.get("blogger_avatar"))

    categories_rows = db.scalars(
        select(Category).order_by(Category.sort_order.asc(), Category.id.asc())
    ).all()
    categories = [
        {
            "id": c.id,
            "name": c.name,
            "slug": c.slug,
            "description": c.description,
            "sort_order": c.sort_order,
            "created_at": c.created_at,
            "updated_at": c.updated_at,
        }
        for c in categories_rows
    ]

    tags_rows = db.scalars(select(Tag).order_by(Tag.id.asc())).all()
    tags = [
        {
            "id": t.id,
            "name": t.name,
            "slug": t.slug,
            "color": t.color,
            "created_at": t.created_at,
        }
        for t in tags_rows
    ]

    published_rows = db.scalars(
        select(Article)
        .options(selectinload(Article.category), selectinload(Article.tags))
        .where(Article.status == "published")
        .order_by(Article.is_pinned.desc(), Article.published_at.desc(), Article.id.desc())
    ).all()

    pub_ids = [a.id for a in published_rows]
    approved_counts: dict[int, int] = {}
    if pub_ids:
        cnt_rows = db.execute(
            select(Comment.article_id, func.count(Comment.id))
            .where(Comment.article_id.in_(pub_ids), Comment.status == "approved")
            .group_by(Comment.article_id)
        ).all()
        approved_counts = {aid: cnt for aid, cnt in cnt_rows}

    articles: list[dict[str, Any]] = []
    for art in published_rows:
        serialized = _serialize_article(art, approved_counts.get(art.id, 0), include_content=True)
        serialized["cover_image"] = _normalize_portable_asset(serialized.get("cover_image"))
        articles.append(serialized)

    comments_rows = (
        db.scalars(
            select(Comment)
            .options(selectinload(Comment.article))
            .where(Comment.article_id.in_(pub_ids), Comment.status == "approved")
            .order_by(Comment.created_at.asc(), Comment.id.asc())
        ).all()
        if pub_ids
        else []
    )
    comments = [
        {
            "id": c.id,
            "article_id": c.article_id,
            "article_title": c.article.title if c.article else "",
            "article_slug": c.article.slug if c.article else "",
            "parent_id": c.parent_id,
            "author_name": c.author_name,
            "author_email": "",
            "author_url": c.author_url,
            "content": c.content,
            "ip_address": None,
            "status": "approved",
            "is_admin": bool(c.is_admin),
            "created_at": c.created_at,
        }
        for c in comments_rows
    ]

    builtin_media = [
        {
            "id": 1,
            "uploader_id": 1,
            "original_name": "cover-journal.jpg",
            "filename": "cover-journal.jpg",
            "file_path": "art/cover-journal.jpg",
            "url": "art/cover-journal.jpg",
            "mime_type": "image/jpeg",
            "size": 184320,
            "created_at": "2026-12-08T09:00:00Z",
        },
        {
            "id": 2,
            "uploader_id": 1,
            "original_name": "hero-day.jpg",
            "filename": "hero-day.jpg",
            "file_path": "art/hero-day.jpg",
            "url": "art/hero-day.jpg",
            "mime_type": "image/jpeg",
            "size": 652234,
            "created_at": "2026-12-08T09:00:00Z",
        },
        {
            "id": 3,
            "uploader_id": 1,
            "original_name": "hero-night.jpg",
            "filename": "hero-night.jpg",
            "file_path": "art/hero-night.jpg",
            "url": "art/hero-night.jpg",
            "mime_type": "image/jpeg",
            "size": 618420,
            "created_at": "2026-12-08T09:00:00Z",
        },
        {
            "id": 4,
            "uploader_id": 1,
            "original_name": "auto-deploy-cover.jpg",
            "filename": "auto-deploy-cover.jpg",
            "file_path": "art/auto-deploy-cover.jpg",
            "url": "art/auto-deploy-cover.jpg",
            "mime_type": "image/jpeg",
            "size": 891745,
            "created_at": "2026-12-22T00:15:00Z",
        },
        {
            "id": 5,
            "uploader_id": 1,
            "original_name": "auto-deploy-analogy.jpg",
            "filename": "auto-deploy-analogy.jpg",
            "file_path": "art/auto-deploy-analogy.jpg",
            "url": "art/auto-deploy-analogy.jpg",
            "mime_type": "image/jpeg",
            "size": 993065,
            "created_at": "2026-12-22T00:15:00Z",
        },
        {
            "id": 6,
            "uploader_id": 1,
            "original_name": "auto-deploy-workflow.jpg",
            "filename": "auto-deploy-workflow.jpg",
            "file_path": "art/auto-deploy-workflow.jpg",
            "url": "art/auto-deploy-workflow.jpg",
            "mime_type": "image/jpeg",
            "size": 655416,
            "created_at": "2026-12-22T00:15:00Z",
        },
    ]

    media_rows = db.scalars(select(Media).order_by(Media.id.desc())).all()
    db_media = [
        {
            "id": m.id + 20,
            "uploader_id": m.uploader_id,
            "original_name": m.original_name,
            "filename": m.filename,
            "file_path": m.file_path,
            "url": _normalize_portable_asset(m.url),
            "mime_type": m.mime_type,
            "size": m.size,
            "created_at": m.created_at,
        }
        for m in media_rows
    ]
    media = db_media + builtin_media

    max_id = max(
        [999]
        + [c["id"] for c in categories]
        + [t["id"] for t in tags]
        + [a["id"] for a in articles]
        + [cm["id"] for cm in comments]
        + [m["id"] for m in media]
    )

    return {
        "generated_at": utc_now_iso(),
        "siteInfo": site_info,
        "categories": categories,
        "tags": tags,
        "articles": articles,
        "comments": comments,
        "media": media,
        "nextId": max_id + 1,
    }


def export_site_data_file(db: Session) -> Path:
    """Write fresh siteData.json onto disk from SQLite."""
    snapshot = build_site_data_snapshot(db)
    SITE_DATA_PATH.parent.mkdir(parents=True, exist_ok=True)
    SITE_DATA_PATH.write_text(
        json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return SITE_DATA_PATH


def _run_git(args: list[str], timeout: int = 45) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["git", *args],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
        check=False,
    )


def push_site_data_to_git(commit_message: str) -> dict[str, Any]:
    """Stage siteData.json (and public uploads), commit, and push to origin main to trigger GitHub Pages."""
    with _GIT_LOCK:
        _update_status(state="syncing", last_message=commit_message, last_error=None)
        try:
            paths_to_stage = [SITE_DATA_REL_PATH]
            if PUBLIC_UPLOADS_DIR.exists():
                paths_to_stage.append(PUBLIC_UPLOADS_REL_PATH)

            add_res = _run_git(["add", "--", *paths_to_stage])
            if add_res.returncode != 0:
                err = (add_res.stderr or add_res.stdout).strip() or "git add 失败"
                return _update_status(state="error", last_error=err)

            diff_res = _run_git(["diff", "--cached", "--quiet"])
            if diff_res.returncode == 0:
                return _update_status(
                    state="success",
                    last_message="文件内容无变化，无需重复触发部署",
                    last_synced_at=utc_now_iso(),
                    last_error=None,
                )

            commit_res = _run_git(["commit", "-m", commit_message])
            if commit_res.returncode != 0:
                err = (commit_res.stderr or commit_res.stdout).strip() or "git commit 失败"
                return _update_status(state="error", last_error=err)

            sha_res = _run_git(["rev-parse", "--short", "HEAD"])
            short_sha = sha_res.stdout.strip() if sha_res.returncode == 0 else None

            push_res = _run_git(["push", "origin", "HEAD:main"], timeout=60)
            if push_res.returncode != 0:
                err = (push_res.stderr or push_res.stdout).strip() or "git push 失败"
                return _update_status(state="error", last_commit=short_sha, last_error=err)

            return _update_status(
                state="success",
                last_message=commit_message,
                last_commit=short_sha,
                last_synced_at=utc_now_iso(),
                last_error=None,
            )
        except Exception as exc:  # pragma: no cover - defensive guard for background thread
            logger.exception("Git auto deploy failed")
            return _update_status(state="error", last_error=str(exc))


def sync_and_schedule_deploy(
    db: Session,
    background_tasks: BackgroundTasks | None,
    reason: str,
    *,
    force: bool = False,
    wait: bool = False,
) -> dict[str, Any]:
    """Export SQLite snapshot to siteData.json and trigger Git push -> GitHub Actions redeploy."""
    if not settings.AUTO_GIT_DEPLOY and not force:
        return get_git_deploy_status()

    export_site_data_file(db)
    commit_msg = f"chore(content): {reason}"
    if wait or background_tasks is None:
        return push_site_data_to_git(commit_msg)

    _update_status(state="syncing", last_message=commit_msg, last_error=None)
    background_tasks.add_task(push_site_data_to_git, commit_msg)
    return get_git_deploy_status()
