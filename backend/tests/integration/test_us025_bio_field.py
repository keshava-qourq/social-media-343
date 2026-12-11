"""US-025: Fix input focus loss on the edit-profile bio field.

Integration tests for PATCH /me/profile and GET /auth/me, covering AC-060 (a full
multi-word bio is saved and returned exactly as submitted) and AC-061 (an in-place
edit of only part of the bio preserves the rest exactly).

The spec exposes no `GET /me`; the endpoint that returns the caller's current profile
is `GET /auth/me` (operationId `me_auth_me_get`), so these tests call that endpoint
wherever the cases say "Call GET /me". Neither case tests typing or keyboard focus
behaviour: that is covered by the e2e cases for this criterion, as the cases themselves
state.
"""

from fastapi.testclient import TestClient


def test_tc174_save_a_multi_word_bio_exactly_as_submitted(auth_client: TestClient) -> None:
    bio = "Photographer based in Lisbon traveling full time exploring new cities"

    patch_response = auth_client.patch("/me/profile", json={"bio": bio})

    assert patch_response.status_code == 200, patch_response.text
    assert patch_response.json()["bio"] == bio

    get_response = auth_client.get("/auth/me")

    assert get_response.status_code == 200, get_response.text
    assert get_response.json()["bio"] == bio


def test_tc177_a_precise_in_place_edit_updates_only_the_changed_part_of_the_bio(
    auth_client: TestClient,
) -> None:
    original_bio = "I love travel and food"
    edited_bio = "I love travel cheap trips and food"

    setup_response = auth_client.patch("/me/profile", json={"bio": original_bio})
    assert setup_response.status_code == 200, setup_response.text

    get_response = auth_client.get("/auth/me")
    assert get_response.status_code == 200, get_response.text
    assert get_response.json()["bio"] == original_bio

    patch_response = auth_client.patch("/me/profile", json={"bio": edited_bio})

    assert patch_response.status_code == 200, patch_response.text
    body = patch_response.json()
    assert body["bio"] == edited_bio
    assert body["bio"].startswith("I love travel")
    assert body["bio"].endswith("and food")

    final_get_response = auth_client.get("/auth/me")

    assert final_get_response.status_code == 200, final_get_response.text
    assert final_get_response.json()["bio"] == edited_bio
