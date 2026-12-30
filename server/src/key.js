// A chave do jogo chega pelo GitHub Actions deste repositório e fica cifrada no banco.
const ISS = 'https://token.actions.githubusercontent.com', AUD = 'analysis-royale-api', REPO_ID = '1516821607';
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const text = s => JSON.parse(new TextDecoder().decode(b64(s)));
const enc = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const aes = env => crypto.subtle.importKey('raw', b64(env.KEK), 'AES-GCM', false, ['encrypt', 'decrypt']);

// confere a identidade assinada pelo GitHub: só este repositório, o workflow indicado e a branch main
export async function trusted(env, req, workflow) {
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const [h, p, s, extra] = jwt.split('.');
  if (!s || extra !== undefined) return false;
  const head = text(h), c = text(p), now = Date.now() / 1000;
  if (head.alg !== 'RS256' || c.iss !== ISS || c.aud !== AUD || !(c.exp > now) || !(c.nbf <= now + 60)) return false;
  if (String(c.repository_id) !== REPO_ID || !String(c.workflow_ref).endsWith(`/.github/workflows/${workflow}.yml@refs/heads/main`)) return false;
  const { keys } = await (await fetch(env.GH_JWKS || ISS + '/.well-known/jwks')).json(), k = keys.find(k => k.kid === head.kid);
  if (!k) return false;
  const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const pub = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: k.n, e: k.e }, alg, false, ['verify']);
  return crypto.subtle.verify(alg, pub, b64(s), new TextEncoder().encode(h + '.' + p));
}

export async function saveKey(req, env) {
  if (!env.KEK || !await trusted(env, req, 'chave').catch(() => false)) return 401;
  const v = (await req.text()).trim();
  if (!/^[\w.-]{20,4000}$/.test(v)) return 400;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(env), new TextEncoder().encode(v));
  await env.DB.prepare("INSERT OR REPLACE INTO config VALUES('chave',?)").bind(enc(iv) + '.' + enc(c)).run();
  memo = null;
  return 200;
}

// decifrar custa uma leitura e uma conta de AES: guarda na memória por 10 minutos
let memo = null;
export async function gameKey(env) {
  if (env.CR_TOKEN) return env.CR_TOKEN;
  if (memo && Date.now() - memo.em < 6e5) return memo.chave;
  const r = env.KEK && await env.DB.prepare("SELECT v FROM config WHERE k='chave'").first();
  if (!r) return null;
  const [iv, c] = r.v.split('.').map(b64);
  const chave = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await aes(env), c));
  memo = { chave, em: Date.now() };
  return chave;
}
