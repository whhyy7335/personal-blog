from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.deps import get_db
from app.core.response import ok

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    """Check API service and SQLite connectivity."""
    db.execute(text("SELECT 1"))
    return ok({"status": "healthy", "database": "sqlite"})
