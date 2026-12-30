// API oficial do jogo.
import { gameKey } from './key.js';

export class Ocupado extends Error {} // o jogo pediu para esperar

export async function perguntar(env, caminho) {
  const chave = await gameKey(env);
  if (!chave) throw new Error('Falta a chave do jogo');
  const r = await fetch((env.CR_BASE || 'https://proxy.royaleapi.dev/v1') + caminho, { headers: { authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(15000) });
  if (r.status === 404) return null;
  if (r.status === 429 || r.status === 503) throw new Ocupado(`API do jogo respondeu ${r.status}`);
  if (!r.ok) throw new Error(`API do jogo respondeu ${r.status}`);
  return r.json();
}
export const partidas = (env, tag) => perguntar(env, `/players/%23${tag}/battlelog`);
export const jogador = (env, tag) => perguntar(env, `/players/%23${tag}`);
export const cla = (env, tag) => perguntar(env, `/clans/%23${tag.replace('#', '')}`);
