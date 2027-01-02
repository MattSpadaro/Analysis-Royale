import gzip, http.server, json, os, pathlib, subprocess, sys, tempfile, threading, unittest
ROOT = pathlib.Path(__file__).parent.parent
def pl(n, c, k, lost=False):
    return dict(tag="#"+n, name=n, crowns=c, kingTowerHitPoints=4800, princessTowersHitPoints=None if lost else [3000, 1000], elixirLeaked=1.234, cards=[dict(id=k+i) for i in range(8)])
def bt(t, typ="pathOfLegend", a=1, b=0, n=1):
    return dict(type=typ, battleTime=t, team=[pl("eu", a, 26000000)]*n, opponent=[pl("rival", b, 26000010, True)]*n)
LOG = [bt("20261229T100000.000Z"), bt("20261229T090000.000Z", "PvP", 0, 1), bt("20261229T080000.000Z", n=2), bt("20261229T070000.000Z", a=1, b=1), bt("20261229T060000.000Z", "clanMate"), {**bt("20261229T050000.000Z", "riverRaceDuel"), "team": [{**pl("eu",2,1), "cards": [], "rounds": [pl("eu",1,26000000), pl("eu",0,26000000)]}], "opponent": [{**pl("r",1,1), "cards": [], "rounds": [pl("r",0,26000010), pl("r",1,26000010)]}]}]
SEEN = []
sys.path.insert(0, str(ROOT / "scripts")); import collect
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(s):
        SEEN.append((s.path, s.headers["Authorization"]))
        body = {"items": [{"tag": "#AAA", "name": "topA"}, {"tag": "#BBB", "name": "topB"}]} if "pathoflegend" in s.path else {"items": [{"id": 1, "name": "X", "elixirCost": 2, "rarity": "common", "iconUrls": {"medium": "https://a/b.png"}}]} if s.path == "/cards" else LOG
        s.send_response(200); s.end_headers(); s.wfile.write(json.dumps(body).encode())
    def log_message(s, *a): pass
class T(unittest.TestCase):
    def test_all(self):
        srv = http.server.HTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
        with tempfile.TemporaryDirectory() as d:
            env = {**os.environ, "CR_BASE": f"http://127.0.0.1:{srv.server_port}", "CR_TOKEN": "x", "CR_DATA": d, "CR_ARQUIVO": d+"/novas", "no_proxy": "127.0.0.1"}
            run = lambda m: subprocess.run([sys.executable, ROOT/"scripts/collect.py", m], env=env, capture_output=True, text=True, check=True).stdout
            b = [x for r in LOG for x in map(collect.compact, collect.expand(r)) if x]
            self.assertEqual((b[0]["hp"], b[0]["ohp"], b[0]["lk"], b[0]["m"], b[1]["m"]), (8800, 4800, 1.2, "Ranqueada", "Troféus"))
            self.assertEqual([x["m"] for x in b][2:], ["Amistosa", "Guerra", "Guerra"])
            open(d+"/jogadores.json","w").write('[{"tag":"#ccc","nome":"Amigo"}]')
            self.assertIn("0 novas de 3 jogadores; 3 na página", run("tops"))
            self.assertEqual(sorted(map(tuple, (x["g"] for x in json.load(open(d+"/tops.json"))["battles"]))), [("meus",), ("mundo", "br"), ("mundo", "br")])
            # LOG é de antes do corte: já foi contado, então não entra de novo
            self.assertFalse(os.path.exists(d+"/novas")); self.assertEqual(json.load(open(d+"/meta.json"))["semanas"], {})
            LOG.insert(0, bt("20270105T100000.000Z")); self.assertIn("3 novas de 3", run("tops")); self.assertIn("0 novas de 3", run("tops"))
            w = json.load(open(d+"/meta.json"))["semanas"]["2027-01-04"]
            self.assertEqual((w["mundo"]["n"], w["mundo"]["v"], w["mundo"]["cartas"]["26000000"], w["br"]["cartas"]["26000010"], w["meus"]["n"]), (2, 2, [2, 2, 0, 0], [0, 0, 2, 0], 1))
            g = [json.loads(l) for f in os.listdir(d+"/novas") for l in gzip.open(d+"/novas/"+f, "rt")]; self.assertEqual([x["t"] for x in g], ["20270105T100000.000Z"]*3)
            run("cards"); self.assertEqual(json.load(open(d+"/cards.json")), {"1": ["X", 2, "https://a/b.png", None, None, "common"]})
        self.assertIn(("/players/%23CCC/battlelog", "Bearer x"), SEEN)
if __name__ == "__main__": unittest.main()
