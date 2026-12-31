import * as store from './store.js';
import * as gh from './github.js';
import { ranking, custo, definirCusto, evoluir, noMaximo, proximoMarco, adicionarHeroi, MAX_ENHANCEMENT } from './logic.js';
import { h, campo, botao } from './ui.js';

const tela = document.querySelector('#tela');
const status = document.querySelector('#status');
let atual = 'herois';
const filtro = { busca: '', stars: '', class: '', element: '' };
const abertos = new Set();
const novo = { aberto: false, name: '', stars: '5', classe: 'Civil', element: 'Ice', troopType: 'Infantry', recruited: true };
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
function atualizarStatus(msg) {
  status.textContent = msg ?? (!gh.config()?.token ? 'this device only' : store.pendente() ? 'syncing…' : 'synced');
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
const descricao = x => [estrelas(x), x.class, x.element, x.troopType].filter(Boolean).join(' · ');

function barraShards(s, x) {
  if (noMaximo(x)) return h('p', { className: 'sub', textContent: `Enhancement maxed · ${x.shards} Shards spare` });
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

function cardHeroi(s, x) {
  const marco = proximoMarco(x.level);
  const detalhes = h('details', { open: abertos.has(x.name) },
    h('summary', { textContent: 'Edit' }),
    h('div', { className: 'linha' },
      campo('Level', x.level, v => mudar(() => { x.level = Math.max(1, v); })),
      campo('Enhancement (0-5)', x.enhancement, v => mudar(() => { x.enhancement = Math.min(v, MAX_ENHANCEMENT); })),
      campo('Shards', x.shards, v => mudar(() => { x.shards = v; })),
      campo('Favorability', x.favorability, v => mudar(() => { x.favorability = v; }))),
    h('div', { className: 'linha' },
      campo('Next cost', s.config.costs[x.stars]?.[x.enhancement + 1], v => mudar(() => definirCusto(s, x, v))),
      campo('Match-3 score', x.match3, v => mudar(() => { x.match3 = Math.min(10, v); })),
      campo('Troop score', x.troop, v => mudar(() => { x.troop = Math.min(10, v); }))),
    h('label', { className: 'opcao' }, h('input', { type: 'checkbox', checked: x.recruited,
      onchange: e => mudar(() => { x.recruited = e.target.checked; }) }), 'Recruited'),
    campo('Note', x.priority, v => mudar(() => { x.priority = v; }), 'text'));
  detalhes.ontoggle = () => abertos[detalhes.open ? 'add' : 'delete'](x.name);
  return h('section', { className: 'card' },
    h('h2', { textContent: x.name }),
    h('p', { className: 'sub', textContent: `${descricao(x)} · Lv. ${x.level} +${x.enhancement} · Favorability ${x.favorability}${marco ? ` · next milestone ${marco}` : ''}` }),
    barraShards(s, x),
    h('div', { className: 'acoes' },
      botao('+1 Lv', () => mudar(() => { x.level += 1; }), 'sec'),
      botao('+5 Lv', () => mudar(() => { x.level += 5; }), 'sec'),
      somarShards(x, 1), botaoEvoluir(s, x)),
    x.priority ? h('p', { className: 'sub nota', textContent: x.priority }) : null,
    detalhes);
}

function formNovoHeroi() {
  const s = store.obter();
  const escolha = (chave, rotulo, opcoes) => {
    const el = h('select', {}, ...opcoes.map(o => h('option', { textContent: o })));
    el.value = novo[chave];
    el.onchange = () => { novo[chave] = el.value; if (chave === 'classe') mostrar(); };
    return h('label', {}, rotulo, el);
  };
  const nome = h('input', { value: novo.name, autocomplete: 'off', oninput: () => { novo.name = nome.value; } });
  const form = h('details', { className: 'card', open: novo.aberto },
    h('summary', { textContent: '+ Add hero' }),
    h('label', {}, 'Name', nome),
    h('div', { className: 'linha' }, escolha('stars', 'Stars', ['6', '5', '4', '3', '2']),
      escolha('classe', 'Class', ['Civil', 'Military']), escolha('element', 'Element', ELEMENTOS)),
    novo.classe === 'Military' ? escolha('troopType', 'Troop type', ['Infantry', 'Cavalry', 'Archers']) : null,
    h('label', { className: 'opcao' }, h('input', { type: 'checkbox', checked: novo.recruited,
      onchange: e => { novo.recruited = e.target.checked; } }), 'Recruited'),
    h('div', { className: 'acoes' }, botao('Add', () => {
      const dados = { ...novo, stars: +novo.stars };
      try { adicionarHeroi(structuredClone(s), dados); } catch (e) { alert(e.message); return; }
      Object.assign(filtro, { busca: dados.name.trim(), stars: '', class: '', element: '' });
      Object.assign(novo, { aberto: false, name: '' });
      mudar(() => adicionarHeroi(s, dados));
    })));
  form.ontoggle = () => { novo.aberto = form.open; };
  return form;
}

function telaHerois() {
  const s = store.obter();
  const lista = h('div');
  const pintar = () => lista.replaceChildren(...s.heroes
    .filter(x => x.name.toLowerCase().includes(filtro.busca.toLowerCase()) &&
      ['stars', 'class', 'element'].every(k => !filtro[k] || String(x[k]) === filtro[k]))
    .map(x => cardHeroi(s, x)));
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
    seletor('element', 'Element', ELEMENTOS)), formNovoHeroi(), lista];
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

async function baixar() {
  const arquivo = new File([JSON.stringify(store.obter(), null, 1)],
    `puzzlechaos-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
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
mostrar();
atualizarStatus();
navigator.storage?.persist?.();
addEventListener('online', sync);
// ao voltar, busca o que mudou; ao sair, envia o que falta
document.addEventListener('visibilitychange', () => { if (!document.hidden || store.pendente()) sync(); });
navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' });
sync();
