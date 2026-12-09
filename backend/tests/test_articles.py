def test_article_lifecycle_and_public_comments(client, admin_headers):
    # Create draft
    res = client.post(
        "/api/v1/admin/articles",
        headers=admin_headers,
        json={"title": "First Post", "slug": "first-post", "content": "# Hello World\nThis is markdown."},
    )
    assert res.status_code == 201
    data = res.json()["data"]
    art_id = data["id"]
    assert data["status"] == "draft"
    assert data["published_at"] is None
    assert "Hello World" in data["summary"]

    # Cannot hard delete draft directly
    bad_del = client.delete(f"/api/v1/admin/articles/{art_id}", headers=admin_headers)
    assert bad_del.status_code == 422

    # Publish
    pub = client.patch(f"/api/v1/admin/articles/{art_id}/status", headers=admin_headers, json={"status": "published"})
    assert pub.status_code == 200
    detail = client.get(f"/api/v1/admin/articles/{art_id}", headers=admin_headers).json()["data"]
    assert detail["published_at"] is not None

    # Public endpoint reads and increments view_count
    pub_art = client.get("/api/v1/public/articles/first-post")
    assert pub_art.status_code == 200
    assert pub_art.json()["data"]["view_count"] == 1

    # Visitor submits comment (defaults to pending)
    cmt = client.post(
        "/api/v1/public/articles/first-post/comments",
        json={"author_name": "Alice", "author_email": "alice@example.com", "content": "Nice post!"},
    )
    assert cmt.status_code == 201
    cmt_id = cmt.json()["data"]["id"]
    assert cmt.json()["data"]["status"] == "pending"

    # Admin approves and replies
    assert client.patch(
        f"/api/v1/admin/comments/{cmt_id}/status",
        headers=admin_headers,
        json={"status": "approved"},
    ).status_code == 200
    reply = client.post(
        f"/api/v1/admin/comments/{cmt_id}/reply",
        headers=admin_headers,
        json={"content": "Thanks!"},
    )
    assert reply.status_code == 201
    assert reply.json()["data"]["is_admin"] is True

    # Soft delete -> restore -> soft delete -> hard delete
    assert client.patch(f"/api/v1/admin/articles/{art_id}/status", headers=admin_headers, json={"status": "trashed"}).status_code == 200
    assert client.patch(f"/api/v1/admin/articles/{art_id}/status", headers=admin_headers, json={"status": "draft"}).status_code == 200
    assert client.patch(f"/api/v1/admin/articles/{art_id}/status", headers=admin_headers, json={"status": "trashed"}).status_code == 200
    assert client.delete(f"/api/v1/admin/articles/{art_id}", headers=admin_headers).status_code == 200
    assert client.get(f"/api/v1/admin/articles/{art_id}", headers=admin_headers).status_code == 404
