import json

from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_admin, get_db
from app.core.response import ok
from app.core.security import utc_now_iso
from app.models.setting import SiteSetting
from app.models.user import User
from app.schemas.setting import BloggerStatus, SiteSettingsPayload, SocialLinks
from app.services.git_deploy import get_git_deploy_status, sync_and_schedule_deploy

router = APIRouter(prefix="/settings", tags=["Admin Settings"])


def _parse_json_dict(raw: str | None) -> dict:
    if not raw:
        return {}
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError:
        return {}


def save_blogger_status(db: Session, payload: BloggerStatus) -> dict:
    """Persist blogger live status into site_settings with fresh UTC timestamp."""
    now = utc_now_iso()
    status_obj = payload.model_copy(update={"updated_at": now})
    val = json.dumps(status_obj.model_dump(), ensure_ascii=False)
    row = db.get(SiteSetting, "blogger_status")
    if row:
        row.value = val
        row.updated_at = now
    else:
        db.add(SiteSetting(key="blogger_status", value=val, description="博主实时状态", updated_at=now))
    db.commit()
    return status_obj.model_dump()


def load_settings_dict(db: Session) -> dict:
    """Read site_settings table and normalize into SiteSettingsPayload shape."""
    rows = {row.key: row.value for row in db.scalars(select(SiteSetting)).all()}
    social_data = _parse_json_dict(rows.get("social_links"))
    status_data = _parse_json_dict(rows.get("blogger_status"))

    def _to_bool(val: str | None, default: bool = True) -> bool:
        if val is None:
            return default
        return val.strip().lower() in {"1", "true", "yes", "on"}

    try:
        posts_per_page = int(rows.get("posts_per_page", "10"))
    except ValueError:
        posts_per_page = 10

    payload = SiteSettingsPayload(
        site_title=rows.get("site_title", "我的个人博客"),
        site_subtitle=rows.get("site_subtitle", ""),
        site_description=rows.get("site_description", ""),
        site_logo=rows.get("site_logo", ""),
        site_favicon=rows.get("site_favicon", ""),
        footer_copyright=rows.get("footer_copyright", ""),
        icp_number=rows.get("icp_number", ""),
        blogger_nickname=rows.get("blogger_nickname", "博主"),
        blogger_avatar=rows.get("blogger_avatar", ""),
        blogger_bio=rows.get("blogger_bio", ""),
        social_links=SocialLinks(**social_data),
        blogger_status=BloggerStatus(**status_data),
        comment_enabled=_to_bool(rows.get("comment_enabled"), True),
        comment_need_audit=_to_bool(rows.get("comment_need_audit"), True),
        posts_per_page=max(1, min(50, posts_per_page)),
    )
    return payload.model_dump()


@router.get("")
def get_settings(
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Get all blog and blogger settings."""
    return ok(load_settings_dict(db))


@router.put("")
def update_settings(
    payload: SiteSettingsPayload,
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Batch upsert blog and blogger settings."""
    now = utc_now_iso()
    data = payload.model_dump()
    if not data["blogger_status"].get("updated_at"):
        data["blogger_status"]["updated_at"] = now

    flat_items: dict[str, str] = {
        "site_title": data["site_title"],
        "site_subtitle": data["site_subtitle"],
        "site_description": data["site_description"],
        "site_logo": data["site_logo"],
        "site_favicon": data["site_favicon"],
        "footer_copyright": data["footer_copyright"],
        "icp_number": data["icp_number"],
        "blogger_nickname": data["blogger_nickname"],
        "blogger_avatar": data["blogger_avatar"],
        "blogger_bio": data["blogger_bio"],
        "social_links": json.dumps(data["social_links"], ensure_ascii=False),
        "blogger_status": json.dumps(data["blogger_status"], ensure_ascii=False),
        "comment_enabled": "true" if data["comment_enabled"] else "false",
        "comment_need_audit": "true" if data["comment_need_audit"] else "false",
        "posts_per_page": str(data["posts_per_page"]),
    }

    for key, val in flat_items.items():
        row = db.get(SiteSetting, key)
        if row:
            row.value = val
            row.updated_at = now
        else:
            db.add(SiteSetting(key=key, value=val, description="", updated_at=now))

    db.commit()
    saved_all = load_settings_dict(db)
    sync_and_schedule_deploy(db, background_tasks, "更新站点设置")
    return ok(saved_all, message="系统设置保存成功")


@router.put("/status")
def update_blogger_status(
    payload: BloggerStatus,
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Quickly update live blogger presence status and trigger GitHub Pages redeploy."""
    saved = save_blogger_status(db, payload)
    sync_and_schedule_deploy(
        db,
        background_tasks,
        f"更新此刻状态：{saved.get('label') or saved.get('state')}",
    )
    return ok(saved, message="此刻状态已更新并触发重新部署")


@router.get("/deploy-status")
def get_deploy_status(
    _admin: User = Depends(get_current_admin),
):
    """Get current local Git -> GitHub Pages auto-deployment status."""
    return ok(get_git_deploy_status())


@router.post("/deploy-github")
def manual_deploy_github(
    background_tasks: BackgroundTasks,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Manually export SQLite snapshot to siteData.json and push to GitHub to trigger redeploy."""
    status = sync_and_schedule_deploy(
        db,
        background_tasks,
        "手动更新站点数据文件并重新部署",
        force=True,
    )
    return ok(status, message="已更新仓库数据文件并触发 GitHub 重新部署")
