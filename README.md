# Analysis Royale

Análise automática de partidas de Clash Royale: evolução, o que mais pesa nas derrotas, resultado contra cada carta e comparação com jogadores do topo.

- `scripts/collect.py`: coleta pela API oficial (sem IA). Roda no GitHub Actions a cada hora; tops, uma vez por dia.
- `src/`: código da página. `python3 scripts/build.py` gera `index.html`.
- `data/contas.json`: contas acompanhadas, `[{"tag": "#ABC"}]`. Salvar o arquivo já dispara a coleta. Link de cada conta: `?p=TAG`.
- `data/p/`: partidas coletadas de cada conta. `data/jogadores.json` lista os jogadores escolhidos: `[{"tag": "#ABC", "nome": "Fulano"}]`.
- `python3 tests/test_collect.py`: testes do coletor.

## Servidor (`server/`)

Guarda a chave e atende qualquer tag. Roda no plano gratuito do Cloudflare Workers, com banco D1.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/MattSpadaro/Analysis-Royale/tree/main/server)

A chave do jogo chega ao servidor pelo workflow `chave.yml`, que copia o segredo `CR_TOKEN` do repositório. O servidor confere a identidade assinada pelo GitHub e guarda a chave cifrada com o segredo `KEK`. Se trocar a chave, rode o workflow de novo.

Depois de instalar, coloque o endereço em `data/config.json` (`{"api": "https://..."}`) e rode `python3 scripts/build.py`. Sem servidor, a página mostra só as contas de `data/contas.json`. Teste: `cd server && npm i && npm test`.

## Coleta pelo GitHub

Requer o segredo `CR_TOKEN` em Settings, Secrets and variables, Actions. A chave é criada em developer.clashroyale.com com o IP `45.79.218.79` (proxy da RoyaleAPI).

Este material não é oficial e não é endossado pela Supercell. Veja a [Política de Conteúdo de Fãs](https://supercell.com/en/fan-content-policy/). Arte das cartas: Supercell, via RoyaleAPI/cr-api-assets.
