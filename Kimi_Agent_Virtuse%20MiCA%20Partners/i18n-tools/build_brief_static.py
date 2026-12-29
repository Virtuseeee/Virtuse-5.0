#!/usr/bin/env python3
"""Refresh the two static story blocks of the Virtuse Brief (news.html), then rebuild sk/news.html.

Readers without JavaScript and crawlers see these blocks; news.js repaints them in the browser.
  #heroLead   the newest Magazine story in the repository: the newest pre-rendered page in
              stories/ that is not a weekly issue and has a Slovak version
  #featured   the newest weekly issue in news/issues.json ("Latest issue")
Nothing else on the page changes; the dateline <time id="todayDate" hidden></time> stays empty.
Images are the WordPress covers with their 768 and 1024 px copies, as news.js uses them.

  python3 i18n-tools/build_brief_static.py          # write news.html and sk/news.html
  python3 i18n-tools/build_brief_static.py --check  # exit 1 if either would change
"""
import html, json, pathlib, re, subprocess, sys

SITE = pathlib.Path(__file__).resolve().parent.parent
PAGE = SITE / "news.html"
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def meta(page, prop):
    m = re.search(r'<meta (?:property|name)="%s" content="([^"]*)"' % re.escape(prop), page)
    return html.unescape(m.group(1)) if m else ""


def story(path):
    """What a pre-rendered story page says about itself."""
    s = path.read_text(encoding="utf-8")
    alt = re.search(r'hreflang="sk" href="https://virtuse\.com/sk/stories/([^/"]+)/"', s)
    return {"slug": path.parent.name, "title": meta(s, "og:title"), "excerpt": meta(s, "og:description"), "image": meta(s, "og:image"),
            "date": meta(s, "article:published_time"), "author": meta(s, "author"), "sk": alt.group(1) if alt else ""}


def newest_issue():
    issues = json.loads((SITE / "news/issues.json").read_text(encoding="utf-8"))["issues"]
    weekly = [i for i in issues if not i.get("lang") and not i.get("essay")]
    return max(weekly, key=lambda i: i["date"]), {i["slug"] for i in weekly}


def newest_story(issue_slugs):
    found = [story(p) for p in (SITE / "stories").glob("*/index.html") if p.parent.name not in issue_slugs]
    return max((x for x in found if x["date"] and x["sk"] and x["image"]), key=lambda x: x["date"])


def en_date(ymd):
    y, m, d = ymd[:10].split("-")
    return f"{int(d)} {MONTHS[int(m) - 1]} {y}"


def img(url, sizes, extra=""):
    base, ext = url.rsplit(".", 1)
    small = f'{base}-768x432.{ext} 768w, {base}-1024x576.{ext} 1024w'
    return f'<img src="{base}-1024x576.{ext}" srcset="{small}" sizes="{sizes}" width="1024" height="576" alt=""{extra}>'


def fill(block, it, title_cls, dek_cls, sizes, extra=""):
    """Swap link, picture, title, deck, date and author inside one block; every part must be there."""
    href, esc = f'/stories/{it["slug"]}/', lambda t: html.escape(t, quote=False)
    def sub(rx, rep, count=1):
        nonlocal block
        block, n = re.subn(rx, rep, block, flags=re.S)
        assert n >= count, f"news.html: {rx[:60]}"
    sub(r'href="/stories/[^"/]+/" data-issue-slug="[^"]*"', lambda m: f'href="{href}" data-issue-slug="{it["slug"]}"', 2)
    sub(r"<img [^>]*>", lambda m: img(it["image"], sizes, extra))
    sub(r'(class="%s"><a [^>]*>)[^<]*' % title_cls, lambda m: m.group(1) + esc(it["title"]))
    sub(r'(<p class="%s">)[^<]*' % dek_cls, lambda m: m.group(1) + esc(it["excerpt"]))
    sub(r'<time datetime="[^"]*">[^<]*', lambda m: f'<time datetime="{it["date"][:10]}">{en_date(it["date"])}')
    if 'class="pt-by"' in block:
        sub(r'(<span class="pt-by">)[^<]*', lambda m: m.group(1) + esc(it["author"]))
    return block


def main():
    s = old = PAGE.read_text(encoding="utf-8")
    issue, slugs = newest_issue()
    lead = newest_story(slugs)
    assert re.search(r'<time id="todayDate" hidden></time>', s), "the dateline must stay empty and hidden"
    for rx, it, args in (
        (r'<article class="pt-lead" id="heroLead">.*?</article>', lead, ("pt-lead-title", "pt-dek", "(max-width: 900px) calc(100vw - 32px), 640px", ' fetchpriority="high"')),
        (r'<article class="pt-card" id="featured">.*?</article>', issue, ("pt-card-title", "pt-card-dek", "(max-width: 600px) calc(100vw - 32px), 300px")),
    ):
        m = re.search(rx, s, re.S)
        assert m, rx
        s = s[:m.start()] + fill(m.group(0), it, *args) + s[m.end():]
    sk = [sys.executable, str(SITE / "i18n-tools/build_brief_sk.py")]
    if "--check" in sys.argv:
        sys.exit(1 if s != old else subprocess.run(sk + ["--check"]).returncode)
    PAGE.write_text(s, encoding="utf-8")
    print(f'news.html: hero {lead["date"][:10]} {lead["slug"]}; latest issue {issue["date"]} {issue["slug"]}')
    subprocess.run(sk, check=True)


if __name__ == "__main__":
    main()
