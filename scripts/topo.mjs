// Conta as partidas dos tops com o mesmo código da página e grava data/topo.json. Assim o celular não baixa nem soma nada.
import { readFileSync, writeFileSync } from 'node:fs';
const raiz = new URL('../', import.meta.url);
const ler = f => readFileSync(new URL(f, raiz), 'utf8');
const CARDS = JSON.parse(ler('src/cards.json'));
for (const [i, c] of Object.entries(JSON.parse(ler('data/cards.json')))) CARDS[i] ??= [c[0], c[1], c[0]];
const codigo = ler('src/js/metricas.js') + ler('src/js/topo.js') + ';return resumeTopo';
const d = new Function('CARDS', codigo)(CARDS)(JSON.parse(ler('data/tops.json')).battles);
const curto = (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toFixed(4) : v);
writeFileSync(new URL('data/topo.json', raiz), JSON.stringify(d, curto));
console.log('topo.json:', d.mundo.n, 'partidas do mundo,', d.br.n, 'do Brasil');
