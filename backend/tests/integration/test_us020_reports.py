"""US-020: Report a photo or comment.

Integration tests for POST /reports, covering AC-047 (submitting a report, optionally
with a reason, records it and adds it to the admin moderation queue) and AC-048
(reporting the same item again tells the caller it is already reported, without
creating a duplicate).

The API spec (frontend/src/api/openapi.json) defines `POST /reports` (`ReportRequest`
with `targetType`, `targetId` and an optional `reason`; 201 `ReportResponse`; 400 for an
unsupported `targetType`; 404 for no such photo or comment; 409 `already_reported` for a
repeat report). It does not define `GET /admin/moderation/queue`, which TC-138, TC-139,
TC-140, TC-143, TC-144 and TC-145 call to check the queue's contents: these tests call it
exactly as the cases describe, guessing the shape of its list (`reports`, each with
`targetId` and `reason`) from `ReportResponse`'s own fields. See `risk` in the task
report: a mismatch here is a finding about the implementation or the spec, not about the
test case.

Each test builds its own users, photo and comment through the documented endpoints,
following the same approach test_us016_comments.py took for its story.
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


def _queue_targets(queue_response_json: dict) -> list[dict]:
    """The moderation queue's reports, however the body names the list field."""
    for key in ("reports", "queue", "items"):
        if key in queue_response_json:
            return queue_response_json[key]
    return queue_response_json


def test_tc138_report_a_photo_with_a_reason_is_recorded_and_queued(
    client: TestClient, auth_client: TestClient, admin_client: TestClient
) -> None:
    tag = "tc138"
    bob_username = f"{tag}_bob"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}

    photo_id = _upload_photo(
        client, bob_headers, filename="tc138-photo.jpg", caption="Beach sunset"
    )

    report_response = auth_client.post(
        "/reports",
        json={"targetType": "photo", "targetId": photo_id, "reason": "Inappropriate nudity"},
    )
    assert report_response.status_code == 201, report_response.text

    queue_response = admin_client.get("/admin/moderation/queue")
    assert queue_response.status_code == 200, queue_response.text
    targets = _queue_targets(queue_response.json())
    matching = [r for r in targets if r.get("targetId") == photo_id]
    assert len(matching) == 1, queue_response.text
    assert matching[0]["reason"] == "Inappropriate nudity"


def test_tc139_report_a_photo_without_a_reason_is_recorded_and_queued(
    client: TestClient, auth_client: TestClient, admin_client: TestClient
) -> None:
    tag = "tc139"
    bob_username = f"{tag}_bob"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}

    photo_id = _upload_photo(client, bob_headers, filename="tc139-photo.jpg", caption="City lights")

    report_response = auth_client.post(
        "/reports",
        json={"targetType": "photo", "targetId": photo_id},
    )
    assert report_response.status_code == 201, report_response.text

    queue_response = admin_client.get("/admin/moderation/queue")
    assert queue_response.status_code == 200, queue_response.text
    targets = _queue_targets(queue_response.json())
    matching = [r for r in targets if r.get("targetId") == photo_id]
    assert len(matching) == 1, queue_response.text
    assert not matching[0].get("reason"), queue_response.text


def test_tc140_report_a_comment_with_a_reason_is_recorded_and_queued(
    client: TestClient, auth_client: TestClient, admin_client: TestClient
) -> None:
    tag = "tc140"
    bob_username = f"{tag}_bob"
    dave_username = f"{tag}_dave"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    dave_tok = _signup_and_token(
        client, email=f"{dave_username}@example.com", username=dave_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    dave_headers = {"Authorization": f"Bearer {dave_tok}"}

    photo_id = _upload_photo(
        client, bob_headers, filename="tc140-photo.jpg", caption="Beach sunset"
    )
    comment_id = _add_comment(client, dave_headers, photo_id, "Great shot!")

    report_response = auth_client.post(
        "/reports",
        json={"targetType": "comment", "targetId": comment_id, "reason": "Harassment"},
    )
    assert report_response.status_code == 201, report_response.text

    queue_response = admin_client.get("/admin/moderation/queue")
    assert queue_response.status_code == 200, queue_response.text
    targets = _queue_targets(queue_response.json())
    matching = [r for r in targets if r.get("targetId") == comment_id]
    assert len(matching) == 1, queue_response.text
    assert matching[0]["reason"] == "Harassment"


def test_tc143_reporting_without_a_valid_session_token_is_rejected(
    client: TestClient, admin_client: TestClient
) -> None:
    tag = "tc143"
    bob_username = f"{tag}_bob"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}

    photo_id = _upload_photo(
        client, bob_headers, filename="tc143-photo.jpg", caption="Sunset over the hills"
    )

    report_response = client.post(
        "/reports",
        json={"targetType": "photo", "targetId": photo_id, "reason": "Spam"},
    )
    assert report_response.status_code == 401, report_response.text

    queue_response = admin_client.get("/admin/moderation/queue")
    assert queue_response.status_code == 200, queue_response.text
    targets = _queue_targets(queue_response.json())
    assert not any(r.get("targetId") == photo_id for r in targets), queue_response.text


def test_tc144_reporting_a_photo_that_does_not_exist_is_rejected(
    auth_client: TestClient, admin_client: TestClient
) -> None:
    missing_photo_id = "P-9999"

    report_response = auth_client.post(
        "/reports",
        json={"targetType": "photo", "targetId": missing_photo_id, "reason": "Spam"},
    )
    assert report_response.status_code == 404, report_response.text

    queue_response = admin_client.get("/admin/moderation/queue")
    assert queue_response.status_code == 200, queue_response.text
    targets = _queue_targets(queue_response.json())
    assert not any(r.get("targetId") == missing_photo_id for r in targets), queue_response.text


def test_tc145_reporting_with_an_unsupported_target_type_is_rejected(
    client: TestClient, auth_client: TestClient, admin_client: TestClient
) -> None:
    tag = "tc145"
    bob_username = f"{tag}_bob"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    bob_id = client.get("/auth/me", headers=bob_headers).json()["id"]

    report_response = auth_client.post(
        "/reports",
        json={
            "targetType": "user",
            "targetId": bob_id,
            "reason": "I do not like this user",
        },
    )
    assert report_response.status_code == 400, report_response.text

    queue_response = admin_client.get("/admin/moderation/queue")
    assert queue_response.status_code == 200, queue_response.text
    targets = _queue_targets(queue_response.json())
    assert not any(r.get("targetId") == bob_id for r in targets), queue_response.text


def test_tc146_reporting_the_same_photo_twice_is_rejected_as_a_duplicate(
    client: TestClient, auth_client: TestClient
) -> None:
    tag = "tc146"
    bob_username = f"{tag}_bob"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}

    photo_id = _upload_photo(
        client, bob_headers, filename="tc146-photo.jpg", caption="Mountain view"
    )

    first_response = auth_client.post(
        "/reports",
        json={"targetType": "photo", "targetId": photo_id, "reason": "Spam"},
    )
    assert first_response.status_code == 201, first_response.text

    second_response = auth_client.post(
        "/reports",
        json={"targetType": "photo", "targetId": photo_id, "reason": "Spam again"},
    )
    assert second_response.status_code == 409, second_response.text
    message = second_response.text.lower()
    assert "already_reported" in message or "already reported" in message, second_response.text
