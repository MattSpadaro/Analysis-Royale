// Passa as contas do formato antigo (uma linha por partida) para pacotes. Apagar depois que todas passarem.
import { buscar, gravar } from './banco.js';
import { encaixar } from './coleta.js';

let feito = false;
export async function migrar(env, tag) {
  if (feito) return null;
  const velha = await env.DB.prepare(`SELECT * FROM accounts WHERE ${tag ? 'tag=?1' : "?1=''"} AND tag NOT IN (SELECT tag FROM jogadores) LIMIT 1`).bind(tag || '').first().catch(e => { if (/no such table/.test(e.message)) return null; throw e; });
  if (!velha) { if (!tag) feito = true; return null; }
  const { results } = await env.DB.prepare('SELECT j FROM battles WHERE tag=? ORDER BY t, n').bind(velha.tag).all();
  const c = await env.DB.prepare('SELECT * FROM careers WHERE tag=?').bind(velha.tag).first();
  const j = { tag: velha.tag, nome: velha.nome, criada: velha.created, vista: velha.seen, lida: velha.checked, prox: 0, ritmo: 0, furos: velha.furos || 0, formato: 4, ult: '', selo: '', na: 0, aberto: '', onde: '', perfil: c?.j ?? null, perfil_em: c?.at ?? 0 };
  await encaixar(env, j, results.map(r => { const b = JSON.parse(r.j); b.t = b.t.replace(/\.\d+Z$/, '.000Z'); return b; }));
  await gravar(env, j, null);
  if (velha.fixo) await env.DB.prepare('UPDATE jogadores SET fixo=1 WHERE tag=?').bind(j.tag).run();
  else await env.DB.prepare('INSERT OR IGNORE INTO recentes VALUES(?,?,?)').bind(j.tag, j.nome, j.vista).run();
  return buscar(env, j.tag);
}
