# Analysis Royale

Análise automática de partidas de Clash Royale: evolução, o que mais pesa nas derrotas, resultado contra cada carta e comparação com jogadores do topo.

- `src/js` e `src/css`: código da página, um arquivo por assunto. `npm ci && python3 scripts/build.py` gera `index.html`.
- `src/pack.js`: o formato em que as partidas viajam e ficam guardadas, usado pela página e pelo servidor. São cerca de 80 bytes por partida.
- `server/`: guarda as partidas e busca as novas sozinho, no ritmo de cada jogador.
- `scripts/collect.py`: partidas dos melhores do mundo e lista de cartas, uma vez por dia, no GitHub Actions. `scripts/balanceamento.py` lê os balanceamentos no site da Supercell.
- `scripts/copia.py` e `scripts/restaurar.py`: cópia de segurança diária, só do que mudou, e a volta dela.
- `data/jogadores.json`: profissionais para comparar, `[{"tag": "#ABC", "nome": "Fulano"}]`.

## Como nenhuma partida se perde

O jogo só mostra as últimas 30 partidas de cada pessoa, e 30 partidas levam pelo menos 90 minutos. Por isso o servidor olha cada jogador de hora em hora. Se não há partida nova, ele lê só o começo da resposta e para. Quando não cabe mais todo mundo, o intervalo cresce primeiro para quem joga menos. Contas com `fixo` maior que zero nunca são espaçadas.

## Como o servidor aguenta crescer

Cada jogador é uma linha, com as partidas recentes em um pacote. Abrir o app lê só essa linha. Quando o pacote passa de 168 partidas, as 128 mais antigas viram um bloco fechado, que nunca muda e fica em um banco de arquivo. Se um banco enche, os próximos blocos vão para o seguinte (`ARQ0`, `ARQ1`...). `node server/test/carga.mjs 10000 3` simula 10 mil jogadores por 3 dias e mostra gravações, espaço e partidas perdidas.

## Servidor (`server/`)

Guarda a chave e atende qualquer tag. Roda no plano gratuito do Cloudflare Workers, com banco D1.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/MattSpadaro/Analysis-Royale/tree/main/server)

A chave do jogo chega ao servidor pelo workflow `chave.yml`, que copia o segredo `CR_TOKEN` do repositório. O servidor confere a identidade assinada pelo GitHub e guarda a chave cifrada com o segredo `KEK`. Se trocar a chave, rode o workflow de novo.

Depois de instalar, coloque o endereço em `data/config.json` (`{"api": "https://..."}`) e rode `python3 scripts/build.py`. Teste: `cd server && npm i && npm test`.

## Coleta pelo GitHub

Requer o segredo `CR_TOKEN` em Settings, Secrets and variables, Actions. A chave é criada em developer.clashroyale.com com o IP `45.79.218.79` (proxy da RoyaleAPI).

Este material não é oficial e não é endossado pela Supercell. Veja a [Política de Conteúdo de Fãs](https://supercell.com/en/fan-content-policy/). Arte das cartas: Supercell, via RoyaleAPI/cr-api-assets.
