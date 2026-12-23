#!/usr/bin/env python3
"""Run both agent-readiness scanners and print their raw results as one JSON."""
import json, subprocess, sys, urllib.request

def agentic(url):
    p = subprocess.run(["npx", "-y", "is-agentic@1.0.1", url, "--json"],
                       capture_output=True, text=True, timeout=240)
    data = json.loads(p.stdout)
    if "score" not in data:
        raise RuntimeError(data.get("detail") or data.get("code") or "no score")
    return data

def cloudflare(url):
    req = urllib.request.Request("https://isitagentready.com/api/scan",
        data=json.dumps({"url": url}).encode(),
        headers={"Content-Type": "application/json", "User-Agent": "agent-readiness-skill"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)

if len(sys.argv) != 2:
    sys.exit("usage: scan.py <domain>")
url = sys.argv[1] if "://" in sys.argv[1] else "https://" + sys.argv[1]
out, ok = {"target": url}, False
for name, fn in (("is_agentic", agentic), ("isitagentready", cloudflare)):
    try:
        out[name], ok = fn(url), True
    except Exception as e:
        out[name] = {"error": str(e)}
print(json.dumps(out, indent=2))
sys.exit(0 if ok else 1)
