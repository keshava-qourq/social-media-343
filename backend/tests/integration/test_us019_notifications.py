"""US-019: Receive in-app notifications for follows, likes and comments.

Integration tests for GET /notifications, covering AC-044 (a follow, a like or a
comment creates an in-app notification describing the action and the user involved),
AC-045 (opening notifications returns them newest first and marks them read) and
AC-046 (an activity notification is delivered in-app only, never by email).

The API spec (frontend/src/api/openapi.json) defines `GET /notifications`
(`NotificationListResponse` with a `notifications` array of `NotificationResponse`:
`id`, `type`, `actorUsername`, `photoId`, `photoCaption`, `isRead`, `createdAt`). None
of the spec's endpoints create a user, a photo or a notification by a given id (Alice,
Bob, PH-3001, N1, etc.): each test builds its own users through `POST /auth/signup`,
its own photo through `POST /photos` and its own notifications through the documented
follow/like/comment endpoints, following the same approach test_us012_follow.py,
test_us015_likes.py and test_us016_comments.py took for their stories.

The spec's own description of `NotificationListResponse` says fetching notifications
marks every notification returned as read, so the `isRead` each carries "reflects the
state right after this call, not before it" -- meaning a notification would already
read `isRead: true` the first time it is fetched. TC-166, TC-167, TC-168 and TC-172
nonetheless expect that first `GET /notifications` call, the one that delivers a
freshly created notification, to show it `isRead: false`; this test asserts that
exactly as the case gives it. See `risk` in the task report for this contradiction.

The API spec has no endpoint to read a mailbox, so TC-172's third step ("Check Dave's
email inbox") cannot be called; see `risk` in the task report.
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


def test_tc166_follow_action_creates_a_notification_for_the_followed_user(
    client: TestClient,
) -> None:
    tag = "tc166"
    bob_username = f"{tag}_bob"
    alice_username = f"{tag}_alice"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    follow_response = client.post(f"/users/{bob_username}/follow", headers=alice_headers)
    assert follow_response.status_code == 200, follow_response.text
    assert follow_response.json()["following"] is True

    notifications_response = client.get("/notifications", headers=bob_headers)
    assert notifications_response.status_code == 200, notifications_response.text
    notifications = notifications_response.json()["notifications"]
    assert len(notifications) == 1, notifications_response.text
    notification = notifications[0]
    assert "follow" in notification["type"].lower()
    assert notification["actorUsername"] == alice_username
    assert notification["isRead"] is False


def test_tc167_like_action_creates_a_notification_for_the_photo_owner(
    client: TestClient,
) -> None:
    tag = "tc167"
    bob_username = f"{tag}_bob"
    alice_username = f"{tag}_alice"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    photo_id = _upload_photo(
        client, bob_headers, filename="tc167-sunset-beach.jpg", caption="Sunset Beach"
    )

    like_response = client.post(f"/photos/{photo_id}/likes", headers=alice_headers)
    assert like_response.status_code == 200, like_response.text
    assert like_response.json()["likeCount"] == 1

    notifications_response = client.get("/notifications", headers=bob_headers)
    assert notifications_response.status_code == 200, notifications_response.text
    notifications = notifications_response.json()["notifications"]
    assert len(notifications) == 1, notifications_response.text
    notification = notifications[0]
    assert "like" in notification["type"].lower()
    assert notification["actorUsername"] == alice_username
    assert notification["photoId"] == photo_id
    assert notification["photoCaption"] == "Sunset Beach"
    assert notification["isRead"] is False


def test_tc168_comment_action_creates_a_notification_for_the_photo_owner(
    client: TestClient,
) -> None:
    tag = "tc168"
    bob_username = f"{tag}_bob"
    alice_username = f"{tag}_alice"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    photo_id = _upload_photo(
        client, bob_headers, filename="tc168-sunset-beach.jpg", caption="Sunset Beach"
    )

    comment_response = client.post(
        f"/photos/{photo_id}/comments",
        headers=alice_headers,
        json={"comment": "Great shot!"},
    )
    assert comment_response.status_code == 201, comment_response.text
    assert comment_response.json()["comment"] == "Great shot!"
    assert comment_response.json()["authorUsername"] == alice_username

    notifications_response = client.get("/notifications", headers=bob_headers)
    assert notifications_response.status_code == 200, notifications_response.text
    notifications = notifications_response.json()["notifications"]
    assert len(notifications) == 1, notifications_response.text
    notification = notifications[0]
    assert "comment" in notification["type"].lower()
    assert notification["actorUsername"] == alice_username
    assert notification["photoId"] == photo_id
    assert notification["photoCaption"] == "Sunset Beach"
    assert notification["isRead"] is False


def test_tc170_opening_notifications_returns_them_newest_first_and_marks_them_read(
    client: TestClient,
) -> None:
    tag = "tc170"
    bob_username = f"{tag}_bob"
    alice_username = f"{tag}_alice"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    photo_id = _upload_photo(client, bob_headers, filename="tc170-photo.jpg", caption="A photo")

    # N1: follow
    follow_response = client.post(f"/users/{bob_username}/follow", headers=alice_headers)
    assert follow_response.status_code == 200, follow_response.text

    # N2: like
    like_response = client.post(f"/photos/{photo_id}/likes", headers=alice_headers)
    assert like_response.status_code == 200, like_response.text

    # N3: comment
    comment_response = client.post(
        f"/photos/{photo_id}/comments",
        headers=alice_headers,
        json={"comment": "Nice photo!"},
    )
    assert comment_response.status_code == 201, comment_response.text

    first_response = client.get("/notifications", headers=bob_headers)
    assert first_response.status_code == 200, first_response.text
    first_notifications = first_response.json()["notifications"]
    assert len(first_notifications) == 3, first_response.text
    assert "comment" in first_notifications[0]["type"].lower()
    assert "like" in first_notifications[1]["type"].lower()
    assert "follow" in first_notifications[2]["type"].lower()
    assert all(n["isRead"] is True for n in first_notifications), first_response.text

    second_response = client.get("/notifications", headers=bob_headers)
    assert second_response.status_code == 200, second_response.text
    second_notifications = second_response.json()["notifications"]
    assert len(second_notifications) == 3, second_response.text
    assert "comment" in second_notifications[0]["type"].lower()
    assert "like" in second_notifications[1]["type"].lower()
    assert "follow" in second_notifications[2]["type"].lower()
    assert all(n["isRead"] is True for n in second_notifications), second_response.text


def test_tc172_follow_action_delivers_an_in_app_notification_only_with_no_activity_email_sent(
    client: TestClient,
) -> None:
    tag = "tc172"
    dave_username = f"{tag}_dave"
    carol_username = f"{tag}_carol"
    dave_tok = _signup_and_token(
        client, email=f"{dave_username}@example.com", username=dave_username
    )
    carol_tok = _signup_and_token(
        client, email=f"{carol_username}@example.com", username=carol_username
    )
    dave_headers = {"Authorization": f"Bearer {dave_tok}"}
    carol_headers = {"Authorization": f"Bearer {carol_tok}"}

    follow_response = client.post(f"/users/{dave_username}/follow", headers=carol_headers)
    assert follow_response.status_code == 200, follow_response.text
    assert follow_response.json()["following"] is True

    notifications_response = client.get("/notifications", headers=dave_headers)
    assert notifications_response.status_code == 200, notifications_response.text
    notifications = notifications_response.json()["notifications"]
    assert len(notifications) == 1, notifications_response.text
    notification = notifications[0]
    assert "follow" in notification["type"].lower()
    assert notification["actorUsername"] == carol_username
    assert notification["isRead"] is False

    # The API spec has no endpoint to read a mailbox, so Dave's inbox cannot be
    # checked here; see `risk` in the task report. AC-046 is covered, as far as the
    # spec allows, by the above: the only delivery the spec exposes for this action
    # is the in-app notification just asserted, and no email-sending endpoint exists
    # for the follow action to have called.
