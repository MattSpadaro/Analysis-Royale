// API oficial do jogo.
import { gameKey } from './key.js';

export class Ocupado extends Error {} // o jogo pediu para esperar

async function perguntar(env, caminho) {
  const chave = await gameKey(env);
  if (!chave) throw new Error('Falta a chave do jogo');
  const r = await fetch((env.CR_BASE || 'https://proxy.royaleapi.dev/v1') + caminho, { headers: { authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(15000) });
  if (r.status === 404) return null;
  if (r.status === 429 || r.status === 503) throw new Ocupado(`API do jogo respondeu ${r.status}`);
  if (!r.ok) throw new Error(`API do jogo respondeu ${r.status}`);
  return r;
}
const objeto = async p => (await p)?.json() ?? null;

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
// Lê só o começo da resposta, onde está a partida mais nova. Se ela já está guardada, para ali: custa quase nada.
// "vaga" diz se ainda dá para ler uma lista inteira agora. Devolve null (tag não existe), { igual }, { cheio } ou { lista }.
export async function partidas(env, tag, ultima = '', vaga = () => true) {
  const r = await perguntar(env, `/players/%23${tag}/battlelog`);
  if (!r) return null;
  const leitor = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let texto = '', olhou = !ultima;
  for (;;) {
    const { done, value } = await leitor.read();
    if (value) texto += value;
    const nova = olhou ? null : texto.match(/"battleTime":"([^"]*)"/);
    if (nova) {
      olhou = true;
      const igual = nova[1] <= ultima;
      if (igual || !vaga()) { leitor.cancel().catch(() => {}); return igual ? { igual } : { cheio: true }; }
    }
    if (done) return { lista: separar(texto) };
  }
}
export const jogador = (env, tag) => objeto(perguntar(env, `/players/%23${tag}`));
export const cla = (env, tag) => objeto(perguntar(env, `/clans/%23${tag.replace('#', '')}`));
