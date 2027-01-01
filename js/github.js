import * as store from './store.js';
import { normalizar, unir, igual } from './logic.js';

const ARQUIVO = 'puzzlechaos.json';
export const config = () => JSON.parse(localStorage.getItem('pc-github') || 'null');
export const salvarConfig = c => localStorage.setItem('pc-github', JSON.stringify(c));

async function api(caminho, opcoes = {}) {
  const c = config();
  const res = await fetch(`https://api.github.com/repos/${c.dono}/${c.repo}${caminho}`, { ...opcoes, cache: 'no-store',
    headers: { Authorization: `Bearer ${c.token}`, Accept: 'application/vnd.github+json' } });
  if (res.status === 404 && !opcoes.method && caminho) return null;
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return res.json();
}
const paraBase64 = t => btoa(String.fromCharCode(...new TextEncoder().encode(t)));
const deBase64 = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, '')), c => c.charCodeAt(0)));

const lerBase = async () => {
  const salva = localStorage.getItem('pc-base-estado');
  return normalizar(salva ? JSON.parse(salva) : await store.inicial());
};

// devolve true quando o estado local recebeu algo do GitHub
async function executar(ocupado) {
  if (!(await api('')).private) throw new Error('the data repository must be private');
  const base = await lerBase();
  const arq = await api(`/contents/${ARQUIVO}`);
  const remoto = arq && normalizar(JSON.parse(deBase64(arq.content)));
  // daqui até receber() não há await: nenhuma alteração local se perde no meio
  const local = structuredClone(store.obter());
  const unido = !remoto ? local : store.pendente() ? unir(base, local, remoto) : remoto;
  const recebeu = !igual(unido, local);
  if (recebeu && ocupado()) return false; // não troca os dados enquanto se digita
  if (recebeu) store.receber(unido);
  if (!remoto || !igual(unido, remoto))
    await api(`/contents/${ARQUIVO}`, { method: 'PUT', body: JSON.stringify({
      message: 'sync puzzlechaos', content: paraBase64(JSON.stringify(unido, null, 1)), sha: arq?.sha }) });
  localStorage.setItem('pc-base-estado', JSON.stringify(unido));
  store.marcarPendente(!igual(store.obter(), unido));
  localStorage.setItem('pc-ultimo', new Date().toISOString());
  return recebeu;
}

// outro aparelho gravou entre a leitura e o envio: lê de novo
async function comRepeticao(ocupado) {
  let recebeu = false;
  for (let tentativa = 1; ; tentativa++) {
    try { return await executar(ocupado) || recebeu; }
    catch (e) {
      if (tentativa === 3 || !/GitHub (409|422)/.test(e.message)) throw e;
      recebeu = true;
    }
  }
}

let emAndamento = null;
export function sincronizar(ocupado = () => false) {
  if (!config()?.token || !navigator.onLine) return Promise.resolve(false);
  return emAndamento ??= comRepeticao(ocupado).finally(() => { emAndamento = null; });
}
