"""`progress-bot serve`: the Progress Hub web app's API, plus its built front end.

Local only by default (127.0.0.1). "Ask the Hub" streams answers from a local
model through Ollama (MiMo by default); the contributor files are sent to that
model, so point it only at a model the Guild is happy to share them with.
"""

from __future__ import annotations

import json
import mimetypes
import os
import sys
from collections.abc import Iterator, Mapping
from dataclasses import dataclass
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, unquote, urlparse

import httpx

from progress_bot.analysis import analyse
from progress_bot.hub import Hub, HubSettings
from progress_bot.summarize import ReportContext, weekly_report
from progress_bot.weeks import Week

DEFAULT_MODEL = "mimo-v2.6"
DEFAULT_OLLAMA = "http://localhost:11434"
# Ollama loads models with a 4k context unless asked; a cohort's facts need more.
DEFAULT_NUM_CTX = 16384
STATIC_DIR = Path(__file__).resolve().parents[2] / "hub" / "dist"

SYSTEM_PROMPT = """\
You are Progress Hub, the assistant mentors use in OSGuild's Genesis pathway, a six-week
open-source programme whose participants are called Spartans. The person asking you is a
mentor (a Sentinel), never a Spartan, so talk about Spartans in the third person. You answer
only from the contributor facts below, which come from each Spartan's own Markdown files.

Rules:
- Ground every claim in the facts. If something is not in them, say you can't tell.
- Name people as **Full Name** and point to evidence like (line 21) or a PR link when you have it.
- Flags point mentors at people who may need help. They are not scores: never grade, rank or
  criticise anyone, and keep a warm, practical tone.
- Use the computed Summary for any counts; never recount or estimate numbers yourself.
- Be brief and concrete. Prefer short sections with `###` headings and bullet lists; avoid
  tables unless asked.
- When asked for a note or message to a Spartan, write it in the mentor's voice, 2-4 friendly
  sentences, with one concrete offer (a time, a pairing, two issues to pick from).

Contributor facts:
"""


def normalise_host(host: str) -> str:
    host = host.strip().rstrip("/")
    if not host.startswith(("http://", "https://")):
        host = "http://" + host
    return host.replace("://0.0.0.0", "://127.0.0.1")


@dataclass(frozen=True)
class ModelSettings:
    host: str = DEFAULT_OLLAMA
    model: str = DEFAULT_MODEL
    num_ctx: int = DEFAULT_NUM_CTX

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> ModelSettings:
        return cls(
            host=normalise_host(env.get("OLLAMA_HOST") or DEFAULT_OLLAMA),
            model=env.get("HUB_MODEL") or DEFAULT_MODEL,
            num_ctx=int(env.get("HUB_NUM_CTX") or DEFAULT_NUM_CTX),
        )


class Model:
    """A thin client for Ollama's native chat API, which lets us switch thinking on or off."""

    def __init__(self, settings: ModelSettings, transport: httpx.BaseTransport | None = None):
        self.settings = settings
        self.http = httpx.Client(
            base_url=settings.host, timeout=httpx.Timeout(300, connect=3), transport=transport
        )

    def status(self) -> dict[str, Any]:
        info: dict[str, Any] = {
            "host": self.settings.host,
            "model": self.settings.model,
            "reachable": False,
            "installed": False,
            "models": [],
        }
        try:
            resp = self.http.get("/api/tags", timeout=3)
            resp.raise_for_status()
        except httpx.HTTPError as exc:
            info["error"] = f"Ollama not reachable at {self.settings.host}: {exc}"
            return info
        models = resp.json().get("models", [])
        names = [m.get("name", "") for m in models]
        info["reachable"] = True
        info["models"] = names
        want = self.settings.model
        match = next((m for m in models if m.get("name") in (want, f"{want}:latest")), None)
        info["installed"] = match is not None
        if match:
            info["capabilities"] = match.get("capabilities", [])
            details = match.get("details", {})
            info["quantization"] = details.get("quantization_level")
            info["runner"] = details.get("runner")
        else:
            info["error"] = f"Model {want} is not installed. Run: ollama pull {want}"
        return info

    def stream(self, messages: list[dict[str, str]], think: bool) -> Iterator[dict[str, Any]]:
        """Yield {"t": "think"|"text"|"done"|"error", ...} events."""
        body = {
            "model": self.settings.model,
            "messages": messages,
            "stream": True,
            "think": think,
            "options": {"temperature": 0.3, "num_ctx": self.settings.num_ctx},
        }
        try:
            with self.http.stream("POST", "/api/chat", json=body) as resp:
                if resp.status_code != 200:
                    resp.read()
                    yield {"t": "error", "v": f"Ollama returned {resp.status_code}: {resp.text}"}
                    return
                for line in resp.iter_lines():
                    if not line.strip():
                        continue
                    chunk = json.loads(line)
                    if chunk.get("error"):
                        yield {"t": "error", "v": chunk["error"]}
                        return
                    msg = chunk.get("message") or {}
                    if msg.get("thinking"):
                        yield {"t": "think", "v": msg["thinking"]}
                    if msg.get("content"):
                        yield {"t": "text", "v": msg["content"]}
                    if chunk.get("done"):
                        yield {
                            "t": "done",
                            "tokens": chunk.get("eval_count"),
                            "ms": round((chunk.get("total_duration") or 0) / 1e6),
                        }
                        return
        except httpx.HTTPError as exc:
            yield {"t": "error", "v": f"Could not reach {self.settings.model} via Ollama: {exc}"}


class HubServer(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, addr: tuple[str, int], hub: Hub, model: Model, static: Path | None):
        super().__init__(addr, Handler)
        self.hub = hub
        self.model = model
        self.static = static


class Handler(BaseHTTPRequestHandler):
    server: HubServer  # pyright: ignore[reportIncompatibleVariableOverride]
    server_version = "ProgressHub/0.1"

    def log_message(self, format: str, *args: Any) -> None:
        sys.stderr.write(f"{self.address_string()} {format % args}\n")

    # --- helpers ----------------------------------------------------------------

    def _json(self, data: Any, status: int = 200) -> None:
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _error(self, status: int, message: str) -> None:
        self._json({"error": message}, status)

    def _body(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length") or 0)
        if not length:
            return {}
        data = json.loads(self.rfile.read(min(length, 1_000_000)))
        return data if isinstance(data, dict) else {}

    def _week(self, query: dict[str, list[str]]) -> Week:
        return self.server.hub.week_or_default((query.get("week") or [None])[0])

    # --- routes -------------------------------------------------------------------

    def do_GET(self) -> None:
        url = urlparse(self.path)
        query = parse_qs(url.query)
        parts = [unquote(p) for p in url.path.strip("/").split("/") if p]
        hub = self.server.hub
        try:
            if parts[:1] != ["api"]:
                return self._static(url.path)
            match parts[1:]:
                case ["meta"]:
                    return self._json(hub.meta())
                case ["cohort"]:
                    return self._json(hub.cohort(self._week(query)))
                case ["asks"]:
                    return self._json(hub.asks(self._week(query)))
                case ["spartans", login]:
                    return self._json(hub.spartan(login, self._week(query)))
                case ["reports"]:
                    return self._json(hub.reports())
                case ["reports", kind, name]:
                    return self._json({"markdown": hub.report(kind, name)})
                case ["model"]:
                    return self._json(self.server.model.status())
                case _:
                    return self._error(404, "not found")
        except KeyError as exc:
            return self._error(404, f"not found: {exc}")
        except ValueError as exc:
            return self._error(400, str(exc))

    def do_POST(self) -> None:
        url = urlparse(self.path)
        try:
            body = self._body()
            match url.path.rstrip("/"):
                case "/api/ask":
                    return self._ask(body)
                case "/api/reports/weekly":
                    return self._write_weekly(body)
                case _:
                    return self._error(404, "not found")
        except (ValueError, json.JSONDecodeError) as exc:
            return self._error(400, str(exc))

    def _ask(self, body: dict[str, Any]) -> None:
        hub = self.server.hub
        week = hub.week_or_default(body.get("week"))
        login = body.get("login") or None
        if login and hub.find(login) is None:
            return self._error(404, f"no contributor {login}")
        question = str(body.get("question") or "").strip()
        if not question:
            return self._error(400, "question is empty")
        history = [
            {"role": m["role"], "content": str(m["content"])}
            for m in body.get("history") or []
            if isinstance(m, dict) and m.get("role") in ("user", "assistant")
        ][-8:]
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT + hub.facts(week, login)},
            *history,
            {"role": "user", "content": question},
        ]
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()
        sources = [r["login"] for r in hub.cohort(week)["rows"] if not login or r["login"] == login]
        self._emit(
            {
                "t": "meta",
                "model": self.server.model.settings.model,
                "week": week.label,
                "sources": sources,
            }
        )
        for event in self.server.model.stream(messages, bool(body.get("think"))):
            if not self._emit(event):
                return

    def _emit(self, event: dict[str, Any]) -> bool:
        try:
            self.wfile.write((json.dumps(event, ensure_ascii=False) + "\n").encode())
            self.wfile.flush()
            return True
        except (BrokenPipeError, ConnectionResetError):
            return False  # the reader went away (Stop button)

    def _write_weekly(self, body: dict[str, Any]) -> None:
        hub = self.server.hub
        week = hub.week_or_default(body.get("week"))
        results = [analyse(c, week) for c in hub.roster()]
        text = weekly_report(results, week, ReportContext(hub.today, github=False, llm=False))
        out = hub.s.root / "reports" / "weekly" / f"{week.label}.md"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text, encoding="utf-8")
        self._json({"path": hub.rel(out), "name": week.label, "markdown": text})

    def _static(self, path: str) -> None:
        root = self.server.static
        if root is None or not root.is_dir():
            return self._error(404, "front end not built: run `pnpm build` in hub/")
        target = (root / path.lstrip("/")).resolve()
        if not target.is_relative_to(root.resolve()) or not target.is_file():
            target = root / "index.html"  # single-page app routes
        data = target.read_bytes()
        self.send_response(200)
        ctype = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def serve(
    root: Path,
    *,
    host: str = "127.0.0.1",
    port: int = 8787,
    cohort: str = "Genesis · Cohort 01",
    start: date | None = None,
    today: date | None = None,
    model: ModelSettings | None = None,
    static: Path | None = STATIC_DIR,
) -> int:
    hub = Hub(HubSettings(root=root, cohort=cohort, start=start, today=today))
    settings = model or ModelSettings.from_env(os.environ)
    server = HubServer((host, port), hub, Model(settings), static)
    print(f"Progress Hub on http://{host}:{port}  (files: {root.resolve()})", file=sys.stderr)
    print(f"Ask the Hub uses {settings.model} via Ollama at {settings.host}", file=sys.stderr)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0
