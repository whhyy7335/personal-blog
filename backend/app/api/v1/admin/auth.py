from fastapi import APIRouter, Depends, Request
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import get_current_admin, get_db
from app.core.exceptions import AppError
from app.core.response import ok
from app.core.security import (
    create_access_token,
    hash_password,
    login_rate_limiter,
    utc_now_iso,
    validate_password_strength,
    verify_password,
)
from app.models.user import User
from app.schemas.auth import ChangePasswordRequest, LoginRequest, UserOut

router = APIRouter(prefix="/auth", tags=["Admin Auth"])


@router.post("/login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    """Authenticate admin by username or email and issue JWT Bearer token."""
    client_ip = request.client.host if request.client else "unknown"
    ip_key = f"ip:{client_ip}"
    user_key = f"user:{payload.username.strip().lower()}"

    retry_ip = login_rate_limiter.is_blocked(ip_key)
    retry_user = login_rate_limiter.is_blocked(user_key)
    retry_after = max(retry_ip, retry_user)
    if retry_after > 0:
        raise AppError(429, f"登录失败次数过多，请 {retry_after} 秒后再试")

    identifier = payload.username.strip()
    user = db.scalar(
        select(User).where(or_(User.username == identifier, User.email == identifier))
    )

    if not user or not verify_password(payload.password, user.password_hash):
        login_rate_limiter.record_failure(ip_key)
        login_rate_limiter.record_failure(user_key)
        raise AppError(401, "用户名或密码错误")

    if user.is_active != 1:
        raise AppError(403, "账号已被禁用")

    if user.role != "admin":
        raise AppError(403, "非管理员账号禁止登录后台")

    login_rate_limiter.reset(ip_key)
    login_rate_limiter.reset(user_key)

    user.last_login_at = utc_now_iso()
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, extra_claims={"role": user.role, "username": user.username})
    return ok(
        {
            "access_token": token,
            "token_type": "bearer",
            "expires_in": settings.JWT_EXPIRE_MINUTES * 60,
            "user": UserOut.model_validate(user).model_dump(),
        },
        message="登录成功",
    )


@router.get("/me")
def get_me(current_admin: User = Depends(get_current_admin)):
    """Return current authenticated admin profile."""
    return ok(UserOut.model_validate(current_admin).model_dump())


@router.put("/password")
def change_password(
    payload: ChangePasswordRequest,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Verify old password and update admin password."""
    if not verify_password(payload.old_password, current_admin.password_hash):
        raise AppError(400, "原密码不正确")

    if payload.old_password == payload.new_password:
        raise AppError(400, "新密码不能与原密码相同")

    if not validate_password_strength(payload.new_password):
        raise AppError(422, "新密码至少 8 位且必须同时包含字母和数字")

    current_admin.password_hash = hash_password(payload.new_password)
    current_admin.updated_at = utc_now_iso()
    db.commit()
    return ok(message="密码修改成功，请重新登录")
