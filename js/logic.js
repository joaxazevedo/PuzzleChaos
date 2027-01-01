// Regras puras (sem DOM), testadas em tests/logic.test.js
export const RECRUTAR = 10;
export const MAX_ENHANCEMENT = 5;
export const MARCOS = [11, 31, 71, 130, 131, 210, 211];

// Notas [match-3, tropas] de 0 a 10: estimativa inicial, editável em cada herói
const NOTAS = {
  'Tania': [10, 6], 'Edith': [10, 8], 'Sirona': [9, 7], 'Moleg': [9, 6], 'Snowball & Ivy': [8, 10],
  'Wu Kong': [7, 8], 'Edmund': [7, 5], 'Gina': [2, 8], 'Saya': [3, 7], 'Kaira': [3, 6], 'Odell': [2, 5],
  'Tutanhet': [4, 6], 'Christina': [2, 5], 'Fiona': [3, 4], 'Setemos': [3, 4], 'Elsa': [2, 4],
  'Lucia': [1, 3], 'Chloe': [1, 3], 'Tulios': [1, 3], 'Aemon': [1, 3],
};
// herói novo com tier S ou A nos tier lists começa com notas melhores
const POR_TIER = { S: [9, 7], A: [8, 6] };
const PADRAO = { 6: [6, 6], 5: [4, 4], 4: [2, 2], 3: [1, 1], 2: [0, 1] };

export function normalizar(estado) {
  if (!Array.isArray(estado?.heroes) || !estado.heroes.every(x => typeof x?.name === 'string'))
    throw new Error('JSON has no "heroes" list with names');
  const s = structuredClone(estado);
  s.meta ??= {};
  s.account ??= {};
  s.account.buildings ??= {};
  s.account.totems ??= [];
  s.account.inventory ??= {};
  s.lineups ??= {};
  s.priorities ??= [];
  s.config ??= {};
  s.config.matchWeight ??= 50;
  delete s.config.targets;
  s.config.costs ??= {};
  for (const x of s.heroes) {
    const [m3, troop] = NOTAS[x.name] ?? PADRAO[x.stars] ?? [1, 1];
    x.recruited ??= true;
    x.level ??= 1;
    x.enhancement = Math.min(x.enhancement ?? 0, MAX_ENHANCEMENT);
    x.shards ??= 0;
    x.favorability ??= 0;
    x.power ??= 0;
    // correção dos dados iniciais: aparelhos já salvos tinham Luke como Light
    if (x.name === 'Luke') x.element = 'Nature';
    x.match3 ??= m3;
    x.troop ??= troop;
    // o custo informado no herói alimenta a tabela da raridade
    if (x.shardsNeeded > 0) definirCusto(s, x, x.shardsNeeded);
    delete x.shardsNeeded;
  }
  return s;
}

export function custo(s, x) {
  if (!x.recruited) return RECRUTAR;
  return s.config.costs[x.stars]?.[x.enhancement + 1] ?? null;
}

export function definirCusto(s, x, valor) {
  const linha = s.config.costs[x.stars] ??= {};
  if (valor > 0) linha[x.enhancement + 1] = valor;
  else delete linha[x.enhancement + 1];
}

// Custo desconhecido: usa o maior já conhecido na raridade, só para ordenar
const estimativa = (s, x) => Math.max(RECRUTAR, ...Object.values(s.config.costs[x.stars] ?? {}));

export function valor(s, x) {
  const p = s.config.matchWeight / 100;
  return x.match3 * p + x.troop * (1 - p);
}

export const noMaximo = x => x.recruited && x.enhancement >= MAX_ENHANCEMENT;

// pontos = benefício x facilidade (quanto menos faltar, mais perto de 1)
export function ranking(s) {
  return s.heroes.filter(x => !noMaximo(x)).map(x => {
    const c = custo(s, x);
    const faltam = Math.max(0, (c ?? estimativa(s, x)) - x.shards);
    const v = valor(s, x);
    return { heroi: x, custo: c, faltam, valor: v, pronto: c !== null && faltam === 0, pontos: v * 10 / (10 + faltam) };
  }).sort((a, b) => b.pronto - a.pronto || b.pontos - a.pontos || a.heroi.name.localeCompare(b.heroi.name));
}

export function evoluir(s, x) {
  const c = custo(s, x);
  x.shards = Math.max(0, x.shards - (c ?? 0));
  if (x.recruited) x.enhancement += 1;
  else x.recruited = true;
}

// hero vem do catálogo (data/heroes.json)
// hero vem do catálogo (data/heroes.json); o tier fica só no catálogo
export function adicionarHeroi(s, { tier, ...hero }, recruited) {
  if (s.heroes.some(x => x.name === hero.name)) throw new Error(`${hero.name} is already on your list.`);
  const [match3, troop] = NOTAS[hero.name] ?? POR_TIER[tier] ?? PADRAO[hero.stars];
  s.heroes.push({ ...hero, level: 1, enhancement: 0, shards: 0, favorability: 0, power: 0, recruited, match3, troop });
}

// maior Power primeiro, como no jogo; empates mantêm a ordem do roster
export const porPower = herois => [...herois].sort((a, b) => b.power - a.power);

export const proximoMarco = nivel => MARCOS.find(m => m > nivel) ?? null;

export function igual(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const chaves = Object.keys(a);
  return chaves.length === Object.keys(b).length && chaves.every(k => k in b && igual(a[k], b[k]));
}

const objeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const porNome = lista => Object.fromEntries(lista.map(x => [x.name, x]));

// junta campo a campo: o que este aparelho mudou desde a base prevalece; o resto vem do remoto
export function unir(base, local, remoto, chave) {
  if (igual(local, base)) return remoto;
  if (igual(remoto, base)) return local;
  if (chave === 'heroes')
    return Object.values(unir(porNome(base ?? []), porNome(local), porNome(remoto)));
  if (!objeto(local) || !objeto(remoto)) return local;
  const chaves = new Set([...Object.keys(remoto), ...Object.keys(local)]);
  return Object.fromEntries([...chaves]
    .map(k => [k, unir(base?.[k], local[k], remoto[k], k)])
    .filter(([, v]) => v !== undefined));
}
