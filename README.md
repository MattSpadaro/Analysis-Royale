# Analysis Royale

Análise automática de partidas de Clash Royale: evolução, o que mais pesa nas derrotas, resultado contra cada carta e comparação com jogadores do topo.

- `src/js` e `src/css`: código da página, um arquivo por assunto. `npm ci && python3 scripts/build.py` gera `index.html`.
- `src/pack.js`: o formato em que as partidas viajam e ficam guardadas, usado pela página e pelo servidor. São cerca de 80 bytes por partida.
- `server/`: guarda as partidas e busca as novas sozinho, no ritmo de cada jogador.
- `scripts/collect.py`: partidas dos 200 melhores do mundo e do Brasil, quatro vezes por dia, no GitHub Actions. Cada partida fica inteira em uma release por mês (`tops-AAAA-MM`), as somas por semana ficam em `data/meta.json` e a página baixa só as 3.000 mais novas.
- `scripts/temporadas.py`: uso de cada carta no top 1.000 ao fim de cada temporada. Fonte: [SQURS](https://blog.squrs.com/clashroyale/), de Alpe. `scripts/balanceamento.py` lê os balanceamentos no site da Supercell.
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

## Uso do app (`server/src/uso.js`)

Servidor e banco separados dos das partidas, publicados com `npx wrangler deploy -c wrangler-uso.jsonc`. O app manda um pacote por visita: abas, tempo, blocos vistos, toques, envios e erros, com um código sorteado do aparelho. Não manda nome, tag nem IP, e quem quiser desliga em Como funciona. As somas aparecem em `numeros.html`. Com muita gente, o painel lê uma amostra de aparelhos, então o custo não cresce junto.

## Coleta pelo GitHub

Requer o segredo `CR_TOKEN` em Settings, Secrets and variables, Actions. A chave é criada em developer.clashroyale.com com o IP `45.79.218.79` (proxy da RoyaleAPI).

As artes ficam em `arte/` (personagens, cartas, ligas, escudos e emotes), geradas por `scripts/artes.py` a partir de RoyaleAPI/cr-api-assets, da Clash Royale Wiki e do GIPHY. `data/topo.json` é o resumo dos tops que o robô conta com o mesmo código da página (`scripts/topo.mjs`): sem ele, o celular teria de baixar e somar todas as partidas.

Este material não é oficial e não é endossado pela Supercell. Veja a [Política de Conteúdo de Fãs](https://supercell.com/en/fan-content-policy/). Arte das cartas: Supercell, via RoyaleAPI/cr-api-assets.
