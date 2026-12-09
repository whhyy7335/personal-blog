from typing import Any


def ok(data: Any = None, message: str = "success") -> dict[str, Any]:
    """Standard success JSON envelope."""
    return {
        "code": 0,
        "message": message,
        "data": data,
    }


def paginate(items: list[Any], total: int, page: int, page_size: int) -> dict[str, Any]:
    """Standard pagination payload wrapped in ok()."""
    return ok(
        {
            "items": items,
            "total": total,
            "page": page,
            "page_size": page_size,
        }
    )
