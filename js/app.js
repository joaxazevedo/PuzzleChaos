import * as store from './store.js';
import * as gh from './github.js';
import { ranking, custo, definirCusto, evoluir, porPower, noMaximo, proximoMarco, adicionarHeroi, MAX_ENHANCEMENT } from './logic.js';
import { h, campo, botao } from './ui.js';

const tela = document.querySelector('#tela');
const status = document.querySelector('#status');
let atual = 'herois';
const filtro = { busca: '', stars: '', class: '', element: '' };
const abertos = new Set();
let catalogo = [];
const ELEMENTOS = ['Ice', 'Fire', 'Dark', 'Light', 'Nature'];

function mudar(fn) {
  store.alterar(fn);
  mostrar();
  agendarSync();
}

let relogio;
function agendarSync(espera = 800) {
  atualizarStatus();
  clearTimeout(relogio);
  relogio = setTimeout(sync, espera); // junta toques seguidos em um envio só
}
// data e hora da última sincronização concluída neste aparelho
function ultimaSync() {
  const quando = localStorage.getItem('pc-ultimo');
  return quando ? ` · ${new Date(quando).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}` : '';
}
function atualizarStatus(msg) {
  status.textContent = msg ?? (!gh.config()?.token ? 'this device only' : store.pendente() ? 'syncing…' : `synced${ultimaSync()}`);
}
const digitando = () => document.activeElement?.matches('input:not([type=checkbox], [type=range], [type=file]), textarea') ?? false;
async function sync() {
  try {
    if (await gh.sincronizar(digitando) && atual !== 'sync') mostrar();
    atualizarStatus();
    if (gh.config()?.token && navigator.onLine && store.pendente()) agendarSync(3000);
  } catch (e) { atualizarStatus(`sync failed (${e.message})`); }
}

const estrelas = x => `${x.stars}★`;
const tierDe = nome => catalogo.find(c => c.name === nome)?.tier;
const descricao = x => [estrelas(x), x.class, x.element, x.troopType, tierDe(x.name) && `Tier ${tierDe(x.name)}`]
  .filter(Boolean).join(' · ');

function barraShards(s, x) {
  if (noMaximo(x)) return h('p', { className: 'sub', textContent: 'Enhancement maxed' });
  const c = custo(s, x);
  const alvo = !x.recruited ? 'recruit' : `+${x.enhancement + 1}`;
  return h('div', {},
    h('p', { className: 'sub', textContent: `Shards for ${alvo}: ${x.shards} / ${c ?? '?'}` }),
    c ? h('progress', { max: c, value: Math.min(x.shards, c) }) : null);
}

function pedirCusto(x) {
  const n = Math.trunc(+prompt(`How many Shards does a ${estrelas(x)} hero need to reach +${x.enhancement + 1}?`) || 0);
  if (n > 0) mudar(() => definirCusto(store.obter(), x, n));
}

function botaoEvoluir(s, x) {
  if (noMaximo(x)) return null;
  const c = custo(s, x);
  if (c === null) return botao('Set cost', () => pedirCusto(x), 'sec');
  return botao(x.recruited ? `Upgrade +${x.enhancement + 1}` : 'Recruit', () => {
    if (x.shards < c && !confirm(`${x.name} has ${x.shards} of ${c} Shards. Mark it anyway?`)) return;
    mudar(() => evoluir(s, x));
  }, x.shards >= c ? 'ok' : 'sec');
}

const somarShards = (x, n) => botao(`+${n} Shard${n > 1 ? 's' : ''}`, () => mudar(() => { x.shards += n; }), 'sec');

function telaPrioridade() {
  const s = store.obter();
  const lista = ranking(s);
  const peso = h('input', { type: 'range', min: 0, max: 100, step: 10, value: s.config.matchWeight });
  const rotulo = () => `Match-3 ${peso.value}% · Troops ${100 - peso.value}%`;
  const texto = h('p', { className: 'sub', textContent: rotulo() });
  peso.oninput = () => { texto.textContent = rotulo(); };
  peso.onchange = () => mudar(() => { s.config.matchWeight = +peso.value; });
  const omni = s.account.inventory.omniHeroShards5Star ?? 0;
  const sugestao = omni > 0 && lista.find(r => r.heroi.stars === 5 && r.custo !== null && r.faltam > 0 && r.faltam <= omni);
  return [
    h('section', { className: 'card' }, h('h2', { textContent: 'What matters more now' }), texto, peso),
    sugestao ? h('section', { className: 'card pronto' }, h('p', { textContent:
      `You have ${omni} 5★ Omni Hero Shards: ${sugestao.faltam} of them complete ${sugestao.heroi.name}.` })) : null,
    ...lista.map((r, i) => h('section', { className: r.pronto ? 'card pronto' : 'card' },
      h('h2', { textContent: `${i + 1}. ${r.heroi.name}` }),
      h('p', { className: 'sub', textContent: `${descricao(r.heroi)} · benefit ${r.valor.toFixed(1)}${r.pronto ? ' · ready to upgrade' : r.custo === null ? ' · cost not set' : ` · ${r.faltam} to go`}` }),
      barraShards(s, r.heroi),
      h('div', { className: 'acoes' }, somarShards(r.heroi, 1), somarShards(r.heroi, 5), botaoEvoluir(s, r.heroi)))),
  ];
}

// Favorability só existe para heróis 5★ ou mais
const temFavorability = x => x.stars >= 5;

function campoEnhancement(x) {
  const el = h('select', {}, ...Array.from({ length: MAX_ENHANCEMENT + 1 }, (_, n) => h('option', { value: n, textContent: `+${n}` })));
  el.value = x.enhancement;
  el.onchange = () => mudar(() => { x.enhancement = +el.value; });
  return h('label', {}, 'Enhancement', el);
}

function cardHeroi(s, x) {
  const marco = proximoMarco(x.level);
  const detalhes = h('details', { open: abertos.has(x.name) },
    h('summary', { textContent: 'Edit' }),
    h('div', { className: 'linha' },
      campo('Level', x.level, v => mudar(() => { x.level = Math.max(1, v); })),
      campoEnhancement(x),
      noMaximo(x) ? null : campo('Shards', x.shards, v => mudar(() => { x.shards = v; })),
      noMaximo(x) ? null : campo('Next cost', s.config.costs[x.stars]?.[x.enhancement + 1], v => mudar(() => definirCusto(s, x, v)))),
    h('div', { className: 'linha' },
      campo('Power', x.power, v => mudar(() => { x.power = v; })),
      temFavorability(x) ? campo('Favorability', x.favorability, v => mudar(() => { x.favorability = v; })) : null,
      campo('Match-3 score', x.match3, v => mudar(() => { x.match3 = Math.min(10, v); })),
      campo('Troop score', x.troop, v => mudar(() => { x.troop = Math.min(10, v); }))),
    h('label', { className: 'opcao' }, h('input', { type: 'checkbox', checked: x.recruited,
      onchange: e => mudar(() => { x.recruited = e.target.checked; }) }), 'Recruited'),
    campo('Note', x.priority, v => mudar(() => { x.priority = v; }), 'text'));
  detalhes.ontoggle = () => abertos[detalhes.open ? 'add' : 'delete'](x.name);
  return h('section', { className: 'card' },
    h('h2', { textContent: x.name }),
    h('p', { className: 'sub', textContent: `${descricao(x)} · Lv. ${x.level} +${x.enhancement}${temFavorability(x) ? ` · Favorability ${x.favorability}` : ''}${x.power ? ` · Power ${x.power.toLocaleString('en-US')}` : ''}${marco ? ` · next milestone ${marco}` : ''}` }),
    barraShards(s, x),
    h('div', { className: 'acoes' },
      botao('+1 Lv', () => mudar(() => { x.level += 1; }), 'sec'),
      botao('+5 Lv', () => mudar(() => { x.level += 5; }), 'sec'),
      noMaximo(x) ? null : somarShards(x, 1), botaoEvoluir(s, x)),
    x.priority ? h('p', { className: 'sub nota', textContent: x.priority }) : null,
    detalhes);
}

// herói do catálogo que ainda não está no roster
function cardNovo(s, x) {
  const adicionar = recrutado => mudar(() => adicionarHeroi(s, x, recrutado));
  return h('section', { className: 'card fora' },
    h('h2', { textContent: x.name }),
    h('p', { className: 'sub', textContent: `${descricao(x)} · not on your roster` }),
    h('div', { className: 'acoes' }, botao('Recruited', () => adicionar(true)), botao('Collecting', () => adicionar(false), 'sec')));
}

function telaHerois() {
  const s = store.obter();
  const lista = h('div');
  const passa = x => x.name.toLowerCase().includes(filtro.busca.trim().toLowerCase()) &&
    ['stars', 'class', 'element'].every(k => !filtro[k] || String(x[k]) === filtro[k]);
  const pintar = () => {
    const meus = new Set(s.heroes.map(x => x.name));
    // quem está fora do roster só aparece durante uma busca
    const fora = filtro.busca.trim() ? catalogo.filter(x => !meus.has(x.name) && passa(x)) : [];
    const cards = [...porPower(s.heroes.filter(passa)).map(x => cardHeroi(s, x)), ...fora.map(x => cardNovo(s, x))];
    lista.replaceChildren(...(cards.length ? cards : [h('p', { className: 'sub', textContent: 'No hero found.' })]));
  };
  const busca = h('input', { type: 'search', placeholder: 'Search hero', value: filtro.busca });
  busca.oninput = () => { filtro.busca = busca.value; pintar(); };
  const seletor = (chave, titulo, opcoes) => {
    const el = h('select', { ariaLabel: titulo }, h('option', { value: '', textContent: titulo }),
      ...opcoes.map(o => h('option', { value: o, textContent: chave === 'stars' ? `${o}★` : o })));
    el.value = filtro[chave];
    el.onchange = () => { filtro[chave] = el.value; pintar(); };
    return el;
  };
  pintar();
  return [busca, h('div', { className: 'linha filtros' },
    seletor('stars', 'Stars', ['6', '5', '4', '3', '2']),
    seletor('class', 'Class', ['Civil', 'Military']),
    seletor('element', 'Element', ['Ice', 'Fire', 'Dark', 'Light', 'Nature'])), lista];
}

function telaConta() {
  const s = store.obter();
  const { buildings, totems, inventory } = s.account;
  const numeros = (obj, chaves) => h('div', { className: 'grade' },
    ...chaves.map(([k, nome]) => campo(nome, obj[k], v => mudar(() => { obj[k] = v; }))));
  inventory.evolutionBooks ??= {};
  const predios = [...new Set(['Citadel', 'War Hall', 'Embassy', 'Wall', 'Warehouse', 'Cavalry Camp', 'Weapon Forge', ...Object.keys(buildings)])];
  return [
    h('section', { className: 'card' }, h('h2', { textContent: 'Buildings' }), numeros(buildings, predios.map(p => [p, p]))),
    h('section', { className: 'card' }, h('h2', { textContent: 'Totems (enhancement)' }),
      h('div', { className: 'grade' }, ...totems.map(t => campo(t.name, t.enhancement, v => mudar(() => { t.enhancement = v; }))))),
    h('section', { className: 'card' }, h('h2', { textContent: 'Inventory' }),
      numeros(inventory, [['diamondsReserve', 'Diamonds'], ['sapphires', 'Sapphires'], ['omniHeroShards5Star', '5★ Omni Hero Shards']]),
      h('p', { className: 'sub', textContent: 'Evolution Books' }),
      numeros(inventory.evolutionBooks, ['T1', 'T2', 'T3', 'T4', 'T5'].map(t => [t, t])),
      ...(inventory.curioScrolls ?? []).map(c => h('p', { className: 'sub', textContent: `${c.name} (${c.owner})` }))),
  ];
}

const NOMES_TIMES = { match3BossAndDamage: 'Match-3: Boss / Damage', match3HeavySurvival: 'Match-3: Heavy Survival',
  match3BuffControlAlt: 'Match-3: Buff / Control', monsterDenRallyLead: 'Monster Den Rally' };

function telaTimes() {
  const s = store.obter();
  const nomes = s.heroes.map(x => x.name);
  return [
    ...Object.entries(s.lineups).map(([chave, time]) => h('section', { className: 'card' },
      h('h2', { textContent: NOMES_TIMES[chave] ?? chave }),
      ...time.map((nome, i) => {
        const el = h('select', { ariaLabel: `Slot ${i + 1}` }, ...nomes.map(n => h('option', { textContent: n })));
        el.value = nome;
        el.onchange = () => mudar(() => { time[i] = el.value; });
        return el;
      }))),
    h('section', { className: 'card' }, h('h2', { textContent: 'Account goals' }),
      ...s.priorities.map((meta, i) => h('div', { className: 'opcao' }, h('span', { textContent: meta }),
        botao('Done', () => mudar(() => { s.priorities.splice(i, 1); }), 'sec'))),
      campo('New goal', '', v => v && mudar(() => { s.priorities.push(v); }), 'text')),
  ];
}

// YYYYMMDDHHmm - PC.json, no horário do aparelho
function nomeBackup(d = new Date()) {
  const dois = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}${[d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()].map(dois).join('')} - PC.json`;
}
async function baixar() {
  const arquivo = new File([JSON.stringify(store.obter(), null, 1)],
    nomeBackup(), { type: 'application/json' });
  if (navigator.canShare?.({ files: [arquivo] })) return navigator.share({ files: [arquivo] }).catch(() => {});
  h('a', { href: URL.createObjectURL(arquivo), download: arquivo.name }).click();
}
function importar(texto) {
  try {
    const novo = JSON.parse(texto);
    if (!confirm('Replace the current data with this file?')) return;
    store.substituir(novo);
    mostrar(); agendarSync(); alert('Imported.');
  } catch (e) { alert(`Invalid JSON: ${e.message}`); }
}

function telaSync() {
  const c = gh.config() ?? {};
  const texto = (rotulo, valor, tipo = 'text') => {
    const el = campo(rotulo, valor, null, tipo);
    Object.assign(el.querySelector('input'), { autocapitalize: 'off', autocomplete: 'off', spellcheck: false });
    return el;
  };
  const dono = texto('GitHub user', c.dono);
  const repo = texto('Private data repository', c.repo ?? 'GymData');
  const token = texto('Token', c.token, 'password');
  const valorDe = f => f.querySelector('input').value.trim();
  const arquivo = h('input', { type: 'file', accept: '.json,application/json' });
  arquivo.onchange = async () => importar(await arquivo.files[0].text());
  return [
    h('section', { className: 'card' }, h('h2', { textContent: 'Sync PC and phone' }), dono, repo, token,
      h('div', { className: 'acoes' }, botao('Save and sync', () => {
        gh.salvarConfig({ dono: valorDe(dono), repo: valorDe(repo), token: valorDe(token) });
        atualizarStatus('syncing…');
        sync();
      }))),
    h('section', { className: 'card' }, h('h2', { textContent: 'Backup' }),
      h('div', { className: 'acoes' }, botao('Download .json', baixar, 'sec'),
        botao('Restore initial data', async () => {
          if (!confirm('Go back to the initial data? Your changes will be lost.')) return;
          store.substituir(await store.inicial()); mostrar(); agendarSync();
        }, 'sec')),
      h('label', {}, 'Import file', arquivo)),
    h('p', { className: 'sub', textContent: `Version ${self.VERSAO}` }),
  ];
}

const TELAS = { prioridade: telaPrioridade, herois: telaHerois, conta: telaConta, times: telaTimes, sync: telaSync };
function mostrar() {
  const rolagem = scrollY;
  tela.replaceChildren(...TELAS[atual]().filter(Boolean));
  for (const b of document.querySelectorAll('nav button')) b.classList.toggle('ativo', b.dataset.tela === atual);
  document.querySelector('#desfazer').hidden = !store.podeDesfazer();
  scrollTo(0, rolagem);
}

for (const b of document.querySelectorAll('nav button'))
  b.onclick = () => { atual = b.dataset.tela; mostrar(); scrollTo(0, 0); };
document.querySelector('#desfazer').onclick = () => { store.desfazer(); mostrar(); agendarSync(); };

await store.carregar();
catalogo = await (await fetch('data/heroes.json')).json();
mostrar();
atualizarStatus();
navigator.storage?.persist?.();
addEventListener('online', sync);
// ao voltar, busca o que mudou; ao sair, envia o que falta
document.addEventListener('visibilitychange', () => { if (!document.hidden || store.pendente()) sync(); });
navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' });
sync();
