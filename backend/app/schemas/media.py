from pydantic import BaseModel


class MediaOut(BaseModel):
    id: int
    uploader_id: int
    original_name: str
    filename: str
    file_path: str
    url: str
    mime_type: str
    size: int
    created_at: str

    model_config = {"from_attributes": True}
