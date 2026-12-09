def test_category_crud_and_safe_delete(client, admin_headers):
    # List includes protected uncategorized
    cats = client.get("/api/v1/admin/categories", headers=admin_headers).json()["data"]
    default_cat = next(c for c in cats if c["slug"] == "uncategorized")

    # Cannot delete uncategorized
    del_default = client.delete(f"/api/v1/admin/categories/{default_cat['id']}", headers=admin_headers)
    assert del_default.status_code == 422

    # Create category
    c_res = client.post(
        "/api/v1/admin/categories",
        headers=admin_headers,
        json={"name": "后端技术", "slug": "backend", "description": "Python & FastAPI", "sort_order": 1},
    )
    assert c_res.status_code == 201
    cat_id = c_res.json()["data"]["id"]

    # Duplicate slug rejected
    dup_res = client.post(
        "/api/v1/admin/categories",
        headers=admin_headers,
        json={"name": "其他后端", "slug": "backend"},
    )
    assert dup_res.status_code == 422

    # Attach an article
    a_res = client.post(
        "/api/v1/admin/articles",
        headers=admin_headers,
        json={"title": "FastAPI Notes", "slug": "fastapi-notes", "category_id": cat_id, "content": "Hello"},
    )
    assert a_res.status_code == 201
    art_id = a_res.json()["data"]["id"]

    # Safe delete blocked without reassign flag
    blocked = client.delete(f"/api/v1/admin/categories/{cat_id}", headers=admin_headers)
    assert blocked.status_code == 422

    # Reassign and delete succeeds
    ok_del = client.delete(f"/api/v1/admin/categories/{cat_id}?reassign_to_default=true", headers=admin_headers)
    assert ok_del.status_code == 200

    art_detail = client.get(f"/api/v1/admin/articles/{art_id}", headers=admin_headers).json()["data"]
    assert art_detail["category_id"] == default_cat["id"]


def test_tag_crud_and_cascade_unlink(client, admin_headers):
    t_res = client.post(
        "/api/v1/admin/tags",
        headers=admin_headers,
        json={"name": "Python", "slug": "python", "color": "#3776AB"},
    )
    assert t_res.status_code == 201
    tag_id = t_res.json()["data"]["id"]

    a_res = client.post(
        "/api/v1/admin/articles",
        headers=admin_headers,
        json={"title": "Tag Test", "slug": "tag-test", "tag_ids": [tag_id], "content": "Body"},
    )
    assert a_res.status_code == 201
    art_id = a_res.json()["data"]["id"]

    del_tag = client.delete(f"/api/v1/admin/tags/{tag_id}", headers=admin_headers)
    assert del_tag.status_code == 200

    art = client.get(f"/api/v1/admin/articles/{art_id}", headers=admin_headers)
    assert art.status_code == 200
    assert art.json()["data"]["tag_ids"] == []
