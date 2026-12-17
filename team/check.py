"""Check the standalone game, including its own deterministic replay diagnostics."""
import html
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

def check(file):
    browser = (os.environ.get("STARMAP_CHROME") or shutil.which("google-chrome")
               or shutil.which("chromium") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
    if not Path(browser).is_file():
        raise RuntimeError("找不到 Chrome，请设置 STARMAP_CHROME")
    def diagnose(query):
        with tempfile.TemporaryDirectory(prefix="star-check-") as profile:
            result = subprocess.run([browser, "--headless", "--disable-background-networking",
                "--no-first-run", "--disable-extensions", "--disable-sync", "--disable-component-update",
                "--user-data-dir="+profile, "--host-resolver-rules=MAP * ~NOTFOUND",
                "--dump-dom", file.resolve().as_uri()+"?noauto=1&"+query],
                capture_output=True, timeout=130)
        match = re.search(r'<[^>]*\bid="diag"[^>]*>(.*?)</[^>]+>',result.stdout.decode("utf8","replace"),re.S)
        if result.returncode or not match:
            raise RuntimeError("Chrome 没有返回 "+query+" 诊断")
        return html.unescape(match.group(1)).strip()
    text = diagnose("selftest=1")
    hashes = re.findall(r'chk=([0-9a-f]+)',text)
    if len(hashes)!=8 or not re.search(r'frames=\d+ OK',text) or 'FAIL' in text:
        raise RuntimeError("战斗复现或自测失败 "+text[-230:])
    inv=diagnose("inv=1&ticks=4000")
    rows=re.findall(r'seed (\d+): (\{[^}]+\})',inv)
    expected=dict.fromkeys(["deadOwner","nMismatch","holdMismatch","dup","orphan"],0)
    if [k for k,v in rows]!=['3','7','11','19','42'] or any(json.loads(v)!=expected for k,v in rows):
        raise RuntimeError("领地一致性检查未通过 "+inv[:500])
    return {"hashes":hashes,"replay":text.splitlines()[-1],"invariants":len(rows)}

if __name__=="__main__":
    game=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/"network.html"
    print(json.dumps(check(game),ensure_ascii=False))
