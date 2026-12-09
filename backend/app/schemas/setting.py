from typing import Literal
from pydantic import BaseModel, Field

BloggerState = Literal["online", "coding", "music", "gaming", "sleeping", "away"]


class SocialLinks(BaseModel):
    github: str = ""
    email: str = ""
    twitter: str = ""
    reddit: str = ""
    website: str = ""


class BloggerStatus(BaseModel):
    state: BloggerState = "coding"
    label: str = Field(default="正在写代码", max_length=60)
    app_name: str = Field(default="VS Code", max_length=60)
    note: str = Field(default="今天也在认真记录生活与技术。", max_length=160)
    updated_at: str = Field(default="", max_length=40)


class SiteSettingsPayload(BaseModel):
    site_title: str = Field(default="我的个人博客", max_length=100)
    site_subtitle: str = Field(default="", max_length=200)
    site_description: str = Field(default="", max_length=500)
    site_logo: str = Field(default="", max_length=500)
    site_favicon: str = Field(default="", max_length=500)
    footer_copyright: str = Field(default="", max_length=255)
    icp_number: str = Field(default="", max_length=100)
    blogger_nickname: str = Field(default="博主", max_length=60)
    blogger_avatar: str = Field(default="", max_length=500)
    blogger_bio: str = Field(default="", max_length=500)
    social_links: SocialLinks = Field(default_factory=SocialLinks)
    blogger_status: BloggerStatus = Field(default_factory=BloggerStatus)
    comment_enabled: bool = True
    comment_need_audit: bool = True
    posts_per_page: int = Field(default=10, ge=1, le=50)
