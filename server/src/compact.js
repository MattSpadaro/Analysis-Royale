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
  lk: p.elixirLeaked == null ? null : Math.round(p.elixirLeaked * 10) / 10,
  d: p.cards.map(c => c.id),
  e: Object.fromEntries(p.cards.filter(c => c.evolutionLevel).map(c => [c.id, c.evolutionLevel])),
});

export function compact(b) {
  const me = b.team[0], op = b.opponent[0];
  if (me.cards?.length !== 8 || op.cards?.length !== 8 || me.crowns === op.crowns) return null;
  const x = side(me), y = side(op);
  const out = { t: b.battleTime, o: op.name, c: x.c, oc: y.c, md: x.d, od: y.d, hp: x.hp, ohp: y.hp, lk: x.lk, olk: y.lk, m: mode(b) };
  if (Object.keys(x.e).length) out.me = x.e;
  if (Object.keys(y.e).length) out.oe = y.e;
  if (me.startingTrophies != null) out.tr = me.startingTrophies;
  if (me.trophyChange != null) out.dt = me.trophyChange;
  if (b.round) out.n = b.round;
  return out;
}
