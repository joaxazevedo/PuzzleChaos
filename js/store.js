import { normalizar } from './logic.js';

// prefixo "pc-": os sites do mesmo usuário no GitHub Pages dividem o localStorage
const CHAVE = 'pc-estado';
let estado, anterior = null;

export async function carregar() {
  const salvo = localStorage.getItem(CHAVE);
  estado = normalizar(salvo ? JSON.parse(salvo) : await inicial());
  return estado;
}
export const inicial = async () => (await fetch('data/initial-state.json')).json();
export const obter = () => estado;
const persistir = () => localStorage.setItem(CHAVE, JSON.stringify(estado));

export const pendente = () => localStorage.getItem('pc-pendente') === '1';
export const marcarPendente = v => localStorage.setItem('pc-pendente', v ? '1' : '');

export function alterar(fn) {
  anterior = structuredClone(estado);
  fn(estado);
  estado.meta.updatedAt = new Date().toISOString();
  persistir();
  marcarPendente(true);
}
export function substituir(novo) {
  const validado = normalizar(novo);
  alterar(() => {});
  estado = validado;
  estado.meta.updatedAt = new Date().toISOString();
  persistir();
}
// vindo do GitHub: não conta como alteração local
export function receber(remoto) {
  estado = normalizar(remoto);
  anterior = null;
  persistir();
  marcarPendente(false);
}
export const podeDesfazer = () => anterior !== null;
export function desfazer() {
  const volta = anterior;
  if (!volta) return;
  alterar(() => { estado = volta; });
  anterior = null;
}
