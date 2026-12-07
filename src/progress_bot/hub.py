"""Data for the Progress Hub web app, built from the same parser and analysis as the reports.

Everything is read fresh from the contributor files on each call, so the Hub
always shows what is in the repo right now. `server.py` serves it over HTTP.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Any

from progress_bot.analysis import (
    BLOCKED,
    MISSING,
    NO_PLAN,
    QUIET,
    REPEATED_BLOCKER,
    SUPPORT,
    ContributorWeek,
    analyse,
)
from progress_bot.llm import week_facts
from progress_bot.models import Contributor, MonthFile, WeekEntry
from progress_bot.parser import load_roster
from progress_bot.weeks import Week

# The Genesis pathway: six weeks, one stage each.
PATHWAY = ("Set up", "Read", "Claim", "Build", "Review", "Merge")

STALLED_FLAGS = {MISSING, QUIET}
HELP_FLAGS = {BLOCKED, REPEATED_BLOCKER, SUPPORT, NO_PLAN}
RHYTHM_WEEKS = 8

_REPORT_RE = re.compile(r"^\d{4}-(W\d{2}|\d{2})$")


def status_of(cw: ContributorWeek) -> str:
    """ok | help | stalled | inactive: the status chip a mentor sees."""
    if not cw.expected:
        return "inactive"
    if STALLED_FLAGS & set(cw.flags):
        return "stalled"
    if HELP_FLAGS & set(cw.flags):
        return "help"
    return "ok"


def initials(name: str) -> str:
    parts = [p for p in re.split(r"[\s_-]+", name) if p]
    return "".join(p[0] for p in parts[:2]).upper() or "?"


def _item_lines(lines: list[str], start: int, items: list[str]) -> list[int]:
    """Best-effort 1-based line numbers of bullet items after `start` (a heading line)."""
    out: list[int] = []
    pos = start
    for item in items:
        needle = " ".join(item.split())[:40]
        found = 0
        for n in range(pos, len(lines)):
            text = " ".join(lines[n].lstrip("-*+ ").split())
            if needle and text.startswith(needle):
                found = n + 1
                pos = n + 1
                break
        out.append(found)
    return out


def _week_end_line(month: MonthFile, entry: WeekEntry, total: int) -> int:
    later = [w.line for w in month.weeks if w.line > entry.line]
    return (min(later) - 1) if later else total


@dataclass
class HubSettings:
    root: Path
    cohort: str = "Genesis · Cohort 01"
    start: date | None = None  # Monday of pathway week 1
    today: date | None = None


class Hub:
    def __init__(self, settings: HubSettings) -> None:
        self.s = settings

    # --- basics -------------------------------------------------------------

    @property
    def today(self) -> date:
        return self.s.today or date.today()

    def roster(self) -> list[Contributor]:
        roster, _ = load_roster(self.s.root)
        return roster

    def spartans(self, roster: list[Contributor]) -> list[Contributor]:
        """Everyone who reports: Sentinels without month files are mentors only."""
        return [c for c in roster if c.profile.level != "sentinel" or c.months]

    def names(self, roster: list[Contributor]) -> dict[str, str]:
        return {c.login.lower(): c.profile.name for c in roster}

    def default_week(self) -> Week:
        """The last finished week: what the Monday summary covers."""
        return Week.containing(self.today).previous()

    def week_or_default(self, text: str | None) -> Week:
        return Week.parse(text) if text else self.default_week()

    def pathway_week(self, week: Week) -> int | None:
        if self.s.start is None:
            return None
        return (week.monday - self.s.start).days // 7 + 1

    def pathway_label(self, n: int | None) -> str | None:
        if n is None:
            return None
        if 1 <= n <= len(PATHWAY):
            return f"Week {n}: {PATHWAY[n - 1]}"
        return f"Week {n}" if n > len(PATHWAY) else "Before the pathway"

    def weeks(self, roster: list[Contributor]) -> list[str]:
        found = {w.monday for c in roster for m in c.months for w in m.weeks}
        found.add(self.default_week().monday)
        found.add(Week.containing(self.today).monday)
        return [Week(d).label for d in sorted(found, reverse=True) if d <= self.today]

    def rel(self, path: Path) -> str:
        try:
            return path.relative_to(self.s.root).as_posix()
        except ValueError:
            return path.as_posix()

    # --- per contributor ------------------------------------------------------

    def _rhythm(self, c: Contributor, week: Week) -> list[dict[str, Any]]:
        out = []
        for back in reversed(range(RHYTHM_WEEKS)):
            w = week.previous(back)
            state = status_of(analyse(c, w))
            if self.s.start is not None and w.monday < self.s.start:
                state = "inactive"  # before the pathway began
            out.append({"week": w.label, "monday": w.monday.isoformat(), "state": state})
        return out

    def _last_report(self, c: Contributor, week: Week) -> str | None:
        mondays = [w.monday for m in c.months for w in m.weeks if w.monday <= week.monday]
        return max(mondays).isoformat() if mondays else None

    def _quote(self, cw: ContributorWeek) -> tuple[str, str]:
        """The line a mentor most needs to read, and where it came from."""
        e = cw.entry
        if e is None:
            if not cw.expected:
                return "Not reporting this week", ""
            weeks = cw.missing_streak
            return (f"No report for {weeks} week{'s' if weeks != 1 else ''}", "")
        for section in ("Blockers", "Support Needed", "Accomplished"):
            items = e.items(section)
            if items:
                return items[0], section
        return "Report written", ""

    def row(self, cw: ContributorWeek) -> dict[str, Any]:
        c = cw.contributor
        quote, source = self._quote(cw)
        return {
            "login": c.login,
            "name": c.profile.name,
            "initials": initials(c.profile.name),
            "level": c.profile.level,
            "mentor": c.profile.mentor,
            "focus": c.profile.focus,
            "status": status_of(cw),
            "flags": cw.flags,
            "missingStreak": cw.missing_streak,
            "reported": cw.entry is not None,
            "objectivesDone": cw.objectives_done,
            "objectivesTotal": len(cw.objectives),
            "lastReport": self._last_report(c, cw.week),
            "quote": quote,
            "quoteSource": source,
            "blockers": cw.entry.blockers if cw.entry else [],
            "support": cw.entry.support_needed if cw.entry else [],
            "evidence": len(cw.entry.evidence) if cw.entry else 0,
            "rhythm": self._rhythm(c, cw.week),
        }

    # --- pages -----------------------------------------------------------------

    def meta(self) -> dict[str, Any]:
        roster = self.roster()
        week = self.default_week()
        n = self.pathway_week(week)
        return {
            "cohort": self.s.cohort,
            "root": self.s.root.resolve().name,
            "today": self.today.isoformat(),
            "defaultWeek": week.label,
            "weeks": self.weeks(roster),
            "pathway": list(PATHWAY),
            "pathwayStart": self.s.start.isoformat() if self.s.start else None,
            "mentors": [
                {"login": c.login, "name": c.profile.name, "initials": initials(c.profile.name)}
                for c in roster
                if c.profile.level == "sentinel"
            ],
            "spartanCount": len(self.spartans(roster)),
            "pathwayWeek": n,
        }

    def cohort(self, week: Week) -> dict[str, Any]:
        roster = self.roster()
        results = [analyse(c, week) for c in self.spartans(roster)]
        rows = [self.row(cw) for cw in results]
        order = {"stalled": 0, "help": 1, "ok": 2, "inactive": 3}
        rows.sort(key=lambda r: (order[r["status"]], r["name"].lower()))
        active = [r for r in rows if r["status"] != "inactive"]
        n = self.pathway_week(week)
        return {
            "week": week.label,
            "weekHuman": week.human(),
            "pathwayWeek": n,
            "pathwayLabel": self.pathway_label(n),
            "stats": {
                "total": len(active),
                "ok": sum(r["status"] == "ok" for r in active),
                "help": sum(r["status"] == "help" for r in active),
                "stalled": sum(r["status"] == "stalled" for r in active),
                "asks": sum(bool(r["support"]) for r in active),
                "blocked": sum(bool(r["blockers"]) for r in active),
                "reported": sum(r["reported"] for r in active),
            },
            "rows": rows,
            "names": self.names(roster),
        }

    def asks(self, week: Week) -> list[dict[str, Any]]:
        out = []
        for c in self.spartans(self.roster()):
            cw = analyse(c, week)
            if status_of(cw) in ("help", "stalled"):
                detail = self.spartan(c.login, week)
                out.append({**self.row(cw), "read": detail["read"], "file": detail["file"]})
        order = {"stalled": 1, "help": 0}
        out.sort(key=lambda r: (order.get(r["status"], 2), not r["support"], r["name"].lower()))
        return out

    def find(self, login: str) -> Contributor | None:
        return next((c for c in self.roster() if c.login.lower() == login.lower()), None)

    def spartan(self, login: str, week: Week) -> dict[str, Any]:
        c = self.find(login)
        if c is None:
            raise KeyError(login)
        cw = analyse(c, week)
        month = c.month(week.month) or (max(c.months, key=lambda m: m.month) if c.months else None)
        file: dict[str, Any] | None = None
        read: list[dict[str, Any]] = []
        if month is not None:
            lines = month.path.read_text(encoding="utf-8").splitlines()
            highlight: dict[int, str] = {}
            entry = cw.entry if cw.entry and cw.entry in month.weeks else None
            week_range = None
            if entry is not None:
                week_range = [entry.line, _week_end_line(month, entry, len(lines))]
                for section, kind in (("Blockers", "blocker"), ("Support Needed", "ask")):
                    start = entry.section_lines.get(section, entry.line)
                    for n in _item_lines(lines, start, entry.items(section)):
                        if n:
                            highlight[n] = kind
            file = {
                "path": self.rel(month.path),
                "month": month.month,
                "lines": lines,
                "highlight": highlight,
                "weekRange": week_range,
            }
            read = self._read_table(cw, month, lines, entry)

        history = []
        for m in sorted(c.months, key=lambda m: m.month, reverse=True):
            for w in sorted(m.weeks, key=lambda w: w.monday, reverse=True):
                wk = Week(w.monday)
                history.append(
                    {
                        "week": wk.label,
                        "monday": w.monday.isoformat(),
                        "path": self.rel(m.path),
                        "line": w.line,
                        "headline": (w.items("Accomplished") or ["Report written"])[0],
                        "blocked": bool(w.blockers),
                        "asked": bool(w.support_needed),
                    }
                )

        pathway = []
        if self.s.start is not None:
            for i, stage in enumerate(PATHWAY):
                wk = Week(self.s.start).previous(-i)
                wcw = analyse(c, wk)
                if wk.monday > week.monday:
                    state = "next"
                elif wk.monday == week.monday:
                    state = "now-" + status_of(wcw)
                else:
                    state = "done" if wcw.entry is not None else "missed"
                pathway.append({"n": i + 1, "stage": stage, "week": wk.label, "state": state})

        return {
            **self.row(cw),
            "week": week.label,
            "weekHuman": week.human(),
            "pathwayLabel": self.pathway_label(self.pathway_week(week)),
            "languages": c.profile.languages,
            "mentorName": self.names(self.roster()).get((c.profile.mentor or "").lower()),
            "objectives": [
                {"id": o.id, "text": o.text, "done": o.done, "category": o.category, "line": o.line}
                for o in cw.objectives
            ],
            "entry": (
                {k: cw.entry.items(k) for k in cw.entry.sections} if cw.entry is not None else None
            ),
            "links": [
                {
                    "url": ev.url,
                    "ref": f"{ev.repo}#{ev.number}",
                    "kind": ev.kind,
                    "objectives": list(ev.objectives),
                }
                for ev in (cw.entry.evidence if cw.entry else [])
            ],
            "file": file,
            "read": read,
            "history": history,
            "pathway": pathway,
        }

    def _read_table(
        self, cw: ContributorWeek, month: MonthFile, lines: list[str], entry: WeekEntry | None
    ) -> list[dict[str, Any]]:
        def span(nums: list[int]) -> str:
            nums = sorted(n for n in nums if n)
            if not nums:
                return ""
            return f"line {nums[0]}" if len(nums) == 1 else f"lines {nums[0]}–{nums[-1]}"

        rows: list[dict[str, Any]] = [
            {
                "key": "Week",
                "kind": "text",
                "value": cw.week.label,
                "ref": f"line {entry.line}" if entry else "",
            },
            {"key": "Status", "kind": "status", "value": status_of(cw), "ref": ""},
            {
                "key": "Objectives",
                "kind": "progress",
                "value": [cw.objectives_done, len(cw.objectives)],
                "ref": span([o.line for o in cw.objectives]),
            },
        ]
        if entry is None:
            rows.append(
                {
                    "key": "Report",
                    "kind": "text",
                    "ref": "",
                    "value": f"No '## Week of {cw.week.monday}' section in {month.month}.md",
                }
            )
            return rows
        for section, key in (("Blockers", "Blockers"), ("Support Needed", "Mentor ask")):
            items = entry.items(section)
            start = entry.section_lines.get(section, entry.line)
            rows.append(
                {
                    "key": key,
                    "kind": "list",
                    "value": items or ["None"],
                    "ref": span(_item_lines(lines, start, items)) or f"line {start}",
                    "tone": ("help" if items else "ok"),
                }
            )
        n = len(entry.evidence)
        rows.append(
            {
                "key": "Links",
                "kind": "text",
                "value": f"{n} issue and PR link{'s' if n != 1 else ''}" if n else "None",
                "ref": f"line {entry.section_lines.get('Issues & PRs', entry.line)}",
            }
        )
        return rows

    # --- the language model's view ------------------------------------------------

    def facts(self, week: Week, login: str | None = None) -> str:
        roster = self.roster()
        names = self.names(roster)
        people = self.spartans(roster)
        if login:
            people = [c for c in people if c.login.lower() == login.lower()]
        n = self.pathway_week(week)
        out = [
            f"Cohort: {self.s.cohort}",
            f"Week: {week.label} ({week.human()})"
            + (f", pathway {self.pathway_label(n)} of {len(PATHWAY)}" if n else ""),
            f"Genesis pathway stages: {', '.join(PATHWAY)}",
        ]
        results = [analyse(c, week) for c in people]
        # Counted here so the model never has to count.
        groups: dict[str, list[str]] = {"ok": [], "help": [], "stalled": [], "inactive": []}
        for cw in results:
            groups[status_of(cw)].append(cw.contributor.profile.name)
        active = len(results) - len(groups["inactive"])
        out.append(f"Summary (computed, exact): {active} Spartans expected to report this week.")
        for key, label in (
            ("ok", "On track"),
            ("help", "Need help"),
            ("stalled", "Stalled"),
            ("inactive", "Not reporting (inactive)"),
        ):
            if groups[key]:
                out.append(f"- {label}: {len(groups[key])} ({', '.join(groups[key])})")
        out.append("")
        for cw in results:
            c = cw.contributor
            mentor = c.profile.mentor
            out.append("=" * 8)
            out.append(week_facts(cw))
            out.append(f"Status: {status_of(cw)}; flags: {', '.join(cw.flags) or 'none'}")
            if mentor:
                out.append(f"Mentor: {names.get(mentor.lower(), mentor)} (@{mentor})")
            month = c.month(week.month)
            if month is not None:
                out.append(f"File: {self.rel(month.path)}")
                if cw.entry is not None:
                    out.append(f"This week's report starts at line {cw.entry.line}")
                    lines = month.path.read_text(encoding="utf-8").splitlines()
                    for section in ("Blockers", "Support Needed"):
                        items = cw.entry.items(section)
                        start = cw.entry.section_lines.get(section, cw.entry.line)
                        for item, num in zip(items, _item_lines(lines, start, items), strict=True):
                            if num:
                                out.append(f"{section} item at line {num}: {item}")
            prev = [w for w in (week.previous(1), week.previous(2)) if c.week(w.monday)]
            for w in prev:
                e = c.week(w.monday)
                assert e is not None
                out.append(
                    f"Earlier week {w.label}: did {'; '.join(e.items('Accomplished')) or '-'}; "
                    f"blockers {'; '.join(e.blockers) or 'none'}"
                )
        return "\n".join(out)

    # --- reports -----------------------------------------------------------------------

    def reports(self) -> list[dict[str, str]]:
        out = []
        for kind in ("weekly", "monthly"):
            folder = self.s.root / "reports" / kind
            if folder.is_dir():
                for p in sorted(folder.glob("*.md"), reverse=True):
                    if _REPORT_RE.match(p.stem):
                        out.append({"kind": kind, "name": p.stem, "path": self.rel(p)})
        return out

    def report(self, kind: str, name: str) -> str:
        if kind not in ("weekly", "monthly") or not _REPORT_RE.match(name):
            raise KeyError(name)
        path = self.s.root / "reports" / kind / f"{name}.md"
        if not path.is_file():
            raise KeyError(name)
        return path.read_text(encoding="utf-8")
