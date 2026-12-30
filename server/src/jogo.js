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
  return r.text();
}
const objeto = async p => { const t = await p; return t === null ? null : JSON.parse(t); };

// A lista de partidas tem uns 200 KB, e quase sempre só as primeiras são novas. Ler tudo gasta o processamento do plano grátis.
// Aqui os horários saem do texto, e cada partida só é lida se alguém pedir.
export function separar(texto) {
  const marcas = [...texto.matchAll(/[[,]\s*(?=\{"type":"[^"]*","battleTime":"([^"]*)")/g)];
  let tudo;
  const quantas = texto.split('"battleTime":').length - 1;
  if (marcas.length !== quantas) return JSON.parse(texto).map(b => ({ t: b?.battleTime, ler: () => b })); // o jogo mudou a ordem dos campos
  return marcas.map((m, i) => {
    const de = m.index + m[0].length, ate = i + 1 < marcas.length ? marcas[i + 1].index : texto.lastIndexOf(']');
    // recorte torto (uma partida sem horário no meio): lê a lista inteira e procura
    const ler = () => { try { return JSON.parse(texto.slice(de, ate)); } catch { return (tudo ??= JSON.parse(texto)).find(b => b?.battleTime === m[1]); } };
    return { t: m[1], ler };
  });
}
export async function partidas(env, tag) {
  const texto = await perguntar(env, `/players/%23${tag}/battlelog`);
  return texto === null ? null : separar(texto);
}
export const jogador = (env, tag) => objeto(perguntar(env, `/players/%23${tag}`));
export const cla = (env, tag) => objeto(perguntar(env, `/clans/%23${tag.replace('#', '')}`));
