from typing import Literal
from pydantic import BaseModel, Field, field_validator

CommentStatus = Literal["pending", "approved", "rejected", "spam"]


class CommentStatusPatch(BaseModel):
    status: CommentStatus


class CommentBatchStatus(BaseModel):
    ids: list[int] = Field(..., min_length=1)
    status: CommentStatus


class CommentReplyCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)

    @field_validator("content")
    @classmethod
    def clean_content(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("回复内容不能为空")
        return v


class PublicCommentCreate(BaseModel):
    parent_id: int | None = None
    author_name: str = Field(..., min_length=1, max_length=50)
    author_email: str = Field(..., min_length=3, max_length=120)
    author_url: str | None = Field(default=None, max_length=255)
    content: str = Field(..., min_length=1, max_length=2000)

    @field_validator("author_name", "content")
    @classmethod
    def clean_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("内容不能为空")
        return v

    @field_validator("author_email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        v = v.strip()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("邮箱格式不正确")
        return v


class CommentOut(BaseModel):
    id: int
    article_id: int
    article_title: str = ""
    article_slug: str = ""
    parent_id: int | None = None
    author_name: str
    author_email: str
    author_url: str | None = None
    content: str
    ip_address: str | None = None
    status: str
    is_admin: bool
    created_at: str
