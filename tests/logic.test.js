import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { normalizar, ranking, custo, evoluir, adicionarHeroi, porPower, RECRUTAR } from '../js/logic.js';

const carregar = () => normalizar(JSON.parse(readFileSync(new URL('../data/initial-state.json', import.meta.url))));
const heroi = (s, nome) => s.heroes.find(x => x.name === nome);

test('carrega os 33 heróis e aprende os custos dos dados', () => {
  const s = carregar();
  assert.equal(s.heroes.length, 33);
  assert.equal(custo(s, heroi(s, 'Fiona')), 10);
  assert.equal(custo(s, heroi(s, 'Edith')), 20);
  assert.equal(custo(s, heroi(s, 'Gina')), 34);
  assert.equal(custo(s, heroi(s, 'Baron')), null);
});

test('evoluir consome os shards', () => {
  const s = carregar();
  const fiona = heroi(s, 'Fiona');
  fiona.shards = 12;
  evoluir(s, fiona);
  assert.deepEqual([fiona.enhancement, fiona.shards], [1, 2]);
});

test('não recrutado precisa de 10 shards', () => {
  const s = carregar();
  const x = heroi(s, 'Fiona');
  Object.assign(x, { recruited: false, shards: 10 });
  assert.equal(custo(s, x), RECRUTAR);
  evoluir(s, x);
  assert.deepEqual([x.recruited, x.enhancement, x.shards], [true, 0, 0]);
});

test('quem pode subir vem primeiro e o peso muda a ordem', () => {
  const s = carregar();
  heroi(s, 'Fiona').shards = 10;
  assert.equal(ranking(s)[0].heroi.name, 'Fiona');
  const pos = (peso, nome) => { s.config.matchWeight = peso; return ranking(s).findIndex(r => r.heroi.name === nome); };
  assert.ok(pos(100, 'Tania') < pos(100, 'Gina'));
  assert.ok(pos(0, 'Gina') < pos(100, 'Gina'));
});

test('normalizar é estável e recusa JSON sem heróis', () => {
  const s = carregar();
  assert.deepEqual(normalizar(s), s);
  assert.throws(() => normalizar({}));
});

test('adiciona herói do catálogo sem repetir; enhancement para em +5', () => {
  const s = carregar();
  const catalogo = JSON.parse(readFileSync(new URL('../data/heroes.json', import.meta.url)));
  adicionarHeroi(s, catalogo.find(c => c.name === 'Khaos'), false);
  const x = heroi(s, 'Khaos');
  assert.deepEqual([x.stars, x.class, custo(s, x)], [5, 'Civil', RECRUTAR]);
  assert.throws(() => adicionarHeroi(s, x, true));
  Object.assign(x, { recruited: true, enhancement: 5 });
  assert.ok(!ranking(s).some(r => r.heroi === x));
});

test('ordena por Power sem mexer no roster', () => {
  const s = carregar();
  heroi(s, 'Gina').power = 500;
  heroi(s, 'Saya').power = 900;
  assert.deepEqual(porPower(s.heroes).slice(0, 3).map(x => x.name), ['Saya', 'Gina', 'Snowball & Ivy']);
  assert.equal(s.heroes[0].name, 'Snowball & Ivy');
});
