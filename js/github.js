import * as store from './store.js';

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

// devolve true quando o estado local foi trocado pelo do GitHub
async function executar() {
  if (!(await api('')).private) throw new Error('o repositório de dados precisa ser privado');
  const arq = await api(`/contents/${ARQUIVO}`);
  const remoto = arq && JSON.parse(deBase64(arq.content));
  const base = localStorage.getItem('pc-base');
  const local = store.obter();
  const remotoMudou = remoto && remoto.meta?.updatedAt !== base;
  let usarRemoto = remotoMudou;
  if (remotoMudou && store.pendente())
    usarRemoto = confirm('Este aparelho e o GitHub têm alterações diferentes.\nOK = usar os dados do GitHub.\nCancelar = enviar os dados deste aparelho.');
  if (usarRemoto) {
    store.receber(remoto);
    localStorage.setItem('pc-base', remoto.meta?.updatedAt ?? '');
    return true;
  }
  if (store.pendente() || !remoto) {
    const enviado = local.meta.updatedAt ?? '';
    await api(`/contents/${ARQUIVO}`, { method: 'PUT', body: JSON.stringify({
      message: 'sync puzzlechaos', content: paraBase64(JSON.stringify(local, null, 1)), sha: arq?.sha }) });
    localStorage.setItem('pc-base', enviado);
    if ((store.obter().meta.updatedAt ?? '') === enviado) store.marcarPendente(false);
  }
  return false;
}

let emAndamento = null;
export function sincronizar() {
  if (!config()?.token || !navigator.onLine) return Promise.resolve(false);
  return emAndamento ??= executar().finally(() => { emAndamento = null; });
}
