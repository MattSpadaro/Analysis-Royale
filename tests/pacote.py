"""Monta a resposta do servidor (/j/TAG) a partir de partidas soltas, com o mesmo código que o servidor usa."""
import json, pathlib, subprocess
JS = """import {pack} from '%s';let s='';for await(const c of process.stdin)s+=c;const L=JSON.parse(s).sort((a,b)=>a.t<b.t?-1:1),B=[];
while(L.length>=168)B.push(await pack(L.splice(0,128)));console.log(JSON.stringify({fechados:B.length,blocos:B,aberto:L.length?await pack(L):''}))"""
def ficha(tag, nome, battles, **extra):
    r = subprocess.run(["node", "--input-type=module", "-e", JS % (pathlib.Path(__file__).parent.parent / "src/pack.js")], input=json.dumps(battles), capture_output=True, text=True, check=True)
    return dict(tag=tag, nome=nome, at="2026-12-29T18:00:00Z", desde=0, **json.loads(r.stdout), **extra)
def pagina(f, url):
    """Só os blocos que o celular ainda não tem, até 40 por resposta."""
    b = int(url.split("b=")[1]) if "b=" in url else 0
    return {**f, "desde": b, "blocos": f["blocos"][b:b + 40]}
