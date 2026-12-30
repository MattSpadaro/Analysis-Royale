// Pacote de partidas: o mesmo código empacota no servidor e abre no celular.
//
// Uma partida solta ocupa uns 500 bytes de JSON, quase tudo repetido (nomes de campo, números de carta, data inteira).
// Aqui cada campo vira uma coluna, o que dá para calcular sai, e o resultado é comprimido: uns 80 bytes por partida.
// Cada pacote diz a sua versão. Campo novo entra como coluna nova; pacote antigo continua abrindo.

const PACK_VERSION = 1;
const PACK_MODES = ['Ranqueada', 'Troféus', 'Duelo', 'Amistosa', 'Guerra', 'Evento'];

// 26000072 (tropa), 27000009 (construção), 28000011 (feitiço) -> 72, 1009, 2011
const cardToShort = id => (Math.floor(id / 1e6) - 26) * 1000 + id % 1e6;
const shortToCard = n => (26 + Math.floor(n / 1000)) * 1e6 + n % 1000;
const TOWER_BASE = 159000000, BADGE_BASE = 16000000;

const timeToSeconds = t => Date.parse(t.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d).*$/, '$1-$2-$3T$4:$5:$6Z')) / 1000;
const secondsToTime = s => new Date(s * 1000).toISOString().replace(/[-:]/g, '');
const sum = list => list.reduce((a, x) => a + x, 0);
const scaled = (x, k) => x == null ? null : Math.round(x * k);

// evoluções e heróis do deck, um dígito por carta na ordem do deck: {26000072: 1} -> "001"
const formsToDigits = (deck, forms) => forms ? deck.map(id => forms[id] || 0).join('').replace(/0+$/, '') : '';
const digitsToForms = (deck, digits) => {
  const forms = {};
  [...digits].forEach((d, i) => { if (d !== '0') forms[deck[i]] = +d; });
  return forms;
};

// Partidas em ordem de tempo -> objeto de colunas
function toColumns(battles) {
  const decks = [], deckIndex = new Map(), times = battles.map(b => timeToSeconds(b.t));
  const own = battles.map(b => {
    const key = b.md.join();
    if (!deckIndex.has(key)) { deckIndex.set(key, decks.length); decks.push(b.md.map(cardToShort)); }
    return deckIndex.get(key);
  });
  const col = f => battles.map(b => f(b) ?? null);
  const towers = key => [0, 1, 2].flatMap(i => battles.map(b => b[key]?.[i] ?? null));
  // o total só fica guardado quando não é a soma das torres
  const total = (hp, tw) => col(b => b[tw] && sum(b[tw]) === b[hp] ? null : b[hp]);
  const cols = {
    t: times.map((s, i) => i ? s - times[i - 1] : s), n: col(b => b.n),
    o: col(b => b.o), ot: col(b => b.ot), og: col(b => b.og), ob: col(b => b.ob && b.ob - BADGE_BASE),
    c: col(b => b.c), oc: col(b => b.oc), m: col(b => PACK_MODES.includes(b.m) ? PACK_MODES.indexOf(b.m) : b.m), lg: col(b => b.lg),
    d: decks, md: own, od: battles.flatMap(b => b.od.map(cardToShort)),
    me: battles.map(b => formsToDigits(b.md, b.me)), oe: battles.map(b => formsToDigits(b.od, b.oe)),
    tw: towers('tw'), otw: towers('otw'), hp: total('hp', 'tw'), ohp: total('ohp', 'otw'),
    lk: col(b => scaled(b.lk, 10)), olk: col(b => scaled(b.olk, 10)), nv: col(b => scaled(b.nv, 100)), onv: col(b => scaled(b.onv, 100)),
    tr: col(b => b.tr), dt: col(b => b.dt), otr: col(b => b.otr), tp: col(b => b.tp && b.tp - TOWER_BASE), otp: col(b => b.otp && b.otp - TOWER_BASE),
  };
  for (const k in cols) if (cols[k].every(x => x === null || x === '')) delete cols[k];
  return { v: PACK_VERSION, ...cols };
}

function fromColumns(p) {
  if (!(p.v <= PACK_VERSION)) throw new Error('Pacote de versão mais nova: atualize a página');
  const count = p.t.length, decks = p.d.map(d => d.map(shortToCard)), out = [];
  const tower = (k, i) => { const w = [0, 1, 2].map(j => p[k]?.[i + j * count]).filter(x => x != null); return w.length ? w : null; };
  let time = 0;
  for (let i = 0; i < count; i++) {
    time += p.t[i];
    const at = k => p[k]?.[i] ?? null, md = decks[p.md[i]], od = p.od.slice(i * 8, i * 8 + 8).map(shortToCard);
    const tw = tower('tw', i), otw = tower('otw', i);
    const b = { t: secondsToTime(time), o: at('o'), c: at('c'), oc: at('oc'), md: [...md], od, hp: at('hp') ?? sum(tw || []), ohp: at('ohp') ?? sum(otw || []), lk: at('lk') === null ? null : at('lk') / 10, olk: at('olk') === null ? null : at('olk') / 10, m: PACK_MODES[p.m[i]] ?? p.m[i] };
    const set = (k, v) => { if (v !== null) b[k] = v; };
    if (at('me')) b.me = digitsToForms(md, p.me[i]);
    if (at('oe')) b.oe = digitsToForms(od, p.oe[i]);
    for (const k of ['tr', 'dt', 'n', 'ot', 'og', 'otr', 'lg']) set(k, at(k));
    set('ob', at('ob') === null ? null : at('ob') + BADGE_BASE);
    set('tw', tw); set('otw', otw);
    set('nv', at('nv') === null ? null : at('nv') / 100); set('onv', at('onv') === null ? null : at('onv') / 100);
    set('tp', at('tp') === null ? null : at('tp') + TOWER_BASE); set('otp', at('otp') === null ? null : at('otp') + TOWER_BASE);
    out.push(b);
  }
  return out;
}

const pump = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

// O banco devolve bytes como lista de números, o que é lento. Texto base64 passa direto, sem o servidor abrir.
async function pack(battles) {
  const bytes = await pump(new TextEncoder().encode(JSON.stringify(toColumns(battles))), new CompressionStream('deflate-raw'));
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
async function unpack(text) {
  if (!text) return [];
  const raw = atob(text), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return fromColumns(JSON.parse(new TextDecoder().decode(await pump(bytes, new DecompressionStream('deflate-raw')))));
}

export { pack, unpack, toColumns, fromColumns, timeToSeconds, secondsToTime };
