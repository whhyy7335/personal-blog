from typing import Generator

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.core.security import decode_access_token
from app.db.session import SessionLocal
from app.models.user import User

bearer_scheme = HTTPBearer(auto_error=False)


def get_db() -> Generator[Session, None, None]:
    """Yield a SQLAlchemy Session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_admin(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Authenticate Bearer JWT and verify active admin user."""
    if credentials is None or not credentials.credentials:
        raise AppError(401, "未提供身份认证凭证")

    try:
        payload = decode_access_token(credentials.credentials)
    except jwt.ExpiredSignatureError:
        raise AppError(401, "登录已过期，请重新登录")
    except jwt.InvalidTokenError:
        raise AppError(401, "无效的身份认证凭证")

    sub = payload.get("sub")
    if not sub:
        raise AppError(401, "无效的身份认证凭证")

    try:
        user_id = int(sub)
    except ValueError:
        raise AppError(401, "无效的身份认证凭证")

    user = db.get(User, user_id)
    if not user:
        raise AppError(401, "管理员账号不存在")
    if user.is_active != 1:
        raise AppError(403, "账号已被禁用")
    if user.role != "admin":
        raise AppError(403, "权限不足")

    return user
