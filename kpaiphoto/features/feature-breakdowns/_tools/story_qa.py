#!/usr/bin/env python3
from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
FEATURES_DIR = ROOT / "features"
BREAKDOWNS_DIR = FEATURES_DIR / "feature-breakdowns"
OUT = BREAKDOWNS_DIR / "STORY-QA-REPORT.md"


@dataclass(frozen=True)
class StoryStats:
    feature_id: str
    story_id: str
    title: str
    ac_count: int
    task_count: int
    tc_count: int
    has_happy: bool
    has_error: bool
    has_edge: bool
    has_nonfunc: bool
    has_security: bool
    has_placeholders: bool


def _read(p: Path) -> str:
    return p.read_text(encoding="utf-8")


def _find_title(md: str) -> str:
    for line in md.splitlines():
        if line.startswith("# "):
            return line[2:].strip()
    return "Untitled"


def _count_checkboxes(md: str, section: str) -> int:
    # section like "Acceptance Criteria" or "Technical Tasks"
    m = re.search(rf"^## {re.escape(section)}\n+(.*?)(?:\n^## |\Z)", md, re.S | re.M)
    if not m:
        return 0
    body = m.group(1)
    return len(re.findall(r"^\s*-\s*\[\s\]\s+", body, re.M))


def _count_testcases(md: str) -> int:
    return len(re.findall(r"^\s*-\s*\*\*TC-\d{3}\*\*:", md, re.M))


def _section_has_tc(md: str, section: str) -> bool:
    m = re.search(rf"^### {re.escape(section)}\n+(.*?)(?:\n^### |\n^## |\Z)", md, re.S | re.M)
    if not m:
        return False
    return bool(re.search(r"^\s*-\s*\*\*TC-\d{3}\*\*:", m.group(1), re.M))


def _has_placeholders(md: str) -> bool:
    return any(tok in md for tok in ["TBD", "TODO", "FIXME"])


def _stats_for_story(feature_id: str, p: Path) -> StoryStats:
    md = _read(p)
    title = _find_title(md)
    return StoryStats(
        feature_id=feature_id,
        story_id=p.stem,
        title=title,
        ac_count=_count_checkboxes(md, "Acceptance Criteria"),
        task_count=_count_checkboxes(md, "Technical Tasks"),
        tc_count=_count_testcases(md),
        has_happy=_section_has_tc(md, "Happy Path"),
        has_error=_section_has_tc(md, "Error Cases"),
        has_edge=_section_has_tc(md, "Edge Cases"),
        has_nonfunc=_section_has_tc(md, "Non-Functional"),
        has_security=_section_has_tc(md, "Security / Abuse"),
        has_placeholders=_has_placeholders(md),
    )


def main() -> None:
    rows: list[StoryStats] = []
    for feature_dir in sorted([p for p in BREAKDOWNS_DIR.iterdir() if p.is_dir() and p.name != "_tools"]):
        feature_id = feature_dir.name
        for i in range(1, 8):
            p = feature_dir / f"us-{i}.md"
            if not p.exists():
                continue
            rows.append(_stats_for_story(feature_id, p))

    # Aggregate issues
    issues: list[str] = []
    for r in rows:
        if r.tc_count != 25:
            issues.append(f"- `{r.feature_id}/{r.story_id}.md`: expected 25 test cases, found {r.tc_count}")
        if r.ac_count < 5:
            issues.append(f"- `{r.feature_id}/{r.story_id}.md`: low acceptance criteria count ({r.ac_count})")
        if r.task_count < 6:
            issues.append(f"- `{r.feature_id}/{r.story_id}.md`: low task count ({r.task_count})")
        if not (r.has_happy and r.has_error and r.has_edge and r.has_nonfunc and r.has_security):
            missing = []
            if not r.has_happy:
                missing.append("Happy Path")
            if not r.has_error:
                missing.append("Error Cases")
            if not r.has_edge:
                missing.append("Edge Cases")
            if not r.has_nonfunc:
                missing.append("Non-Functional")
            if not r.has_security:
                missing.append("Security / Abuse")
            issues.append(f"- `{r.feature_id}/{r.story_id}.md`: missing test-case sections: {', '.join(missing)}")
        if r.has_placeholders:
            issues.append(f"- `{r.feature_id}/{r.story_id}.md`: contains placeholders (TBD/TODO/FIXME)")

    # Write report
    lines: list[str] = []
    lines.append("# Story QA Report")
    lines.append("")
    lines.append("This report verifies that every `us-*.md` has non-empty sections and consistent counts.")
    lines.append("")
    lines.append("## Totals")
    lines.append("")
    lines.append(f"- Features scanned: {len(set(r.feature_id for r in rows))}")
    lines.append(f"- User stories scanned: {len(rows)}")
    lines.append("")
    lines.append("## Required Checks")
    lines.append("")
    lines.append("- Exactly 25 test cases per story")
    lines.append("- Acceptance criteria and technical tasks present")
    lines.append("- Test sections present: Happy Path, Error Cases, Edge Cases, Non-Functional, Security / Abuse")
    lines.append("- No placeholders (TBD/TODO/FIXME)")
    lines.append("")
    lines.append("## Issues")
    lines.append("")
    if issues:
        lines.extend(issues)
    else:
        lines.append("- None")
    lines.append("")
    lines.append("## Per-Story Stats")
    lines.append("")
    lines.append("| Feature | Story | AC | Tasks | TCs | Sections OK | Placeholders |")
    lines.append("|---|---|---:|---:|---:|:---:|:---:|")
    for r in rows:
        ok = "Y" if (r.tc_count == 25 and r.ac_count >= 5 and r.task_count >= 6 and r.has_happy and r.has_error and r.has_edge and r.has_nonfunc and r.has_security and not r.has_placeholders) else "N"
        ph = "Y" if r.has_placeholders else "N"
        lines.append(f"| `{r.feature_id}` | `{r.story_id}` | {r.ac_count} | {r.task_count} | {r.tc_count} | {ok} | {ph} |")

    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {OUT}")


if __name__ == "__main__":
    main()

