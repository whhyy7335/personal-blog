from typing import Literal
from pydantic import BaseModel, Field, field_validator

from app.schemas.taxonomy import validate_slug_value

ArticleStatus = Literal["draft", "published", "trashed"]
BatchAction = Literal["publish", "draft", "trash", "restore", "delete"]


class ArticleTagBrief(BaseModel):
    id: int
    name: str
    slug: str
    color: str

    model_config = {"from_attributes": True}


class ArticleCategoryBrief(BaseModel):
    id: int
    name: str
    slug: str

    model_config = {"from_attributes": True}


class ArticleBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    slug: str = Field(..., min_length=1, max_length=160)
    summary: str = Field(default="", max_length=500)
    content: str = Field(default="")
    cover_image: str | None = Field(default=None, max_length=500)
    category_id: int | None = None
    tag_ids: list[int] = Field(default_factory=list)
    status: Literal["draft", "published"] = "draft"
    is_pinned: bool = False
    is_featured: bool = False
    allow_comment: bool = True
    published_at: str | None = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("文章标题不能为空")
        return v

    @field_validator("slug")
    @classmethod
    def check_slug(cls, v: str) -> str:
        return validate_slug_value(v)


class ArticleCreate(ArticleBase):
    pass


class ArticleUpdate(ArticleBase):
    pass


class ArticleStatusPatch(BaseModel):
    status: ArticleStatus


class ArticleBatchRequest(BaseModel):
    ids: list[int] = Field(..., min_length=1)
    action: BatchAction


class ArticleListItem(BaseModel):
    id: int
    title: str
    slug: str
    summary: str
    cover_image: str | None = None
    status: str
    is_pinned: bool
    is_featured: bool
    allow_comment: bool
    view_count: int
    comment_count: int = 0
    category: ArticleCategoryBrief | None = None
    tags: list[ArticleTagBrief] = Field(default_factory=list)
    published_at: str | None = None
    deleted_at: str | None = None
    created_at: str
    updated_at: str


class ArticleDetailOut(ArticleListItem):
    content: str
    author_id: int
    category_id: int | None = None
    tag_ids: list[int] = Field(default_factory=list)
