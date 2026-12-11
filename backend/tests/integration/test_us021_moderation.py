"""US-021: Review the moderation queue and remove content.

Integration tests for GET /admin/moderation/queue and
POST /admin/moderation/{target_type}/{target_id}/remove, covering AC-049 (the admin
sees reported photos and comments with their reports and can open each item), AC-050
(removing a reported item hides it from public view everywhere and resolves the
related reports) and AC-051 (a regular user, or an unauthenticated caller, is denied
access to the moderation queue and the removal endpoint).

The API spec (frontend/src/api/openapi.json) defines `GET /admin/moderation/queue`
(200 `ModerationQueueResponse` with `reports`, each a `ModerationReportItem` carrying
`reportId`, `targetType`, `targetId`, `reason`, `reporterUsername`, `status` and
`createdAt`) and `POST /admin/moderation/{target_type}/{target_id}/remove` (200
`ModerationRemoveResponse` with `targetType`, `targetId`, `removed` and
`reportsResolved`; 400 for an unsupported target type; 404 for no such photo or
comment).

Each test builds its own users, photo, comment and report through the documented
endpoints (`POST /auth/signup`, `POST /photos`, `POST /photos/{id}/comments`,
`POST /reports`), following the same approach test_us020_reports.py took for its
story, rather than relying on fixed ids such as P-500 or R-900 from the test cases
that no endpoint lets a test create directly.
"""

import secrets

from fastapi.testclient import TestClient


def _pw() -> str:
    """A password that meets the stated strength rules: upper, lower, digit, special."""
    return "Aa1!" + secrets.token_urlsafe(12)


def _jpeg_bytes(size: int) -> bytes:
    """`size` bytes that start and end like a JPG file."""
    header = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"
    footer = b"\xff\xd9"
    padding = b"\x00" * max(0, size - len(header) - len(footer))
    return header + padding + footer


def _signup_and_token(client: TestClient, *, email: str, username: str) -> str:
    """Sign a new user up and log them in, returning their session token."""
    pw = _pw()
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": email,
            "username": username,
            "password": pw,
            "ageConfirmed": True,
        },
    )
    assert signup_response.status_code == 201, signup_response.text

    login_response = client.post("/auth/login", json={"email": email, "password": pw})
    assert login_response.status_code == 200, login_response.text
    tok: str = login_response.json()["token"]
    return tok


def _upload_photo(
    client: TestClient, headers: dict[str, str], *, filename: str, caption: str
) -> str:
    """Upload a photo as the given caller, and return its id."""
    response = client.post(
        "/photos",
        headers=headers,
        files={"photo": (filename, _jpeg_bytes(2 * 1024 * 1024), "image/jpeg")},
        data={"caption": caption},
    )
    assert response.status_code == 201, response.text
    photo_id: str = response.json()["id"]
    return photo_id


def _add_comment(client: TestClient, headers: dict[str, str], photo_id: str, comment: str) -> str:
    """Add a comment to a photo as the given caller, and return its id."""
    response = client.post(
        f"/photos/{photo_id}/comments",
        headers=headers,
        json={"comment": comment},
    )
    assert response.status_code == 201, response.text
    comment_id: str = response.json()["id"]
    return comment_id


def _report(
    client: TestClient, headers: dict[str, str], target_type: str, target_id: str, reason: str
) -> None:
    response = client.post(
        "/reports",
        headers=headers,
        json={"targetType": target_type, "targetId": target_id, "reason": reason},
    )
    assert response.status_code == 201, response.text


def _reports(queue_response_json: dict) -> list[dict]:
    """The moderation queue's reports."""
    return queue_response_json["reports"]


def test_tc155_admin_lists_the_moderation_queue(
    client: TestClient, admin_client: TestClient
) -> None:
    tag = "tc155"
    liam_username = f"{tag}_liam"
    noah_username = f"{tag}_noah"
    mia_username = f"{tag}_mia"
    olivia_username = f"{tag}_olivia"
    liam_tok = _signup_and_token(
        client, email=f"{liam_username}@example.com", username=liam_username
    )
    noah_tok = _signup_and_token(
        client, email=f"{noah_username}@example.com", username=noah_username
    )
    mia_tok = _signup_and_token(client, email=f"{mia_username}@example.com", username=mia_username)
    olivia_tok = _signup_and_token(
        client, email=f"{olivia_username}@example.com", username=olivia_username
    )
    liam_headers = {"Authorization": f"Bearer {liam_tok}"}
    noah_headers = {"Authorization": f"Bearer {noah_tok}"}
    mia_headers = {"Authorization": f"Bearer {mia_tok}"}
    olivia_headers = {"Authorization": f"Bearer {olivia_tok}"}

    photo_id = _upload_photo(client, liam_headers, filename=f"{tag}-photo.jpg", caption="A photo")
    comment_id = _add_comment(client, mia_headers, photo_id, "A comment")

    _report(client, noah_headers, "photo", photo_id, "Inappropriate")
    _report(client, olivia_headers, "comment", comment_id, "Spam")

    queue_response = admin_client.get("/admin/moderation/queue")
    assert queue_response.status_code == 200, queue_response.text
    reports = _reports(queue_response.json())

    photo_reports = [r for r in reports if r["targetId"] == photo_id]
    assert len(photo_reports) == 1, queue_response.text
    assert photo_reports[0]["targetType"] == "photo"
    assert photo_reports[0]["reason"] == "Inappropriate"

    comment_reports = [r for r in reports if r["targetId"] == comment_id]
    assert len(comment_reports) == 1, queue_response.text
    assert comment_reports[0]["targetType"] == "comment"
    assert comment_reports[0]["reason"] == "Spam"


def test_tc156_admin_opens_a_reported_photo_from_the_queue(
    client: TestClient, admin_client: TestClient
) -> None:
    tag = "tc156"
    liam_username = f"{tag}_liam"
    noah_username = f"{tag}_noah"
    liam_tok = _signup_and_token(
        client, email=f"{liam_username}@example.com", username=liam_username
    )
    noah_tok = _signup_and_token(
        client, email=f"{noah_username}@example.com", username=noah_username
    )
    liam_headers = {"Authorization": f"Bearer {liam_tok}"}
    noah_headers = {"Authorization": f"Bearer {noah_tok}"}

    photo_id = _upload_photo(client, liam_headers, filename=f"{tag}-photo.jpg", caption="Hiking")
    _report(client, noah_headers, "photo", photo_id, "Inappropriate")

    queue_response = admin_client.get("/admin/moderation/queue")
    assert queue_response.status_code == 200, queue_response.text
    reports = _reports(queue_response.json())
    matching = [r for r in reports if r["targetId"] == photo_id]
    assert len(matching) == 1, queue_response.text
    assert matching[0]["targetType"] == "photo"

    detail_response = admin_client.get(f"/photos/{photo_id}")
    assert detail_response.status_code == 200, detail_response.text
    body = detail_response.json()
    assert body["id"] == photo_id
    assert body["caption"] == "Hiking"
    assert "likeCount" in body
    assert "commentCount" in body


def test_tc158_admin_removes_a_reported_photo(client: TestClient, admin_client: TestClient) -> None:
    tag = "tc158"
    liam_username = f"{tag}_liam"
    noah_username = f"{tag}_noah"
    liam_tok = _signup_and_token(
        client, email=f"{liam_username}@example.com", username=liam_username
    )
    noah_tok = _signup_and_token(
        client, email=f"{noah_username}@example.com", username=noah_username
    )
    liam_headers = {"Authorization": f"Bearer {liam_tok}"}
    noah_headers = {"Authorization": f"Bearer {noah_tok}"}

    photo_id = _upload_photo(client, liam_headers, filename=f"{tag}-photo.jpg", caption="Spammy")
    _report(client, noah_headers, "photo", photo_id, "Spam")

    queue_before = admin_client.get("/admin/moderation/queue")
    assert queue_before.status_code == 200, queue_before.text
    assert any(
        r["targetId"] == photo_id and r["status"] == "open" for r in _reports(queue_before.json())
    ), queue_before.text

    remove_response = admin_client.post(f"/admin/moderation/photo/{photo_id}/remove")
    assert remove_response.status_code == 200, remove_response.text
    assert remove_response.json()["removed"] is True

    get_response = client.get(f"/photos/{photo_id}", headers=liam_headers)
    assert get_response.status_code == 404, get_response.text

    queue_after = admin_client.get("/admin/moderation/queue")
    assert queue_after.status_code == 200, queue_after.text
    assert not any(
        r["targetId"] == photo_id and r["status"] == "open" for r in _reports(queue_after.json())
    ), queue_after.text


def test_tc159_admin_removes_a_reported_comment(
    client: TestClient, admin_client: TestClient
) -> None:
    tag = "tc159"
    mia_username = f"{tag}_mia"
    ethan_username = f"{tag}_ethan"
    olivia_username = f"{tag}_olivia"
    mia_tok = _signup_and_token(client, email=f"{mia_username}@example.com", username=mia_username)
    ethan_tok = _signup_and_token(
        client, email=f"{ethan_username}@example.com", username=ethan_username
    )
    olivia_tok = _signup_and_token(
        client, email=f"{olivia_username}@example.com", username=olivia_username
    )
    mia_headers = {"Authorization": f"Bearer {mia_tok}"}
    ethan_headers = {"Authorization": f"Bearer {ethan_tok}"}
    olivia_headers = {"Authorization": f"Bearer {olivia_tok}"}

    photo_id = _upload_photo(client, mia_headers, filename=f"{tag}-photo.jpg", caption="A photo")
    comment_id = _add_comment(client, ethan_headers, photo_id, "Spammy comment")
    _report(client, olivia_headers, "comment", comment_id, "Spam")

    queue_before = admin_client.get("/admin/moderation/queue")
    assert queue_before.status_code == 200, queue_before.text
    assert any(
        r["targetId"] == comment_id and r["status"] == "open" for r in _reports(queue_before.json())
    ), queue_before.text

    remove_response = admin_client.post(f"/admin/moderation/comment/{comment_id}/remove")
    assert remove_response.status_code == 200, remove_response.text
    assert remove_response.json()["removed"] is True

    comments_response = client.get(f"/photos/{photo_id}/comments", headers=mia_headers)
    assert comments_response.status_code == 200, comments_response.text
    comments = comments_response.json()["comments"]
    assert not any(c["id"] == comment_id for c in comments), comments_response.text

    queue_after = admin_client.get("/admin/moderation/queue")
    assert queue_after.status_code == 200, queue_after.text
    assert not any(
        r["targetId"] == comment_id and r["status"] == "open" for r in _reports(queue_after.json())
    ), queue_after.text


def test_tc160_removing_a_non_existent_item_is_rejected(admin_client: TestClient) -> None:
    missing_photo_id = "P-9999"

    remove_response = admin_client.post(f"/admin/moderation/photo/{missing_photo_id}/remove")
    assert remove_response.status_code == 404, remove_response.text


def test_tc162_regular_user_is_denied_access_to_the_moderation_queue(
    auth_client: TestClient,
) -> None:
    queue_response = auth_client.get("/admin/moderation/queue")
    assert queue_response.status_code == 403, queue_response.text


def test_tc163_unauthenticated_request_to_the_moderation_queue_is_denied(
    client: TestClient,
) -> None:
    queue_response = client.get("/admin/moderation/queue")
    assert queue_response.status_code == 401, queue_response.text


def test_tc164_regular_user_is_denied_the_ability_to_remove_reported_content(
    client: TestClient, auth_client: TestClient, admin_client: TestClient
) -> None:
    tag = "tc164"
    liam_username = f"{tag}_liam"
    noah_username = f"{tag}_noah"
    liam_tok = _signup_and_token(
        client, email=f"{liam_username}@example.com", username=liam_username
    )
    noah_tok = _signup_and_token(
        client, email=f"{noah_username}@example.com", username=noah_username
    )
    liam_headers = {"Authorization": f"Bearer {liam_tok}"}
    noah_headers = {"Authorization": f"Bearer {noah_tok}"}

    photo_id = _upload_photo(client, liam_headers, filename=f"{tag}-photo.jpg", caption="A photo")
    _report(client, noah_headers, "photo", photo_id, "Spam")

    remove_response = auth_client.post(f"/admin/moderation/photo/{photo_id}/remove")
    assert remove_response.status_code == 403, remove_response.text

    get_response = client.get(f"/photos/{photo_id}", headers=liam_headers)
    assert get_response.status_code == 200, get_response.text

    queue_response = admin_client.get("/admin/moderation/queue")
    assert queue_response.status_code == 200, queue_response.text
    assert any(
        r["targetId"] == photo_id and r["status"] == "open" for r in _reports(queue_response.json())
    ), queue_response.text
