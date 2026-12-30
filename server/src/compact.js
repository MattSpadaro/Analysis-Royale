// Mesma conversão de scripts/collect.py: API oficial -> formato do app.
const MODES = { pathOfLegend: 'Ranqueada', PvP: 'Troféus', competitiveDuel: 'Duelo', clanMate: 'Amistosa', friendly: 'Amistosa' };
const mode = b => { const k = b.type || ''; return k.startsWith('riverRace') ? 'Guerra' : k === 'trail' && b.gameMode?.name === 'Ladder' ? 'Troféus' : MODES[k] || 'Evento' };

export function expand(b) {
  if (b.team?.length !== 1 || b.opponent?.length !== 1) return [];
  const [me] = b.team, [op] = b.opponent;
  if (me.rounds?.length && op.rounds?.length)
    return me.rounds.slice(0, op.rounds.length).map((r, i) => ({ ...b, round: i + 1, team: [{ ...me, ...r }], opponent: [{ ...op, ...op.rounds[i] }] }));
  return [b];
}

const side = p => ({
  c: p.crowns,
  hp: (p.kingTowerHitPoints || 0) + (p.princessTowersHitPoints || []).reduce((a, x) => a + x, 0),
  // vida de cada torre de pé: [Rei, princesas...]
  tw: p.kingTowerHitPoints == null ? null : [p.kingTowerHitPoints, ...(p.princessTowersHitPoints || [])],
  lk: p.elixirLeaked == null ? null : Math.round(p.elixirLeaked * 10) / 10,
  d: p.cards.map(c => c.id),
  // nível médio como o jogo mostra: toda carta no máximo vira 16
  nv: p.cards.every(c => c.level && c.maxLevel) ? Math.round(p.cards.reduce((a, c) => a + c.level + 16 - c.maxLevel, 0) / p.cards.length * 100) / 100 : null,
  e: Object.fromEntries(p.cards.filter(c => c.evolutionLevel).map(c => [c.id, c.evolutionLevel])),
});

export function compact(b) {
  const me = b.team[0], op = b.opponent[0];
  if (me.cards?.length !== 8 || op.cards?.length !== 8 || me.crowns === op.crowns) return null;
  const x = side(me), y = side(op);
  const out = { t: b.battleTime.replace(/\.\d+Z$/, '.000Z'), o: op.name, c: x.c, oc: y.c, md: x.d, od: y.d, hp: x.hp, ohp: y.hp, lk: x.lk, olk: y.lk, m: mode(b) };
  if (Object.keys(x.e).length) out.me = x.e;
  if (Object.keys(y.e).length) out.oe = y.e;
  if (me.startingTrophies != null) out.tr = me.startingTrophies;
  if (me.trophyChange != null) out.dt = me.trophyChange;
  if (b.round) out.n = b.round;
  // identidade do rival e o que torna a comparação justa
  if (op.tag) out.ot = op.tag.replace('#', '');
  if (op.clan?.name) out.og = op.clan.name;
  if (op.clan?.badgeId) out.ob = op.clan.badgeId;
  if (op.startingTrophies != null) out.otr = op.startingTrophies;
  if (x.tw) out.tw = x.tw;
  if (y.tw) out.otw = y.tw;
  if (x.nv != null) out.nv = x.nv;
  if (y.nv != null) out.onv = y.nv;
  // tropa de torre de cada lado e a liga da ranqueada
  if (me.supportCards?.[0]?.id) out.tp = me.supportCards[0].id;
  if (op.supportCards?.[0]?.id) out.otp = op.supportCards[0].id;
  if (b.leagueNumber) out.lg = b.leagueNumber;
  return out;
}

// Carreira do jogador, só o que o app mostra.
export function career(p, clan) {
  const badge = n => (p.badges || []).find(b => b.name === n), y = badge('YearsPlayed');
  const L = clan?.memberList || [], eu = L.find(m => m.tag === p.tag), pos = f => eu && 1 + L.filter(m => f(m) > f(eu)).length;
  const now = p.currentPathOfLegendSeasonResult, last = p.lastPathOfLegendSeasonResult;
  const out = {
    cla: p.clan?.name, esc: p.clan?.badgeId, cargo: p.role, anos: y?.level, dias: y?.progress, v: p.wins, d: p.losses, b: p.battleCount, tc: p.threeCrownWins,
    rec: Math.max(p.bestTrophies || 0, ...Object.entries(p.progress || {}).filter(([k]) => k.startsWith('seasonal-trophy-road')).map(([, x]) => x.bestTrophies || 0)),
    liga: p.bestPathOfLegendSeasonResult?.leagueNumber, fav: p.currentFavouriteCard?.id, nivel: p.collectionLevel, doa: p.totalDonations, des: p.challengeMaxWins,
    // coleção: cartas que tem e quantas estão no máximo; ligas da ranqueada; lugar no clã
    col: p.cards?.length, mx: p.cards?.filter(c => c.level && c.level === c.maxLevel).length,
    lga: now?.leagueNumber, lgp: last?.leagueNumber,
    cn: eu && L.length, cr: pos(m => m.trophies || 0), cd: pos(m => m.donations || 0), cds: eu?.donations,
    band: badge('BannerCollection')?.progress, emo: badge('EmoteCollection')?.progress,
    ms: (p.badges || []).filter(b => b.name?.startsWith('Mastery') && b.level && b.level === b.maxLevel).map(b => b.iconUrls?.large?.match(/playerbadges\/512\/([\w-]+)\.png$/)?.[1]).filter(Boolean),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v != null));
}
