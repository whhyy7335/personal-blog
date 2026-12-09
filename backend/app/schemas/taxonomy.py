import re
from pydantic import BaseModel, Field, field_validator

SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
HEX_COLOR_PATTERN = re.compile(r"^#[0-9A-Fa-f]{6}$")


def validate_slug_value(v: str) -> str:
    v = v.strip().lower()
    if not SLUG_PATTERN.match(v):
        raise ValueError("slug 仅允许小写字母、数字和连字符（例如 my-category）")
    return v


class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    slug: str = Field(..., min_length=1, max_length=80)
    description: str = Field(default="", max_length=255)
    sort_order: int = Field(default=0, ge=0, le=9999)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("分类名称不能为空")
        return v

    @field_validator("slug")
    @classmethod
    def check_slug(cls, v: str) -> str:
        return validate_slug_value(v)


class CategoryUpdate(CategoryCreate):
    pass


class CategoryOut(BaseModel):
    id: int
    name: str
    slug: str
    description: str | None = ""
    sort_order: int
    article_count: int = 0
    created_at: str
    updated_at: str

    model_config = {"from_attributes": True}


class TagCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    slug: str = Field(..., min_length=1, max_length=80)
    color: str = Field(default="#409EFF")

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("标签名称不能为空")
        return v

    @field_validator("slug")
    @classmethod
    def check_slug(cls, v: str) -> str:
        return validate_slug_value(v)

    @field_validator("color")
    @classmethod
    def check_color(cls, v: str) -> str:
        v = v.strip()
        if not HEX_COLOR_PATTERN.match(v):
            raise ValueError("标签颜色必须为 6 位十六进制色值（如 #409EFF）")
        return v


class TagUpdate(TagCreate):
    pass


class TagOut(BaseModel):
    id: int
    name: str
    slug: str
    color: str
    article_count: int = 0
    created_at: str

    model_config = {"from_attributes": True}
