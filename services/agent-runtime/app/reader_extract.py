"""Tier-4 article extraction for the Reading Studio (Sprint 2).

Express already fetched the page through its SSRF/robots/allowlist guards;
this module only turns ready HTML into clean Markdown. Trafilatura is the
primary engine (lazy import — its lxml stack is never paid unless this tier
actually runs); a stdlib ``html.parser`` extractor is the honest fallback so
the endpoint still works in a minimal image.
"""
from __future__ import annotations

import html as html_lib
import re
from html.parser import HTMLParser
from typing import Any
from urllib.parse import urljoin

MIN_PLAINTEXT = 400


def _clean_markdown(text: str) -> str:
    return re.sub(r"\n{3,}", "\n\n", text).strip()


class _TextExtractor(HTMLParser):
    """Stdlib fallback: main text as Markdown-ish paragraphs, code kept verbatim."""

    SKIP = {"script", "style", "noscript", "nav", "footer", "header", "aside", "form", "button", "svg", "iframe"}

    def __init__(self, base_url: str):
        super().__init__(convert_charrefs=True)
        self.base_url = base_url
        self.parts: list[str] = []
        self.skip_depth = 0
        self.in_pre = False
        self.current_link: str | None = None
        self.title = ""
        self._in_title = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]):
        attr = dict(attrs)
        if tag in self.SKIP:
            self.skip_depth += 1
            return
        if self.skip_depth:
            return
        if tag == "title":
            self._in_title = True
        elif tag == "pre":
            self.in_pre = True
            self.parts.append("\n\n```\n")
        elif tag in ("p", "div", "section", "article", "li", "blockquote", "tr"):
            self.parts.append("\n\n" if tag != "li" else "\n- ")
        elif re.fullmatch(r"h[1-6]", tag):
            self.parts.append("\n\n## ")
        elif tag == "br":
            self.parts.append("\n")
        elif tag == "a":
            self.current_link = urljoin(self.base_url, attr.get("href") or "") if attr.get("href") else None
        elif tag == "img" and attr.get("src"):
            src = urljoin(self.base_url, attr["src"])
            self.parts.append(f"\n\n![{attr.get('alt') or ''}]({src})\n\n")

    def handle_endtag(self, tag: str):
        if tag in self.SKIP:
            self.skip_depth = max(0, self.skip_depth - 1)
            return
        if self.skip_depth:
            return
        if tag == "title":
            self._in_title = False
        elif tag == "pre":
            self.in_pre = False
            self.parts.append("\n```\n\n")
        elif tag == "a":
            self.current_link = None

    def handle_data(self, data: str):
        if self.skip_depth:
            return
        if self._in_title:
            self.title += data
            return
        text = data if self.in_pre else " ".join(data.split())
        if not text:
            return
        if self.current_link and not self.in_pre:
            self.parts.append(f"[{text}]({self.current_link})")
        else:
            self.parts.append(text)
            if not self.in_pre:
                self.parts.append(" ")


def _meta(html: str, key: str) -> str:
    for pattern in (
        rf'<meta[^>]+(?:property|name)=["\']{re.escape(key)}["\'][^>]+content=["\']([^"\']*)["\']',
        rf'<meta[^>]+content=["\']([^"\']*)["\'][^>]+(?:property|name)=["\']{re.escape(key)}["\']',
    ):
        match = re.search(pattern, html, re.I)
        if match:
            return html_lib.unescape(match[1]).strip()
    return ""


def extract_article(html_text: str, url: str) -> dict[str, Any]:
    """Extract one article. Always returns the same JSON shape; ``extracted``
    is False when neither engine reached the minimum useful length."""
    html_text = (html_text or "")[:400_000]
    markdown = ""
    try:
        from trafilatura import extract  # lazy: lxml only loads on this tier

        extracted = extract(html_text, url=url, output_format="markdown", include_links=True, include_images=True)
        if extracted:
            markdown = _clean_markdown(extracted)
    except Exception:
        markdown = ""
    if len(re.sub(r"[#>*`\-\[\]()]", " ", markdown).split()) < 60:
        parser = _TextExtractor(url)
        try:
            parser.feed(html_text)
        except Exception:
            pass
        fallback = _clean_markdown("".join(parser.parts))
        # Prefer whichever produced more prose (outside code fences).
        if len(fallback) > len(markdown):
            markdown = fallback
    plain_len = len(re.sub(r"\s+", " ", markdown).strip())
    return {
        "url": url,
        "canonicalUrl": _meta(html_text, "og:url") or url,
        "title": _meta(html_text, "og:title") or _meta(html_text, "twitter:title") or "",
        "author": _meta(html_text, "author") or _meta(html_text, "article:author"),
        "authorUrl": "",
        "publisher": _meta(html_text, "og:site_name"),
        "publishedAt": _meta(html_text, "article:published_time"),
        "image": _meta(html_text, "og:image"),
        "excerpt": _meta(html_text, "og:description") or _meta(html_text, "description"),
        "markdown": markdown,
        "extracted": plain_len >= MIN_PLAINTEXT,
        "tier": "trafilatura",
    }
