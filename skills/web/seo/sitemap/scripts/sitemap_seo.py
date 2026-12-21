# English adaptation of the course helper. © 2026 Palo Seco S.L.
import argparse, csv, gzip, io, json, os, re, sys, time
from collections import Counter, deque
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse, urldefrag
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree as ET
import http.client

UA = "SitemapSEO/1.0"
NS = "http://www.sitemaps.org/schemas/sitemap/0.9"
SKIP_EXT = re.compile(r"\.(jpe?g|png|gif|webp|svg|ico|pdf|zip|rar|mp4|mp3|avi|mov|css|js|json|xml|txt|woff2?|ttf|eot|docx?|xlsx?|pptx?)$", re.I)

def literal_cell(value):
    if isinstance(value, str) and value.lstrip().startswith(('=', '+', '-', '@')):
        return "'" + value
    return value

import socket, ipaddress

ORIGIN = None
LIMIT = 50 * 1024 * 1024




# ------------------------------------------------------------------ utilities
def norm_site(x):
    if not re.match(r"https?://", x): x = "https://" + x
    p = urlparse(x)
    return f"{p.scheme}://{p.netloc}"


def clean(u):
    u, _ = urldefrag(u.strip())
    return u


def get(url, allow_redirects=True, timeout=15):
    try:
        return bounded_get(url, timeout)
    except (ValueError, OSError, http.client.HTTPException) as e:
        return e



def bounded_get(url, timeout):
    p = urlparse(url)
    if (p.scheme not in ("https", "http") or not p.hostname or p.username is not None
        or p.port not in (None, 80, 443) or norm_site(url) != ORIGIN
        or any(c.isspace() or ord(c)<32 or c==chr(92) for c in url)):
        raise ValueError("Outside approved origin")
    for item in socket.getaddrinfo(p.hostname, p.port or 443):
        addr = ipaddress.ip_address(item[4][0])
        if not addr.is_global or addr.is_multicast:
            raise ValueError("Public destinations only")
    from types import SimpleNamespace
    from urllib.parse import urlsplit, quote
    # Keep TLS hostname verification while connecting to the checked numeric address.
    transport = http.client.HTTPSConnection if p.scheme == "https" else http.client.HTTPConnection
    conn = transport(p.hostname, p.port, timeout=timeout)
    conn._create_connection = lambda endpoint, *args, **kwargs: socket.create_connection((str(addr), endpoint[1]), *args, **kwargs)
    try:
        parts = urlsplit(url)
        path = quote(parts.path or "/", safe="/%:@!$&'()*+,;=-._~")
        if parts.query:
            path += "?" + quote(parts.query, safe="&=/%+?:,;@")
        conn.request("GET", path, headers={"User-Agent":UA,"Accept-Encoding":"identity"})
        r = conn.getresponse()
        data = r.read(LIMIT+1)
        if len(data)>LIMIT: raise ValueError("Response too large")
        try: text=data.decode(r.headers.get_content_charset() or "utf-8", "replace")
        except LookupError: text=data.decode("utf-8", "replace")
        return SimpleNamespace(status_code=r.status, content=data, headers=r.headers, text=text)
    finally:
        conn.close()

class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(); self.links = []; self.robots = ""; self.canonical = None; self.title = ""; self._t = False
    def handle_starttag(self, tag, a):
        a = dict(a)
        if tag == "a" and a.get("href"): self.links.append(a["href"])
        elif tag == "meta" and (a.get("name") or "").lower() in ("robots", "googlebot"): self.robots += " " + (a.get("content") or "").lower()
        elif tag == "link" and "canonical" in (a.get("rel") or "").lower() and a.get("href"): self.canonical = a["href"]
        elif tag == "title": self._t = True
    def handle_endtag(self, tag):
        if tag == "title": self._t = False
    def handle_data(self, d):
        if self._t: self.title += d


def check(url, robots):
    """SEO status, destination, indexability and reason."""

    res = {"url": url, "status": None, "destination": "", "indexable": False, "reason": "", "canonical": "", "lastmod_http": "", "links": []}
    if robots and not robots.can_fetch("SitemapSEO", url):
        res["reason"] = "blocked by robots.txt"; return res
    r = get(url, allow_redirects=False)
    if isinstance(r, Exception):
        res["reason"] = f"connection error ({type(r).__name__})"; return res
    res["status"] = r.status_code
    if 300 <= r.status_code < 400:
        res["destination"] = urljoin(url, r.headers.get("Location", "")); res["reason"] = f"redirect ({r.status_code})"; return res
    if r.status_code != 200:
        res["reason"] = f"error {r.status_code}"; return res
    if robots and not robots.can_fetch("Googlebot", url):
        res["reason"] = "blocked by robots.txt"; return res
    ctype = r.headers.get("Content-Type", "")
    if "html" not in ctype:
        res["reason"] = f"non-HTML ({ctype.split(';')[0]})"; return res
    xr = r.headers.get("X-Robots-Tag", "").lower()
    p = PageParser()
    try: p.feed(r.text)
    except Exception: pass
    res["links"] = p.links
    res["title"] = re.sub(r"\s+", " ", p.title).strip()[:120]
    res["lastmod_http"] = r.headers.get("Last-Modified", "")
    if "noindex" in xr or "noindex" in p.robots:
        res["reason"] = "noindex"; return res
    if p.canonical:
        can = clean(urljoin(url, p.canonical)); res["canonical"] = can
        if can.rstrip("/") != url.rstrip("/") or urlparse(can).scheme != urlparse(url).scheme:
            res["reason"] = "canonical points elsewhere"; return res
    res["indexable"] = True
    return res


def check_many(urls, robots, workers=2):
    out = []
    with ThreadPoolExecutor(workers) as ex:
        for i, r in enumerate(ex.map(lambda u: check(u, robots), urls), 1):
            out.append(r)
            if i % 50 == 0: print(f"  … {i}/{len(urls)} URLs checked", file=sys.stderr)
    return out


def load_robots(site):
    rp = RobotFileParser(); txt = ""
    r = get(site + "/robots.txt")
    if not isinstance(r, Exception) and r.status_code == 200:
        txt = r.text; rp.parse(txt.splitlines())
    elif getattr(r, "status_code", None) in (404,410):
        rp.parse([])
    else:
        raise SystemExit("Could not verify robots.txt. Use offline mode.")
    sitemaps = re.findall(r"(?im)^\s*sitemap:\s*(\S+)", txt)
    return rp, txt, sitemaps


# ------------------------------------------------------------------ read sitemap
def fetch_xml(src, local=False):
    if local and os.path.isfile(src):
        if os.path.getsize(src)>LIMIT: raise ValueError("File too large")
        raw = open(src, "rb").read(); size = len(raw)
    else:
        r = get(src)
        if isinstance(r, Exception) or r.status_code != 200: return None, 0, f"inaccessible ({getattr(r, 'status_code', type(r).__name__)})"
        raw = r.content; size = len(raw)
    if raw[:2] == b"\x1f\x8b": raw = gzip.GzipFile(fileobj=io.BytesIO(raw)).read(LIMIT+1)
    size = len(raw)
    if size > LIMIT or b"<!DOCTYPE" in raw.upper() or b"\x00" in raw: raise ValueError("Unsupported XML or size")
    try: return ET.fromstring(raw), size, ""
    except ET.ParseError as e: return None, size, f"malformed XML ({e})"


def read_sitemap(src, seen=None, depth=0):
    """Return URL entries and file details."""
    seen = seen or set()
    if src in seen: return [], []
    if depth > 3 or len(seen) >= 100: raise ValueError("Sitemap traversal limit reached")
    seen.add(src)
    root, size, err = fetch_xml(src, depth == 0 and src == LOCAL_INPUT)
    files = [{"file": src, "bytes": size, "error": err, "type": "", "urls": 0}]
    if root is None: return [], files
    tag = root.tag.split("}")[-1]
    files[0]["type"] = tag
    entries = []
    if tag == "sitemapindex":
        for sm in root.iter(f"{{{NS}}}sitemap"):
            loc = (sm.findtext(f"{{{NS}}}loc") or "").strip()
            if loc:
                e, f = read_sitemap(loc, seen, depth + 1); entries += e; files += f
    else:
        for u in root.iter(f"{{{NS}}}url"):
            loc = (u.findtext(f"{{{NS}}}loc") or "").strip()
            if loc: entries.append({"loc": loc, "lastmod": (u.findtext(f"{{{NS}}}lastmod") or "").strip(), "file": src})
        files[0]["urls"] = len(entries)
    return entries, files


def find_sitemap(site, robots_sitemaps):
    cands = robots_sitemaps + [site + p for p in ("/sitemap.xml", "/sitemap_index.xml", "/wp-sitemap.xml", "/sitemap-index.xml", "/sitemap/sitemap.xml")]
    for c in cands:
        r = get(c)
        if not isinstance(r, Exception) and r.status_code == 200 and (b"<urlset" in r.content[:2000] or b"<sitemapindex" in r.content[:2000] or r.content[:2] == b"\x1f\x8b"):
            return c, c in robots_sitemaps
    return None, False


# ------------------------------------------------------------------ crawl
def crawl(site, robots, max_pages=500, workers=2):
    host = urlparse(site).netloc
    start = site + "/"
    queue, seen, results = deque([start]), {start}, []
    while queue and len(results) < max_pages:
        batch = [queue.popleft() for _ in range(min(workers * 2, len(queue), max_pages - len(results)))]
        for r in check_many(batch, robots, workers):
            results.append(r)
            targets = r["links"] + ([r["destination"]] if r["destination"] else [])
            for h in targets:
                u = clean(urljoin(r["url"], h))
                pu = urlparse(u)
                if pu.scheme not in ("http", "https") or pu.netloc != host or SKIP_EXT.search(pu.path): continue
                if u not in seen:
                    seen.add(u); queue.append(u)
        print(f"  … {len(results)} pages crawled, {len(queue)} queued", file=sys.stderr)
    return results, len(queue) > 0


# ------------------------------------------------------------------ output
def iso_lastmod(http_date):
    try: return datetime.strptime(http_date, "%a, %d %b %Y %H:%M:%S %Z").strftime("%Y-%m-%d")
    except Exception: return ""


def write_sitemaps(urls, out, site, lastmods):
    """Split sorted URLs by count. Return generated filenames."""
    urls = sorted(set(urls), key=lambda u: (u.count("/"), u))
    parts = [urls[i:i + 50000] for i in range(0, len(urls), 50000)] or [[]]
    files = []
    for n, part in enumerate(parts, 1):
        lines = ['<?xml version="1.0" encoding="UTF-8"?>', f'<urlset xmlns="{NS}">']
        for u in part:
            lm = lastmods.get(u, "")
            if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", lm or ""): lm = ""
            loc = u.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            lines.append(f"  <url><loc>{loc}</loc>" + (f"<lastmod>{lm}</lastmod>" if lm else "") + "</url>")
        lines.append("</urlset>")
        name = "sitemap.xml" if len(parts) == 1 else f"sitemap-{n}.xml"
        if len(("\n".join(lines)+"\n").encode()) > LIMIT: raise ValueError("Split into smaller sitemap files")
        open(os.path.join(out, name), "w", encoding="utf-8").write("\n".join(lines) + "\n")
        files.append(name)
    if len(parts) > 1:
        idx = ['<?xml version="1.0" encoding="UTF-8"?>', f'<sitemapindex xmlns="{NS}">'] + \
              [f"  <sitemap><loc>{site}/{f}</loc></sitemap>" for f in files] + ["</sitemapindex>"]
        open(os.path.join(out, "sitemap_index.xml"), "w", encoding="utf-8").write("\n".join(idx) + "\n")
        files.insert(0, "sitemap_index.xml")
    return files


def save_csv(rows, path):
    keys = ["url", "in_sitemap", "status", "indexable", "reason", "destination", "canonical", "lastmod_sitemap", "sitemap_file"]
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=keys, extrasaction="ignore"); w.writeheader(); w.writerows({k: literal_cell(v) for k,v in row.items()} for row in rows)


# ------------------------------------------------------------------ modes
def audit(a):
    src = a.target
    is_file = os.path.exists(src)
    site = norm_site(src) if not is_file else (norm_site(a.site) if a.site else None)
    robots, robots_txt, robots_sms = load_robots(site) if site else (None, "", [])
    R = {"mode": "audit", "site": site, "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"), "issues": [], "warnings": []}
    sm_url = src if (is_file or src.rstrip("/").endswith((".xml", ".gz")) or "sitemap" in urlparse(src).path) else None
    in_robots = False
    if not sm_url:
        sm_url, in_robots = find_sitemap(site, robots_sms)
    else:
        in_robots = sm_url in robots_sms
    R["robots_txt"] = {"exists": bool(robots_txt), "declared_sitemaps": robots_sms,
                       "blocks_all": bool(re.search(r"(?ims)user-agent:\s*\*.*?^\s*disallow:\s*/\s*$", robots_txt))}
    if R["robots_txt"]["blocks_all"]:
        R["issues"].append({"severity": "critical", "issue": "Check for a site-wide robots.txt block (Disallow: /)", "action": "Review 'Disallow: /' and verify whether this is staging."})
    if not sm_url:
        R["issues"].append({"severity": "critical", "issue": "No sitemap found in robots.txt or common locations",
                               "action": "Create a CMS or generated sitemap and declare it in robots.txt and Search Console."})
        R["sitemap"] = None
        if a.crawl:
            pages, trunc = crawl(site, robots, a.crawl)
            R["crawl"] = {"pages": len(pages), "eligible": sum(p["indexable"] for p in pages), "truncated": trunc}
            save_csv([{**p, "in_sitemap": False} for p in pages], os.path.join(a.out, "urls.csv"))
        return R
    if site and not in_robots and not is_file:
        R["issues"].append({"severity": "medium", "issue": "Sitemap missing from robots.txt",
                               "action": f"Append to robots.txt: Sitemap: {sm_url}"})
    print(f"Reading sitemap {sm_url}", file=sys.stderr)
    entries, files = read_sitemap(sm_url)
    R["sitemap"] = {"url": sm_url, "files": files, "total_urls": len(entries)}
    for f in files:
        if f["error"]: R["issues"].append({"severity": "high", "issue": f"Sitemap {f['file']}: {f['error']}", "action": "Fix or regenerate this file."})
        if f["urls"] > 50000 or f["bytes"] > 50 * 1024 * 1024:
            R["issues"].append({"severity": "high", "issue": f"{f['file']} exceeds 50,000 URLs or 50 MB", "action": "Split into multiple sitemaps with an index."})
    locs = [e["loc"] for e in entries]
    dups = [u for u, c in Counter(locs).items() if c > 1]
    if dups: R["issues"].append({"severity": "low", "issue": f"{len(dups)} duplicate sitemap URLs", "action": "Keep each URL once.", "examples": dups[:5]})
    if site:
        host = urlparse(site).netloc
        foreign = [u for u in locs if urlparse(u).netloc != host]
        if foreign: R["issues"].append({"severity": "high", "issue": f"{len(foreign)} URLs on another host or www variant", "action": f"All URLs must start with {site}.", "examples": foreign[:5]})
        http = [u for u in locs if u.startswith("http://") and site.startswith("https://")]
        if http: R["issues"].append({"severity": "high", "issue": f"{len(http)} HTTP URLs on an HTTPS site", "action": "Use HTTPS consistently.", "examples": http[:5]})
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    lms = [e["lastmod"] for e in entries if e["lastmod"]]
    fut = [e["loc"] for e in entries if e["lastmod"] and e["lastmod"][:10] > today]
    if fut: R["issues"].append({"severity": "low", "issue": f"{len(fut)} URLs with future lastmod", "action": "Use the actual last modification date.", "examples": fut[:5]})
    if lms and len(set(l[:10] for l in lms)) == 1 and len(lms) > 20:
        R["warnings"].append("Identical lastmod values across all URLs. Verify that the dates are genuine.")
    if entries and not lms:
        R["warnings"].append("No lastmod available. Accurate dates are optional and can help identify updates.")
    uniq = list(dict.fromkeys(locs))
    sample = uniq[: a.max_check]
    if len(uniq) > len(sample): R["warnings"].append(f"Checked {len(sample)} of {len(uniq)} URLs. Increase --max-check for more.")
    print(f"Checking {len(sample)} URLs…", file=sys.stderr)
    checks = {c["url"]: c for c in check_many(sample, robots)}
    bad = Counter(c["reason"] for c in checks.values() if not c["indexable"])
    for reason, n in bad.most_common():
        ej = [u for u, c in checks.items() if c["reason"] == reason][:5]
        grav = "high" if reason.startswith(("error", "noindex", "blocked", "canonical")) else "medium"
        acc = {"redirect": "Use the final URL or remove it.", "noindex": "Remove from the sitemap or review noindex if this page should rank.",
               "canonical": "List only the canonical URL.", "blocked": "Remove it or review the robots.txt block.",
               "error": "Review whether it should exist. Consider a relevant redirect if removed."}
        R["issues"].append({"severity": grav, "issue": f"{n} sitemap URLs failed eligibility checks: {reason}",
                               "action": next((v for k, v in acc.items() if reason.startswith(k)), "Review."), "examples": ej})
    R["url_summary"] = {"checked": len(checks), "eligible": sum(c["indexable"] for c in checks.values()), "ineligible": sum(not c["indexable"] for c in checks.values())}
    rows = [{**checks.get(e["loc"], {"url": e["loc"]}), "in_sitemap": True, "lastmod_sitemap": e["lastmod"], "sitemap_file": e["file"]} for e in entries if e["loc"] in checks]
    if a.crawl and site:
        print(f"Crawling up to {a.crawl} pages to find missing URLs…", file=sys.stderr)
        pages, trunc = crawl(site, robots, a.crawl)
        inset = {u.rstrip("/") for u in locs}
        missing = [p for p in pages if p["indexable"] and p["url"].rstrip("/") not in inset]
        R["crawl"] = {"pages": len(pages), "eligible": sum(p["indexable"] for p in pages), "truncated": trunc}
        if missing:
            R["issues"].append({"severity": "medium", "issue": f"{len(missing)} eligible pages missing from the sitemap",
                                   "action": "Add them or review whether they should be noindex.", "examples": [p["url"] for p in missing[:10]]})
        rows += [{**p, "in_sitemap": False} for p in missing]
        if trunc: R["warnings"].append(f"Stopped at {a.crawl} pages. More URLs may be missing.")
    save_csv(rows, os.path.join(a.out, "urls.csv"))
    # corrected sitemap with checked eligible pages and missing URLs
    fixed = [u for u, c in checks.items() if c["indexable"]] + [r["url"] for r in rows if not r.get("in_sitemap") and r.get("indexable")]
    lm = {e["loc"]: e["lastmod"][:10] for e in entries if e["lastmod"] and e["lastmod"][:10] <= today}
    for r in rows:
        if not r.get("in_sitemap") and r.get("lastmod_http"): lm.setdefault(r["url"], iso_lastmod(r["lastmod_http"]))
    if fixed and len(sample) == len(uniq) and not any(f["error"] for f in files) and not any(c["status"] is None for c in checks.values()):
        os.makedirs(os.path.join(a.out, "corrected"), exist_ok=True)
        R["corrected_sitemap"] = ["corrected/" + f for f in write_sitemaps(fixed, os.path.join(a.out, "corrected"), site or "", lm)]
    return R


def generate(a, urls=None):
    site = norm_site(a.target)
    robots, robots_txt, _ = load_robots(site)
    R = {"mode": "generation" if urls is None else "from_list", "site": site, "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"), "issues": [], "warnings": []}
    if re.search(r"(?ims)user-agent:\s*\*.*?^\s*disallow:\s*/\s*$", robots_txt):
        R["issues"].append({"severity": "critical", "issue": "Check for a site-wide robots.txt block (Disallow: /)", "action": "Review the root block."})
    if urls is None:
        print(f"Crawling {site} (up to {a.max} pages)…", file=sys.stderr)
        pages, trunc = crawl(site, robots, a.max)
        if trunc: R["warnings"].append(f"Stopped at {a.max} pages. Increase --max for a larger site.")
    else:
        print(f"Checking {len(urls)} listed URLs…", file=sys.stderr)
        pages = check_many(urls, robots)
    ok = [p for p in pages if p["indexable"]]
    lm = {p["url"]: iso_lastmod(p["lastmod_http"]) for p in ok if p.get("lastmod_http")}
    excl = Counter(p["reason"] for p in pages if not p["indexable"])
    R["url_summary"] = {"reviewed": len(pages), "included": len(ok), "excluded": dict(excl)}
    if not lm: R["warnings"].append("No Last-Modified header available. Omit unknown dates.")
    if not ok or any(p["reason"].startswith("connection error") for p in pages): raise ValueError("No complete inventory. Review input and connectivity.")
    R["files"] = write_sitemaps([p["url"] for p in ok], a.out, site, lm)
    save_csv([{**p, "in_sitemap": p["indexable"]} for p in pages], os.path.join(a.out, "urls.csv"))
    R["next_steps"] = [f"Upload {R['files'][0]} to the root: {site}/{R['files'][0]}",
                             f"Add to robots.txt: Sitemap: {site}/{R['files'][0]}",
                             "Submit in Search Console › Sitemaps",
                             "Regenerate after publishing or removing pages, or use the CMS sitemap."]
    return R


def report_md(R):
    L = [f"# Sitemap · {R.get('site') or ''}", f"Date: {R['date']} · Mode: {R['mode']}", ""]
    if R.get("sitemap"): L.append(f"**Sitemap:** {R['sitemap']['url']} · {R['sitemap']['total_urls']} URLs in {len(R['sitemap']['files'])} file(s)")
    if R.get("url_summary"): L.append("**URLs:** " + ", ".join(f"{k}: {v}" for k, v in R["url_summary"].items()))
    L += ["", "## Issues"]
    order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    for p in sorted(R["issues"], key=lambda p: order.get(p["severity"], 9)):
        L.append(f"- **[{p['severity']}]** {p['issue']} → {p['action']}")
        for e in p.get("examples", [])[:5]: L.append(f"  - {e}")
    if not R["issues"]: L.append("- None. ✅")
    if R["warnings"]: L += ["", "## Warnings"] + [f"- {x}" for x in R["warnings"]]
    if R.get("files") or R.get("corrected_sitemap"): L += ["", "## Generated files"] + [f"- {f}" for f in (R.get("files") or R.get("corrected_sitemap"))]
    if R.get("next_steps"): L += ["", "## Next steps"] + [f"{i}. {s}" for i, s in enumerate(R["next_steps"], 1)]

    return "\n".join(L) + "\n"


def main():
    ap = argparse.ArgumentParser(description="sitemap · audit and generate sitemaps · © Palo Seco S.L.")
    ap.add_argument("--online", action="store_true")
    ap.add_argument("mode", choices=["offline", "audit", "generate", "from-list"])
    ap.add_argument("target", help="domain, sitemap URL or XML file")
    ap.add_argument("input_list", nargs="?", help="URL file (from-list only)")
    ap.add_argument("--site", help="domain when auditing a local file")
    ap.add_argument("--crawl", type=int, default=0, help="audit: crawl N pages to find missing pages")
    ap.add_argument("--max", type=int, default=2000, help="generate: maximum pages to crawl")
    ap.add_argument("--max-check", type=int, default=2000, help="audit: maximum sitemap URLs to check")
    ap.add_argument("--out", default="sitemap_out")
    global ORIGIN, LOCAL_INPUT
    a = ap.parse_args()
    if a.mode == "offline":
        if not os.path.isfile(a.target): ap.error("Select a local XML file")
        root, size, error = fetch_xml(a.target, True)
        if error: ap.error(error)
        tag = root.tag.split("}")[-1]
        if root.tag not in ("{"+NS+"}urlset", "{"+NS+"}sitemapindex"): ap.error("Invalid sitemap root or namespace")
        entries = list(root)
        urls = [(e.findtext("{"+NS+"}loc") or "").strip() for e in entries]
        dates = [(e.findtext("{"+NS+"}lastmod") or "").strip() for e in entries]
        def bad_date(date):
            if not date: return False
            try: return datetime.fromisoformat(date.replace("Z","+00:00")).date()>datetime.now(timezone.utc).date()
            except ValueError: return True
        report = dict(mode="offline", kind=tag, bytes=size, count=len(urls), duplicates=len(urls)-len(set(urls)),
                      hosts=sorted({urlparse(u).netloc for u in urls}), http=sum(u.startswith("http://") for u in urls),
                      invalid_urls=sum(not urlparse(u).hostname or urlparse(u).scheme not in ("https","http") for u in urls),
                      invalid_or_future_dates=sum(map(bad_date,dates)), over_count_limit=len(urls)>50000,
                      network_checks="not performed", indexability="unknown")
        os.makedirs(a.out,exist_ok=True)
        with open(os.path.join(a.out,"report.json"),"x",encoding="utf-8") as f: json.dump(report,f,indent=2)
        print(json.dumps(report,indent=2))
        return
    if not a.online: ap.error("Online requests require --online")
    if a.mode=="from-list" and not a.input_list: ap.error("Missing input list")
    LOCAL_INPUT = a.target if a.mode=="audit" and os.path.isfile(a.target) else None
    if LOCAL_INPUT and not a.site: ap.error("--site required for online checks")
    ORIGIN = norm_site(a.site if LOCAL_INPUT else a.target)
    os.makedirs(a.out, exist_ok=True)
    t = time.time()
    if a.mode == "audit": R = audit(a)
    elif a.mode == "generate": R = generate(a)
    else:
        txt = open(a.input_list, encoding="utf-8-sig").read()
        urls = list(dict.fromkeys(clean(u) for u in re.findall(r"https?://[^\s,;\"'<>]+", txt)))
        R = generate(a, urls)
    R["seconds"] = round(time.time() - t, 1)
    json.dump(R, open(os.path.join(a.out, "report.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    open(os.path.join(a.out, "report.md"), "w", encoding="utf-8").write(report_md(R))
    print(report_md(R))


if __name__ == "__main__":
    main()

