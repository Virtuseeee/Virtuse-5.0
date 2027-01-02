#!/usr/bin/env python3
"""Add a sent weekly Brief to the Newsletter archive (news/issues.json + issues-sk.json) and refresh news.html.

  python3 seo-ops/add_brief_issue.py --date 2026-12-28 --slug 2026-was-brutal-10-lessons-for-2027
  python3 seo-ops/add_brief_issue.py --missing          # Mondays since the newest issue without an entry; exit 1 if any

--date is the Monday the email went out, --slug the English story the email links with
utm_content=article. Title, excerpt, cover and author come from WordPress (the excerpt there is the
corrected one; a story page's meta description may still be older). The Slovak story comes from the
hreflang link of the English story page, so both pages must already be in the repository.
--fact (optional, up to three times) fills "facts"; no page shows them at the moment.
Running it again with the same date updates that entry. Older entries are never touched.
Afterwards it runs news_jsonld.py and build_brief_static.py (news.html, sk/news.html).
"""
import argparse, datetime as dt, html, json, pathlib, re, subprocess, sys, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = ROOT / "Kimi_Agent_Virtuse%20MiCA%20Partners"
EN, SK = SITE / "news/issues.json", SITE / "news/issues-sk.json"
WP = "https://blog.virtuse.com"


def text(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def post(slug, sk=False):
    url = (f"{WP}{'/sk' if sk else ''}/wp-json/wp/v2/posts?slug={urllib.parse.quote(slug)}"
           "&_embed=wp:featuredmedia,author&_fields=slug,title,excerpt,content,_links,_embedded")
    req = urllib.request.Request(url, headers={"User-Agent": "virtuse-brief-archive"})
    found = json.loads(urllib.request.urlopen(req, timeout=60).read())
    if len(found) != 1:
        sys.exit(f"WordPress has {len(found)} posts with the slug {slug}")
    p = found[0]
    out = {"title": text(p["title"]["rendered"]), "excerpt": text(p["excerpt"]["rendered"]), "slug": slug,
           "image": p["_embedded"]["wp:featuredmedia"][0]["source_url"]}
    for k, v in out.items():
        if not v:
            sys.exit(f"{slug}: {k} is empty in WordPress")
    if re.search(r"(\[…\]|…|\.\.\.)$", out["excerpt"]):
        sys.exit(f"{slug}: WordPress cut the excerpt by itself; write one by hand first")
    return out


def read_min(page):
    m = re.search(r"(\d+) min", page)
    return int(m.group(1)) if m else 3


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def put(data, entry):
    data["issues"] = sorted([i for i in data["issues"] if i.get("essay") or i["date"] != entry["date"]] + [entry],
                            key=lambda i: i["date"], reverse=True)


def missing():
    newest = max(i["date"] for i in load(EN)["issues"] if not i.get("essay"))
    d, out = dt.date.fromisoformat(newest) + dt.timedelta(7), []
    while d <= dt.date.today():
        out.append(d.isoformat())
        d += dt.timedelta(7)
    print("\n".join(out) if out else "nothing missing")
    sys.exit(1 if out else 0)


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--missing", action="store_true")
    a.add_argument("--date")
    a.add_argument("--slug")
    a.add_argument("--fact", action="append", default=[])
    a = a.parse_args()
    if a.missing:
        missing()
    if not a.date or not a.slug or len(a.fact) > 3:
        sys.exit("--date, --slug and at most three --fact are needed")
    if dt.date.fromisoformat(a.date).weekday() != 0:
        sys.exit(f"{a.date} is not a Monday")

    en_page = (SITE / "stories" / a.slug / "index.html").read_text(encoding="utf-8")
    m = re.search(r'hreflang="sk" href="https://virtuse\.com/sk/stories/([^/"]+)/"', en_page)
    if not m:
        sys.exit(f"stories/{a.slug}/ has no Slovak pair; add it to stories-build/pairs.json and rebuild")
    sk_slug = m.group(1)
    sk_page = (SITE / "sk/stories" / sk_slug / "index.html").read_text(encoding="utf-8")
    e, s = post(a.slug), post(sk_slug, sk=True)

    en, sk = load(EN), load(SK)
    if any(i["slug"] == a.slug and i["date"] != a.date for i in en["issues"]):
        sys.exit(f"{a.slug} is already in the archive under another date")
    put(en, {"date": a.date, "title": e["title"], "excerpt": e["excerpt"], "slug": a.slug, "image": e["image"],
             "read_min": read_min(en_page), "author": "Ras Vasilisin", **({"facts": a.fact} if a.fact else {}), "og_image": e["image"],
             "slug_sk": sk_slug, "alt_url": f"/sk/stories/{sk_slug}/"})
    put(sk, {"date": a.date, "title": s["title"], "excerpt": s["excerpt"], "slug": sk_slug, "image": s["image"],
             "read_min": read_min(sk_page), "author": "Ras Vasilisin", "alt_url": f"/stories/{a.slug}/", "en_slug": a.slug})
    EN.write_text(json.dumps(en, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    SK.write_text(json.dumps(sk, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    for script in (ROOT / "seo-ops/news_jsonld.py", SITE / "i18n-tools/build_brief_static.py"):
        subprocess.run([sys.executable, str(script)], check=True)
    print(f"{a.date}: {e['title']} | {s['title']}")


if __name__ == "__main__":
    main()
