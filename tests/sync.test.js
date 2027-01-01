import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

const semente = JSON.parse(readFileSync(new URL('../data/initial-state.json', import.meta.url)));

// GitHub falso e um localStorage por aparelho
let arquivo = null, versao = 0, envios = 0;
const resposta = (corpo, status = 200) => ({ ok: status < 300, status, json: async () => corpo });
globalThis.fetch = async (url, op = {}) => {
  if (url === 'data/initial-state.json') return resposta(structuredClone(semente));
  if (!url.includes('/contents/')) return resposta({ private: true });
  if (op.method !== 'PUT') return arquivo ? resposta({ sha: String(versao), content: arquivo }) : resposta({}, 404);
  const { content, sha } = JSON.parse(op.body);
  if (arquivo && sha !== String(versao)) return resposta({}, 409);
  arquivo = content; versao++; envios++;
  return resposta({});
};
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
globalThis.confirm = () => assert.fail('a sincronização não pode perguntar nada');

const criarDisco = inicial => {
  const dados = new Map(inicial);
  return { getItem: k => dados.get(k) ?? null, setItem: (k, v) => dados.set(k, String(v)) };
};
const config = ['pc-github', JSON.stringify({ dono: 'd', repo: 'r', token: 't' })];

test('envia sozinho e une as alterações de dois aparelhos', async () => {
  const { sincronizar } = await import('../js/github.js');
  const store = await import('../js/store.js');
  const heroi = nome => store.obter().heroes.find(x => x.name === nome);
  const pc = criarDisco([config]), celular = criarDisco([config]);
  globalThis.localStorage = pc;
  await store.carregar();
  await sincronizar();
  assert.equal(envios, 1);
  assert.ok(Date.parse(pc.getItem('pc-ultimo')));
  await sincronizar();
  assert.equal(envios, 1, 'sem alteração não há envio');

  store.alterar(() => { heroi('Sirona').shards = 9; });
  await sincronizar();
  assert.equal(envios, 2);

  // o celular, ainda com os dados iniciais, altera outro herói antes de baixar
  globalThis.localStorage = celular;
  await store.carregar();
  store.alterar(() => { heroi('Edith').shards = 15; });
  await sincronizar();
  assert.deepEqual([heroi('Sirona').shards, heroi('Edith').shards], [9, 15]);
  assert.equal(store.pendente(), false);

  globalThis.localStorage = pc;
  await store.carregar();
  await sincronizar();
  assert.deepEqual([heroi('Sirona').shards, heroi('Edith').shards], [9, 15]);
  assert.equal(envios, 3, 'só baixar não gera envio');
});
