"""SQLite FTS5 BM25 retrieval over the 299 authored curriculum chapters.

Why this exists
---------------
The old RAG tier embedded text with Blake2b feature hashing and searched
Qdrant. Hash embeddings have no synonym or concept recall, and requiring a
vector service just to ground a lesson made the runtime fragile and heavy.

FTS5 is built into SQLite (no new dependency, a few MB of index), gives real
BM25 ranking, and runs happily inside a 512 MB Render instance. The authored
chapters are already in the repository, so every one of them is indexed at boot
in well under a second and a topic is always groundable -- even with Qdrant
empty and no network.

The corpus is read directly from ``apps/api/src/lessons/*.ts`` by a small
JS-literal parser. That keeps the curriculum in one place: the API owns the
authored text, and the runtime reads the same files the API renders.
"""
from __future__ import annotations

import hashlib
import os
import re
import sqlite3
import threading
from datetime import datetime, timezone
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Callable

from app.curriculum import topic_for

CORPUS_VERSION = "authored-v3"
DB_FILENAME = "authored_fts.sqlite"
# Token-based chunk policy: ~4 characters per token for English CS prose.
# The character constants below are derived from the token budget so the
# policy is stated once, in tokens, while offsets stay in characters.
CHARS_PER_TOKEN = 4
MAX_CHUNK_TOKENS = 400
CHUNK_OVERLAP_TOKENS = 55
MAX_CHUNK_CHARS = MAX_CHUNK_TOKENS * CHARS_PER_TOKEN
CHUNK_OVERLAP_CHARS = CHUNK_OVERLAP_TOKENS * CHARS_PER_TOKEN

_TOKEN = re.compile(r"[A-Za-z0-9_+#.\-]+")


@dataclass(frozen=True)
class LessonChunk:
    """A grounded passage from an authored chapter."""

    chunk_id: str
    source_id: str
    title: str
    url: str
    text: str
    topic_id: str
    heading: str
    score: float = 0.0
    start_offset: int = 0
    end_offset: int = 0
    chunk_index: int = 0
    publisher: str = "EduSwarm authored curriculum"
    source_version: str = CORPUS_VERSION
    accessed_at: str = ""

    def as_prompt(self) -> str:
        return f"[chunk_id={self.chunk_id}; source={self.title}; topic={self.topic_id}]\n{self.heading}\n{self.text}"


# ---------------------------------------------------------------------------
# Tolerant parser for the lesson TS literals
# ---------------------------------------------------------------------------


class _LiteralParser:
    """Parse the JS object-literal subset used by ``apps/api/src/lessons``.

    Supports objects, arrays, strings in all three quote styles (with JS
    escapes), numbers, booleans and null, plus comments and trailing commas.
    It deliberately does not try to be a TypeScript parser: the lesson files
    are data-only literals, and a malformed file raises instead of silently
    indexing half a chapter.
    """

    def __init__(self, text: str):
        self.text = text
        self.index = 0

    def error(self, message: str) -> ValueError:
        line = self.text.count("\n", 0, self.index) + 1
        return ValueError(f"{message} at line {line}")

    def skip(self) -> None:
        while self.index < len(self.text):
            char = self.text[self.index]
            if char.isspace():
                self.index += 1
            elif self.text.startswith("//", self.index):
                end = self.text.find("\n", self.index)
                self.index = len(self.text) if end < 0 else end + 1
            elif self.text.startswith("/*", self.index):
                end = self.text.find("*/", self.index + 2)
                self.index = len(self.text) if end < 0 else end + 2
            else:
                return

    def peek(self) -> str:
        self.skip()
        return self.text[self.index] if self.index < len(self.text) else ""

    def parse_string(self) -> str:
        quote = self.text[self.index]
        self.index += 1
        out: list[str] = []
        escapes = {"n": "\n", "t": "\t", "r": "\r", "b": "\b", "f": "\f", "v": "\v", "0": "\0"}
        while self.index < len(self.text):
            char = self.text[self.index]
            self.index += 1
            if char == quote:
                return "".join(out)
            if char != "\\":
                out.append(char)
                continue
            if self.index >= len(self.text):
                break
            escaped = self.text[self.index]
            self.index += 1
            if escaped == "u":
                code = self.text[self.index:self.index + 4]
                self.index += 4
                try:
                    out.append(chr(int(code, 16)))
                except ValueError:
                    out.append(code)
            else:
                out.append(escapes.get(escaped, escaped))
        raise self.error("unterminated string")

    def parse_identifier(self) -> str:
        start = self.index
        while self.index < len(self.text) and (self.text[self.index].isalnum() or self.text[self.index] in "_$"):
            self.index += 1
        return self.text[start:self.index]

    def parse_value(self):
        char = self.peek()
        if char == "{":
            return self.parse_object()
        if char == "[":
            return self.parse_array()
        if char in "\"'`":
            return self.parse_string()
        if char.isdigit() or char in "-+.":
            match = re.match(r"[-+]?\d+(?:\.\d+)?", self.text[self.index:])
            if not match:
                raise self.error("bad number")
            self.index += match.end()
            value = match.group(0)
            return float(value) if "." in value else int(value)
        word = self.parse_identifier()
        if word == "true":
            return True
        if word == "false":
            return False
        if word in ("null", "undefined"):
            return None
        raise self.error(f"unsupported literal {word!r}")

    def parse_object(self) -> dict:
        assert self.peek() == "{"
        self.index += 1
        out: dict = {}
        while True:
            char = self.peek()
            if char == "}":
                self.index += 1
                return out
            if self.text.startswith("...", self.index):
                # Aggregator barrels spread imported lesson maps. The parser
                # cannot resolve imports, so the spread is skipped here; the
                # nested module files are indexed as overrides instead.
                self.skip_spread()
                char = self.peek()
                if char == ",":
                    self.index += 1
                    continue
                if char == "}":
                    self.index += 1
                    return out
                raise self.error("expected ',' or '}' after spread")
            if char in "\"'`":
                key = self.parse_string()
            else:
                key = self.parse_identifier()
            if self.peek() != ":":
                raise self.error(f"expected ':' after key {key!r}")
            self.index += 1
            out[key] = self.parse_value()
            char = self.peek()
            if char == ",":
                self.index += 1
                continue
            if char == "}":
                self.index += 1
                return out
            raise self.error("expected ',' or '}'")

    def skip_spread(self) -> None:
        """Advance past a `...expression` without evaluating it."""
        self.index += 3
        depth = 0
        while self.index < len(self.text):
            char = self.text[self.index]
            if char in "\"'`":
                self.parse_string()
                continue
            if char in "([{":
                depth += 1
            elif char in ")]}":
                if depth == 0:
                    return
                depth -= 1
            elif char == "," and depth == 0:
                return
            self.index += 1

    def parse_array(self) -> list:
        assert self.peek() == "["
        self.index += 1
        out: list = []
        while True:
            char = self.peek()
            if char == "]":
                self.index += 1
                return out
            out.append(self.parse_value())
            char = self.peek()
            if char == ",":
                self.index += 1
                continue
            if char == "]":
                self.index += 1
                return out
            raise self.error("expected ',' or ']'")


def parse_lesson_file(path: Path) -> dict[str, dict]:
    text = path.read_text(encoding="utf-8")
    marker = re.search(r"Record<\s*string\s*,\s*TopicLesson\s*>\s*=", text)
    start = text.find("{", marker.end() if marker else 0)
    if start < 0:
        raise ValueError(f"{path}: no lesson object found")
    parser = _LiteralParser(text)
    parser.index = start
    value = parser.parse_object()
    if not isinstance(value, dict):
        raise ValueError(f"{path}: lesson export was not an object")
    return value


# ---------------------------------------------------------------------------
# Corpus construction
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class CorpusSource:
    fingerprint: str
    lessons: dict[str, dict]


@lru_cache(maxsize=1)
def _load_corpus() -> CorpusSource:
    repo = Path(__file__).resolve().parents[3]
    directory = repo / "apps" / "api" / "src" / "lessons"
    # Top-level modules first, then nested modules as overrides: the app's
    # registry spreads nested rewrites last, and the corpus must agree with
    # what learners are actually served.
    files = sorted(directory.glob("*.ts"))
    files += sorted(path for path in directory.rglob("*.ts") if path.parent != directory)
    if not files:
        raise RuntimeError(f"No authored lessons found in {directory}")
    digest = hashlib.sha256()
    lessons: dict[str, dict] = {}
    for path in files:
        raw = path.read_bytes()
        digest.update(path.name.encode("utf-8"))
        digest.update(raw)
        lessons.update(parse_lesson_file(path))
    digest.update(CORPUS_VERSION.encode("utf-8"))
    if not lessons:
        raise RuntimeError("The authored lesson corpus parsed to zero lessons")
    return CorpusSource(digest.hexdigest(), lessons)


def _clean(text: object) -> str:
    return " ".join(str(text or "").split())


def _split_chunks(text: str, max_chars: int = MAX_CHUNK_CHARS,
                  overlap_chars: int = CHUNK_OVERLAP_CHARS) -> list[tuple[str, int, int, int]]:
    """Split a long passage into overlapping, boundary-aware chunks.

    Returns ``(chunk_text, start_offset, end_offset, chunk_index)``. Offsets
    refer to the original passage so citations can point at the exact span.
    Short passages stay as one chunk. Splits prefer paragraph, sentence, then
    whitespace boundaries; overlap is measured and carried to the next chunk.
    """
    raw = str(text or "").strip()
    if not raw:
        return []
    if len(raw) <= max_chars:
        return [(raw, 0, len(raw), 0)]
    chunks: list[tuple[str, int, int, int]] = []
    start = 0
    index = 0
    n = len(raw)
    overlap = max(0, min(overlap_chars, max_chars // 3))
    while start < n:
        desired_end = min(n, start + max_chars)
        end = desired_end
        if desired_end < n:
            floor = start + max(max_chars // 2, 1)
            boundary = -1
            for sep in ("\n\n", "\n", ". ", "; ", " "):
                pos = raw.rfind(sep, floor, desired_end)
                if pos > boundary:
                    boundary = pos + len(sep)
            if boundary > floor:
                end = boundary
        piece = raw[start:end].strip()
        if piece:
            chunks.append((piece, start, end, index))
            index += 1
        if end >= n:
            break
        next_start = max(start + 1, end - overlap)
        # avoid beginning on a partial word where possible
        if next_start > 0 and next_start < n and raw[next_start - 1].isalnum() and raw[next_start].isalnum():
            space = raw.find(" ", next_start, min(n, next_start + 40))
            if space > 0:
                next_start = space + 1
        if next_start <= start:
            next_start = start + 1
        start = next_start
    return chunks


def _lesson_documents(topic_id: str, lesson: dict) -> list[tuple[str, str, str, int, int, int]]:
    """Heading-aware chunk tuples for one chapter.

    Each passage is chunked with overlap rather than truncated at a fixed
    character ceiling, so the tail of every authored concept stays indexed.
    Returns ``(heading, body, chunk_id, start_offset, end_offset, chunk_index)``.
    ``chunk_id`` retains the historical ``<topic>-<doc>`` form for first chunks
    and adds ``-cN`` for continuation chunks.
    """
    docs: list[tuple[str, str, str, int, int, int]] = []
    doc_index = 0

    def add(heading: str, body: object) -> None:
        nonlocal doc_index
        clean = str(body or "").strip()
        if not clean.strip():
            return
        for chunk_text, start, end, chunk_index in _split_chunks(clean):
            chunk_id = f"{topic_id}-{doc_index}"
            if chunk_index > 0:
                chunk_id = f"{chunk_id}-c{chunk_index}"
            docs.append((heading, chunk_text, chunk_id, start, end, chunk_index))
        doc_index += 1

    add("Definition and scope", lesson.get("intro"))
    prereq = lesson.get("prereq")
    if isinstance(prereq, str) and prereq.strip():
        add("Prerequisite bridge", prereq)
    add("Foundations", lesson.get("foundations"))
    for concept in lesson.get("concepts") or []:
        if isinstance(concept, dict):
            add(_clean(concept.get("title")) or "Core concept", concept.get("body"))
    for worked in lesson.get("worked") or []:
        if isinstance(worked, dict):
            add(f"Worked example · {_clean(worked.get('title')) or 'trace'}", worked.get("body"))
    for exam in lesson.get("exam") or []:
        if isinstance(exam, dict):
            add(f"Exam practice · {_clean(exam.get('question'))[:120]}", exam.get("answer"))
    code = lesson.get("code")
    if isinstance(code, dict) and code.get("code"):
        add(f"Code · {_clean(code.get('title')) or 'walkthrough'}", f"{code.get('explanation', '')}\n{code.get('code', '')}")
    diagram = lesson.get("diagram")
    if isinstance(diagram, dict) and diagram.get("mermaid"):
        add(f"Visual map · {_clean(diagram.get('title')) or 'diagram'}", f"{diagram.get('caption', '')}\n{diagram.get('mermaid', '')}")
    cheat = lesson.get("cheat") or []
    if isinstance(cheat, list) and cheat:
        add("Cheat sheet", "\n".join(f"- {_clean(line)}" for line in cheat if _clean(line)))
    add("Recap", lesson.get("recap"))
    return docs

# ---------------------------------------------------------------------------
# SQLite FTS5 store
# ---------------------------------------------------------------------------


def _db_path() -> Path:
    state = Path(os.getenv("EDUSWARM_STATE_DIR", "/tmp/eduswarm-state"))
    state.mkdir(parents=True, exist_ok=True)
    return state / DB_FILENAME


class AuthoredCorpus:
    """Thread-safe FTS5 index over the authored chapters."""

    def __init__(self, path: Path | None = None):
        self.path = path or _db_path()
        self._lock = threading.RLock()
        self._expansion_cache: dict[str, str] = {}
        self._conn = sqlite3.connect(str(self.path), check_same_thread=False, timeout=10)
        self._conn.execute("PRAGMA journal_mode=WAL")
        self._conn.execute("PRAGMA synchronous=NORMAL")
        self._ensure_schema()

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    def _ensure_schema(self) -> None:
        source = _load_corpus()
        with self._lock:
            self._conn.execute("CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT)")
            row = self._conn.execute("SELECT value FROM meta WHERE key = 'fingerprint'").fetchone()
            count = self._conn.execute("SELECT count(*) FROM sqlite_master WHERE name = 'authored'").fetchone()[0]
            if row and row[0] == source.fingerprint and count:
                return
            self._conn.execute("DROP TABLE IF EXISTS authored")
            self._conn.execute(
                "CREATE VIRTUAL TABLE authored USING fts5("
                "heading, body, chunk_id UNINDEXED, topic_id UNINDEXED, source_id UNINDEXED, title UNINDEXED, "
                "start_offset UNINDEXED, end_offset UNINDEXED, chunk_index UNINDEXED, "
                "tokenize = 'porter unicode61 remove_diacritics 2')"
            )
            rows = []
            seen_ids: set[str] = set()
            for topic_id, lesson in source.lessons.items():
                if not isinstance(lesson, dict):
                    continue
                topic = topic_for(topic_id) or {}
                title = f"EduSwarm authored curriculum · {topic.get('title', topic_id)}"
                # Short chunk ids (e.g. "a3f9c1-2"): models copy long slug ids
                # unreliably, and every miscopied id failed citation validation
                # on the Notes Author. Short ids survive the round trip.
                short_prefix = hashlib.sha1(topic_id.encode("utf-8")).hexdigest()[:6]
                for heading, body, chunk_id, start_offset, end_offset, chunk_index in _lesson_documents(topic_id, lesson):
                    suffix = chunk_id.rsplit("-", 1)[-1] if "-c" not in chunk_id else chunk_id.split(topic_id + "-", 1)[-1]
                    short_id = f"{short_prefix}-{suffix}"
                    n = 2
                    candidate = short_id
                    while candidate in seen_ids:
                        candidate = f"{short_id}x{n}"
                        n += 1
                    seen_ids.add(candidate)
                    rows.append((heading, body, candidate, topic_id, "authored-curriculum", title, start_offset, end_offset, chunk_index))
            self._conn.executemany(
                "INSERT INTO authored(heading, body, chunk_id, topic_id, source_id, title, start_offset, end_offset, chunk_index) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                rows,
            )
            self._conn.execute("DELETE FROM meta")
            self._conn.execute("INSERT INTO meta(key, value) VALUES ('fingerprint', ?)", (source.fingerprint,))
            self._conn.execute("INSERT INTO meta(key, value) VALUES ('chunks', ?)", (str(len(rows)),))
            self._conn.commit()

    # ------------------------------------------------------------- queries --
    @staticmethod
    def _match_expression(query: str) -> str:
        tokens = list(dict.fromkeys(token for token in _TOKEN.findall(query) if len(token) > 1))
        # Quote every token: FTS5 syntax characters (AND, -, :, *, parens) in
        # learner input must never break the query. Join with OR, not the
        # implicit AND: a long research query would otherwise require every
        # token in one row and match nothing. BM25 does the ranking.
        return " OR ".join('"' + token.replace('"', '""') + '"' for token in tokens[:16])

    def search(
        self,
        query: str,
        topic_id: str | None = None,
        limit: int = 4,
        expander: Callable[[str], str] | None = None,
    ) -> list[LessonChunk]:
        base = self._match_expression(query)
        if not base:
            return []
        if expander is not None:
            expanded = self._expansion_cache.get(query)
            if expanded is None:
                try:
                    expanded = expander(query)
                except Exception:
                    expanded = ""
                self._expansion_cache[query] = expanded
                if len(self._expansion_cache) > 512:
                    self._expansion_cache.clear()
            extra = [token for token in _TOKEN.findall(expanded or "") if len(token) > 2 and token.lower() not in query.lower()]
            if extra:
                base = f"{base} OR " + " OR ".join('"' + token.replace('"', '""') + '"' for token in extra[:8])
        with self._lock:
            rows = self._query(base, topic_id, limit)
            if not rows and topic_id:
                rows = self._query(base, None, limit)
        return [
            LessonChunk(
                chunk_id=row[0], source_id=row[1], title=row[2], url="", text=row[3],
                topic_id=row[4], heading=row[5], score=float(row[6]),
                start_offset=int(row[7] or 0), end_offset=int(row[8] or 0), chunk_index=int(row[9] or 0),
                accessed_at=_CORPUS_ACCESSED_AT,
            )
            for row in rows
        ]

    def _query(self, match: str, topic_id: str | None, limit: int) -> list[tuple]:
        sql = (
            "SELECT chunk_id, source_id, title, body, topic_id, heading, "
            "bm25(authored, 8.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0) AS score, "
            "start_offset, end_offset, chunk_index "
            "FROM authored WHERE authored MATCH ?"
        )
        params: list = [match]
        if topic_id:
            sql += " AND topic_id = ?"
            params.append(topic_id)
        sql += " ORDER BY score LIMIT ?"
        params.append(max(1, min(12, limit)))
        return self._conn.execute(sql, params).fetchall()

    def stats(self) -> dict[str, int]:
        with self._lock:
            chunks = int(self._conn.execute("SELECT count(*) FROM authored").fetchone()[0])
            topics = int(self._conn.execute("SELECT count(DISTINCT topic_id) FROM authored").fetchone()[0])
        return {"chunks": chunks, "topics": topics}


def lesson_record(topic_id: str) -> dict | None:
    """Raw authored TopicLesson literal for a canonical topic id."""
    lesson = _load_corpus().lessons.get(topic_id)
    return lesson if isinstance(lesson, dict) else None


_CORPUS: AuthoredCorpus | None = None
_CORPUS_LOCK = threading.Lock()
# The repository-authored corpus has no external fetch date; the build that
# shipped it is the honest access date carried with every authored chunk.
_CORPUS_ACCESSED_AT = datetime.now(timezone.utc).isoformat()


def corpus() -> AuthoredCorpus:
    global _CORPUS
    if _CORPUS is None:
        with _CORPUS_LOCK:
            if _CORPUS is None:
                _CORPUS = AuthoredCorpus()
    return _CORPUS


def reset_corpus() -> None:
    """Test helper: drop the singleton so a new state directory is honoured."""
    global _CORPUS
    with _CORPUS_LOCK:
        if _CORPUS is not None:
            _CORPUS.close()
        _CORPUS = None
