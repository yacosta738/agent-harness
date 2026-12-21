# English adaptation of the course helper. © 2026 Palo Seco S.L.
import argparse, csv, html, json, os, re, sys, time, unicodedata


import http.client


def literal_cell(value):
    if isinstance(value, str) and value.lstrip().startswith(('=', '+', '-', '@')):
        return "'" + value
    return value

PREFIXES = {
    "es": ["cómo", "qué", "cuánto cuesta", "cuál es el mejor", "por qué", "dónde", "cuándo", "mejor", "precio"],
    "en": ["how", "what", "how much", "best", "why", "where", "when", "cost"],
}
SUFFIXES = {
    "es": ["precio", "cerca de mí", "opiniones", "urgente", "barato", "o", "vs", "para"],
    "en": ["price", "near me", "reviews", "cheap", "vs", "or", "for"],
}


def norm(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", s).strip()


def suggest(q, hl, gl):
    from urllib.parse import urlencode
    params = urlencode(dict(client="firefox", hl=hl, gl=gl, q=q))
    connection = http.client.HTTPSConnection("suggestqueries.google.com", timeout=10)
    try:
        time.sleep(1)
        connection.request("GET", "/complete/search?" + params, headers={"User-Agent":"SearchIntentMap/1.0"})
        response = connection.getresponse()
        if response.status == 429:
            raise SystemExit("Rate limited. Stop and use an approved export.")
        if response.status != 200:
            return None
        values = json.loads(response.read(262144).decode(response.headers.get_content_charset() or "utf-8"))[1]
        return [s for s in values if isinstance(s, str)] if isinstance(values,list) else None
    except (OSError, ValueError, IndexError, KeyError, TypeError, http.client.HTTPException):
        return None
    finally:
        connection.close()


def expand(a):
    if not a.online: raise SystemExit("Expansion requires --online")
    if not 1 <= a.max_queries <= 200: raise SystemExit("Choose 1 to 200 queries")
    cfg = json.load(open(a.seeds, encoding="utf-8"))
    seeds = list(dict.fromkeys(s.strip() for s in cfg["seeds"] if s.strip()))
    core = [norm(x) for x in cfg.get("core", [])] or [norm(cfg.get("business", ""))]
    hl, gl = a.hl, a.gl
    pre, suf = PREFIXES.get(hl, PREFIXES["en"]), SUFFIXES.get(hl, SUFFIXES["en"])
    requests_made = []  # (request, seed, type)
    for s in seeds:
        requests_made.append((s, s, "seed"))
        for x in suf: requests_made.append((f"{s} {x}", s, "suffix"))
    for s in seeds[: a.alphabet]:  # Add letter variants for the leading seeds.
        for c in "abcdefghijlmnoprstuv": requests_made.append((f"{s} {c}", s, "letter"))
    for n in core[:2]:
        for p in pre: requests_made.append((f"{p} {n}", n, "prefix"))
        if cfg.get("city"):
            for p in pre[:5]: requests_made.append((f"{p} {n} {cfg['city']}", n, "prefix"))
    requests_made = list(dict.fromkeys(requests_made))[: a.max_queries]
    print(f"Querying Google Autocomplete: {len(requests_made)} requests…", file=sys.stderr)
    res, failures = {}, 0
    for q, seed, kind in requests_made:
        sug = suggest(q, hl, gl)
        if sug is None: failures += 1; continue
        for s in sug:
            k = norm(s)
            if k not in res: res[k] = {"query": s, "seed": seed, "count": 0}
            res[k]["count"] += 1  # Count returns, not search volume.
    # Require a core business term.
    nuc_tokens = {t for n in core for t in n.split() if len(t) > 3}
    rel = [v for v in res.values() if not nuc_tokens or any(t in norm(v["query"]) for t in nuc_tokens)]
    rel.sort(key=lambda v: (-v["count"], v["query"]))
    os.makedirs(a.out, exist_ok=True)
    out = {"business": cfg.get("business"), "city": cfg.get("city"), "language": hl, "country": gl,
           "request_count": len(requests_made), "failed_requests": failures,
           "total_suggestions": len(res), "relevant": len(rel), "suggestions": rel}
    json.dump(out, open(os.path.join(a.out, "suggestions.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps({k: out[k] for k in ("request_count", "failed_requests", "total_suggestions", "relevant")}, ensure_ascii=False))
    if failures == len(requests_made):
        print("WARNING: No suggestions retrieved. Report the lack of evidence.", file=sys.stderr)


STAGES = [("learn", "I need information", "Informational", "#2563eb"),
            ("compare", "I am comparing options", "Consideration", "#d97706"),
            ("buy", "I am ready to buy", "Transactional", "#16a34a")]
ALIAS = {"problem": "learn", "informational": "learn", "consideration": "compare", "commercial": "compare", "transactional": "buy"}


def render(a):
    os.makedirs(a.out, exist_ok=True)
    M = json.load(open(a.map, encoding="utf-8"))
    sug_path = os.path.join(os.path.dirname(a.map), "suggestions.json")
    observed = set()
    if os.path.exists(sug_path):
        observed = {s["query"] for s in json.load(open(sug_path, encoding="utf-8"))["suggestions"]}
    e = html.escape
    pages = M.get("pages", [])
    n_observed = sum(1 for p in pages for b in p.get("queries", []) if b in observed)
    n_total = sum(len(p.get("queries", [])) for p in pages)

    def chip(b):
        real = b in observed
        st = "background:#eef2ff;color:#1e3a8a;border:1px solid #c7d2fe" if real else "background:#fff;color:#64748b;border:1px dashed #cbd5e1"
        return f'<span class="chip" style="{st}">{"" if real else "💡 "}{e(b)}</span>'

    cols = ""
    for p in pages:
        if norm(p.get("intent","")) not in set(ALIAS) | {"buy","learn","compare"}: raise ValueError("Invalid intent")
        p["intent"] = ALIAS.get(norm(p.get("intent", "")), norm(p.get("intent", "")))
    for key, label, intent, color in STAGES:
        ps = [p for p in pages if p.get("intent") == key]
        cards = ""
        for p in ps:
            h2 = "".join(f"<li>{e(x)}</li>" for x in p.get("questions", [])[:5])
            cards += f'''<div class="card"><div class="ptype">{e(p.get("type", ""))}</div><h3>{e(p["name"])}</h3>
<div class="url">{e(p.get("url", ""))}</div><div class="chips">{"".join(chip(b) for b in p.get("queries", [])[:12])}</div>
{f'<div class="qs"><b>Questions to answer</b><ul>{h2}</ul></div>' if h2 else ""}</div>'''
        cols += f'<div class="col"><div class="colh" style="border-color:{color}"><span style="background:{color}"></span>{label}<small>{intent}</small><em>{len(ps)}</em></div>{cards or "<p class=muted>—</p>"}</div>'
    ia = "".join(f"<li>{e(x)}</li>" for x in M.get("ai_questions", []))
    doc = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Search intent map · {e(M.get("business", ""))}</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#f8fafc;color:#0f172a;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:36px 3vw}}
.kick{{color:#64748b;text-transform:uppercase;letter-spacing:.12em;font-size:12px;font-weight:600}}h1{{margin:4px 0 18px;font-size:clamp(26px,3.4vw,38px)}}
.kpis{{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:20px}}.kpi{{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 18px;min-width:170px}}
.kpi span{{display:block;color:#64748b;font-size:12px}}.kpi b{{font-size:26px}}
.legend{{font-size:13px;color:#64748b;margin:0 0 18px;display:flex;gap:16px;flex-wrap:wrap;align-items:center}}
.board{{display:grid;grid-template-columns:repeat(3,minmax(280px,1fr));gap:16px;overflow-x:auto}}
.col{{display:flex;flex-direction:column;gap:12px}}.colh{{font-weight:700;font-size:15px;display:flex;align-items:center;gap:8px;padding-bottom:8px;border-bottom:3px solid}}
.colh span{{width:10px;height:10px;border-radius:50%}}.colh small{{font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:.06em;background:#f1f5f9;padding:2px 8px;border-radius:99px}}.colh em{{margin-left:auto;font-style:normal;color:#64748b;font-weight:600}}
.card{{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:16px}}.card h3{{margin:2px 0 4px;font-size:16px}}
.ptype{{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#64748b;font-weight:700}}.url{{font-family:ui-monospace,Menlo,monospace;font-size:12px;color:#2563eb;margin-bottom:10px}}
.chips{{display:flex;flex-wrap:wrap;gap:6px}}.chip{{font-size:12px;padding:4px 9px;border-radius:99px;line-height:1.3}}
.qs{{margin-top:12px;font-size:12.5px;color:#334155}}.qs ul{{margin:6px 0 0;padding-left:18px}}.qs li{{margin:3px 0}}
.ia{{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px;margin-top:20px}}.ia h2{{font-size:17px;margin:0 0 6px}}.ia li{{margin:4px 0;font-size:14px}}
.muted{{color:#94a3b8;font-size:13px}}footer{{color:#94a3b8;font-size:12px;margin-top:28px}}
</style></head><body>
<div class="kick">Search intent map</div><h1>{e(M.get("business", ""))}{(" · " + e(M["city"])) if M.get("city") else ""}</h1>
<div class="kpis"><div class="kpi"><span>Google suggestions</span><b>{n_observed}</b></div><div class="kpi"><span>Proposed pages</span><b>{len(pages)}</b></div><div class="kpi"><span>Unverified ideas</span><b>{n_total - n_observed}</b></div></div>
<div class="legend"><span class="chip" style="background:#eef2ff;color:#1e3a8a;border:1px solid #c7d2fe">Observed suggestion</span> Seen in Google Autocomplete
<span class="chip" style="background:#fff;color:#64748b;border:1px dashed #cbd5e1">💡 idea</span> Unverified AI suggestion</div>
<div class="board">{cols}</div>
{f'<div class="ia"><h2>How someone might ask ChatGPT</h2><p class="muted">Answer these longer questions in natural language.</p><ul>{ia}</ul></div>' if ia else ""}
</body></html>'''
    open(os.path.join(a.out, "map.html"), "w", encoding="utf-8").write(doc)
    with open(os.path.join(a.out, "queries.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(["page", "url", "intent", "type", "query", "observed_suggestion"])
        intent_name = {k: i for k, _, i, _ in STAGES}
        for p in pages:
            for b in p.get("queries", []): w.writerow([literal_cell(x) for x in [p["name"], p.get("url", ""), intent_name.get(p.get("intent"), p.get("intent", "")), p.get("type", ""), b, b in observed]])
    print(f"map.html and queries.csv in {a.out}: {len(pages)} pages, {n_observed} observed suggestions, {n_total - n_observed} ideas")


def main():
    ap = argparse.ArgumentParser(description="search-intent-map · © Palo Seco S.L.")
    sp = ap.add_subparsers(dest="cmd", required=True)
    e = sp.add_parser("expand"); e.add_argument("seeds"); e.add_argument("--hl", default="en"); e.add_argument("--gl", default="us")
    e.add_argument("--online", action="store_true")
    e.add_argument("--alphabet", type=int, default=3); e.add_argument("--max-queries", type=int, default=25); e.add_argument("--out", default="map_out")
    r = sp.add_parser("render"); r.add_argument("map"); r.add_argument("--out", default="map_out")
    a = ap.parse_args()
    expand(a) if a.cmd == "expand" else render(a)


if __name__ == "__main__":
    main()
