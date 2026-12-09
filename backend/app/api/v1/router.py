from fastapi import APIRouter

from app.api.v1 import health
from app.api.v1.admin import (
    articles,
    auth,
    backup,
    categories,
    comments,
    dashboard,
    media,
    settings,
    tags,
)
from app.api.v1.public import blog

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(health.router)

admin_router = APIRouter(prefix="/admin")
admin_router.include_router(auth.router)
admin_router.include_router(dashboard.router)
admin_router.include_router(categories.router)
admin_router.include_router(tags.router)
admin_router.include_router(articles.router)
admin_router.include_router(comments.router)
admin_router.include_router(media.router)
admin_router.include_router(settings.router)
admin_router.include_router(backup.router)

public_router = APIRouter(prefix="/public")
public_router.include_router(blog.router)

api_v1_router.include_router(admin_router)
api_v1_router.include_router(public_router)
