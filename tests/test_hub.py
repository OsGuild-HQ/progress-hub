import json
import threading
from collections.abc import Iterator
from datetime import date
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import httpx
import pytest

from progress_bot.hub import Hub, HubSettings
from progress_bot.server import HubServer, Model, ModelSettings, normalise_host
from progress_bot.weeks import Week

W48 = Week.parse("2026-W48")


def hub(repo: Path, **kw: object) -> Hub:
    return Hub(HubSettings(root=repo, today=date(2026, 11, 30), **kw))  # type: ignore[arg-type]


def test_cohort_statuses(repo: Path) -> None:
    data = hub(repo).cohort(W48)
    status = {r["login"]: r["status"] for r in data["rows"]}
    assert status == {"alice": "help", "bob": "stalled", "carol": "inactive", "sam-sentinel": "ok"}
    # Stalled first, then help, so the people who need a mentor are on top.
    assert [r["login"] for r in data["rows"]][:2] == ["bob", "alice"]
    assert data["stats"] == {
        "total": 3,
        "ok": 1,
        "help": 1,
        "stalled": 1,
        "asks": 1,
        "blocked": 1,
        "reported": 2,
    }
    alice = next(r for r in data["rows"] if r["login"] == "alice")
    assert alice["quote"] == "Waiting for CI to be fixed upstream"
    assert alice["support"] == ["A review from someone who knows the wallet module"]


def test_spartan_highlights_point_at_the_right_lines(repo: Path) -> None:
    s = hub(repo).spartan("ALICE", W48)  # logins are case-insensitive
    lines = s["file"]["lines"]
    marks = {int(n): kind for n, kind in s["file"]["highlight"].items()}
    assert {lines[n - 1].lstrip("- ") for n in marks} == {
        "Waiting for CI to be fixed upstream",
        "A review from someone who knows the wallet module",
    }
    assert sorted(marks.values()) == ["ask", "blocker"]
    start, end = s["file"]["weekRange"]
    assert lines[start - 1] == "## Week of 2026-11-23"
    assert start < min(marks) and max(marks) <= end
    assert [h["week"] for h in s["history"]][:1] == ["2026-W48"]


def test_pathway_and_rhythm_respect_the_start(repo: Path) -> None:
    h = hub(repo, start=date(2026, 11, 16))
    s = h.spartan("alice", W48)
    assert [p["state"] for p in s["pathway"]][:3] == ["done", "now-help", "next"]
    assert s["pathwayLabel"] == "Week 2: Read"
    # Weeks before the pathway began are never "stalled".
    assert {c["state"] for c in s["rhythm"] if c["monday"] < "2026-11-16"} == {"inactive"}


def test_facts_scope_to_one_person(repo: Path) -> None:
    facts = hub(repo).facts(W48, "alice")
    assert "@alice" in facts and "@bob" not in facts
    assert "Waiting for CI to be fixed upstream" in facts


def test_normalise_host() -> None:
    assert normalise_host("0.0.0.0:11434") == "http://127.0.0.1:11434"
    assert normalise_host("http://box:11434/") == "http://box:11434"


# --- the HTTP server, with a fake Ollama -----------------------------------------


def fake_ollama(request: httpx.Request) -> httpx.Response:
    if request.url.path == "/api/tags":
        return httpx.Response(200, json={"models": [{"name": "mimo-v2.6:latest"}]})
    body = json.loads(request.content)
    assert body["model"] == "mimo-v2.6" and body["stream"] is True
    assert body["options"]["num_ctx"] >= 8192  # Ollama's 4k default truncates the facts
    assert "Waiting for CI" in body["messages"][0]["content"]
    chunks = [
        {"message": {"thinking": "hmm"}},
        {"message": {"content": "Alice is "}},
        {"message": {"content": "blocked."}},
        {"done": True, "eval_count": 3, "total_duration": 2_000_000},
    ]
    return httpx.Response(200, text="\n".join(json.dumps(c) for c in chunks))


@pytest.fixture
def server(repo: Path) -> Iterator[str]:
    model = Model(ModelSettings(), transport=httpx.MockTransport(fake_ollama))
    srv = HubServer(("127.0.0.1", 0), hub(repo), model, static=None)
    thread = threading.Thread(target=srv.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{srv.server_address[1]}"
    srv.shutdown()
    srv.server_close()


def call(url: str, body: dict[str, object] | None = None) -> tuple[int, bytes]:
    data = json.dumps(body).encode() if body is not None else None
    req = Request(url, data=data, headers={"Content-Type": "application/json"})
    try:
        with urlopen(req, timeout=5) as resp:
            return resp.status, resp.read()
    except HTTPError as err:
        return err.code, err.read()


def test_server_routes(server: str, repo: Path) -> None:
    status, body = call(f"{server}/api/meta")
    assert status == 200 and json.loads(body)["defaultWeek"] == "2026-W48"
    status, body = call(f"{server}/api/cohort?week=2026-W48")
    assert json.loads(body)["stats"]["stalled"] == 1
    assert call(f"{server}/api/spartans/nobody")[0] == 404
    assert call(f"{server}/api/cohort?week=nope")[0] == 400
    assert call(f"{server}/api/reports/weekly/..%2F..%2Fsecret")[0] == 404
    assert json.loads(call(f"{server}/api/model")[1])["installed"] is True

    status, body = call(f"{server}/api/reports/weekly", {"week": "2026-W48"})
    assert status == 200
    assert (repo / "reports/weekly/2026-W48.md").read_text() == json.loads(body)["markdown"]
    assert json.loads(call(f"{server}/api/reports")[1])[0]["name"] == "2026-W48"


def test_ask_streams_events(server: str) -> None:
    status, body = call(
        f"{server}/api/ask", {"question": "How is Alice?", "login": "alice", "think": True}
    )
    events = [json.loads(line) for line in body.decode().splitlines()]
    assert status == 200
    assert events[0] == {
        "t": "meta",
        "model": "mimo-v2.6",
        "week": "2026-W48",
        "sources": ["alice"],
    }
    assert "".join(e["v"] for e in events if e["t"] == "text") == "Alice is blocked."
    assert [e["t"] for e in events[1:]] == ["think", "text", "text", "done"]
    assert call(f"{server}/api/ask", {"question": "  "})[0] == 400
    assert call(f"{server}/api/ask", {"question": "hi", "login": "nobody"})[0] == 404
