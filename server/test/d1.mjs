// Banco D1 de mentira em cima do SQLite do Node: mesmas chamadas, e conta o que a Cloudflare cobra.
import { DatabaseSync } from 'node:sqlite';
export function d1(arquivo = ':memory:') {
  const db = new DatabaseSync(arquivo), uso = { escritas: 0, consultas: 0, lidas: 0, planos: new Map() };
  db.exec('PRAGMA synchronous=OFF; PRAGMA journal_mode=MEMORY');
  const cache = new Map(), pegar = sql => cache.get(sql) ?? cache.set(sql, db.prepare(sql)).get(sql);
  const tamanho = () => db.prepare('SELECT (SELECT page_count FROM pragma_page_count)*(SELECT page_size FROM pragma_page_size) b').get().b;
  const stmt = (sql, args = []) => {
    const rodar = () => {
      const s = pegar(sql); uso.consultas++;
      if (!uso.planos.has(sql) && !/^\s*CREATE/i.test(sql)) uso.planos.set(sql, db.prepare('EXPLAIN QUERY PLAN ' + sql).all(...args).map(r => r.detail).join('; '));
      if (/RETURNING|^\s*SELECT/i.test(sql)) { const results = s.all(...args); uso.lidas += results.length; if (/RETURNING/i.test(sql)) uso.escritas += results.length * 2; return { results, meta: { size_after: tamanho(), changes: results.length } }; }
      const r = s.run(...args);
      // linha + índice "prox" (jogadores) ou índice único (blocos, inserções)
      uso.escritas += Number(r.changes) * (/jogadores|blocos/i.test(sql) ? (/INSERT/i.test(sql) ? 3 : 2) : 1);
      return { results: [], meta: { changes: Number(r.changes), size_after: /blocos/.test(sql) ? tamanho() : 0 } };
    };
    return { bind: (...a) => stmt(sql, a), first: async () => rodar().results[0] ?? null, all: async () => rodar(), run: async () => rodar() };
  };
  return { prepare: sql => stmt(sql), batch: async L => { const o = []; for (const s of L) o.push(await s.run()); return o; }, uso, tamanho, db };
}
