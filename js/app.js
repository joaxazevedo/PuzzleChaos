import * as store from './store.js';
import * as gh from './github.js';
import { ranking, custo, definirCusto, evoluir, noObjetivo, proximoMarco, resumoParaIA } from './logic.js';
import { h, campo, botao } from './ui.js';

const tela = document.querySelector('#tela');
const status = document.querySelector('#status');
let atual = 'prioridade';
const filtro = { busca: '', stars: '', class: '', element: '' };
const abertos = new Set();

function mudar(fn) {
  store.alterar(fn);
  mostrar();
  agendarSync();
}

let relogio;
function agendarSync() {
  atualizarStatus();
  clearTimeout(relogio);
  relogio = setTimeout(sync, 4000); // junta vários toques em um envio só
}
function atualizarStatus(msg) {
  status.textContent = msg ?? (!gh.config()?.token ? 'só neste aparelho' : store.pendente() ? 'por enviar' : 'sincronizado');
}
async function sync() {
  try {
    if (await gh.sincronizar()) mostrar();
    atualizarStatus();
  } catch (e) { atualizarStatus(`falha no envio (${e.message})`); }
}

const estrelas = x => `${x.stars}★`;
const descricao = x => [estrelas(x), x.class, x.element, x.troopType].filter(Boolean).join(' · ');

function barraShards(s, x) {
  const c = custo(s, x);
  const alvo = !x.recruited ? 'recrutar' : `+${x.enhancement + 1}`;
  return h('div', {},
    h('p', { className: 'sub', textContent: `Shards para ${alvo}: ${x.shards} / ${c ?? '?'}` }),
    c ? h('progress', { max: c, value: Math.min(x.shards, c) }) : null);
}

function pedirCusto(x) {
  const n = Math.trunc(+prompt(`Quantos Shards um herói ${estrelas(x)} precisa para ir a +${x.enhancement + 1}?`) || 0);
  if (n > 0) mudar(() => definirCusto(store.obter(), x, n));
}

function botaoEvoluir(s, x) {
  const c = custo(s, x);
  if (c === null) return botao('Informar custo', () => pedirCusto(x), 'sec');
  return botao(x.recruited ? `Subir +${x.enhancement + 1}` : 'Recrutar', () => {
    if (x.shards < c && !confirm(`${x.name} tem ${x.shards} de ${c} Shards. Marcar mesmo assim?`)) return;
    mudar(() => evoluir(s, x));
  }, x.shards >= c ? 'ok' : 'sec');
}

const somarShards = (x, n) => botao(`+${n} Shard${n > 1 ? 's' : ''}`, () => mudar(() => { x.shards += n; }), 'sec');

function telaPrioridade() {
  const s = store.obter();
  const lista = ranking(s);
  const peso = h('input', { type: 'range', min: 0, max: 100, step: 10, value: s.config.matchWeight });
  const rotulo = () => `Match-3 ${peso.value}% · Tropas ${100 - peso.value}%`;
  const texto = h('p', { className: 'sub', textContent: rotulo() });
  peso.oninput = () => { texto.textContent = rotulo(); };
  peso.onchange = () => mudar(() => { s.config.matchWeight = +peso.value; });
  const omni = s.account.inventory.omniHeroShards5Star ?? 0;
  const sugestao = omni > 0 && lista.find(r => r.heroi.stars === 5 && r.custo !== null && r.faltam > 0 && r.faltam <= omni);
  return [
    h('section', { className: 'card' }, h('h2', { textContent: 'O que pesa mais agora' }), texto, peso),
    sugestao ? h('section', { className: 'card pronto' }, h('p', { textContent:
      `Você tem ${omni} 5★ Omni Hero Shards: ${sugestao.faltam} completam ${sugestao.heroi.name}.` })) : null,
    ...lista.map((r, i) => h('section', { className: r.pronto ? 'card pronto' : 'card' },
      h('h2', { textContent: `${i + 1}. ${r.heroi.name}` }),
      h('p', { className: 'sub', textContent: `${descricao(r.heroi)} · benefício ${r.valor.toFixed(1)}${r.pronto ? ' · pode subir agora' : r.custo === null ? ' · custo não informado' : ` · faltam ${r.faltam}`}` }),
      barraShards(s, r.heroi),
      h('div', { className: 'acoes' }, somarShards(r.heroi, 1), somarShards(r.heroi, 5), botaoEvoluir(s, r.heroi)))),
  ];
}

function cardHeroi(s, x) {
  const marco = proximoMarco(x.level);
  const detalhes = h('details', { open: abertos.has(x.name) },
    h('summary', { textContent: 'Editar' }),
    h('div', { className: 'linha' },
      campo('Level', x.level, v => mudar(() => { x.level = Math.max(1, v); })),
      campo('Enhancement', x.enhancement, v => mudar(() => { x.enhancement = v; })),
      campo('Shards', x.shards, v => mudar(() => { x.shards = v; }))),
    h('div', { className: 'linha' },
      campo('Custo do próximo', s.config.costs[x.stars]?.[x.enhancement + 1], v => mudar(() => definirCusto(s, x, v))),
      campo('Nota Match-3', x.match3, v => mudar(() => { x.match3 = Math.min(10, v); })),
      campo('Nota Tropas', x.troop, v => mudar(() => { x.troop = Math.min(10, v); }))),
    h('label', { className: 'opcao' }, h('input', { type: 'checkbox', checked: x.recruited,
      onchange: e => mudar(() => { x.recruited = e.target.checked; }) }), 'Recrutado'),
    campo('Anotação', x.priority, v => mudar(() => { x.priority = v; }), 'text'));
  detalhes.ontoggle = () => abertos[detalhes.open ? 'add' : 'delete'](x.name);
  return h('section', { className: 'card' },
    h('h2', { textContent: x.name }),
    h('p', { className: 'sub', textContent: `${descricao(x)} · Lv. ${x.level} +${x.enhancement}${marco ? ` · próximo marco ${marco}` : ''}${noObjetivo(s, x) ? ' · objetivo atingido' : ''}` }),
    barraShards(s, x),
    h('div', { className: 'acoes' },
      botao('+1 Lv', () => mudar(() => { x.level += 1; }), 'sec'),
      botao('+5 Lv', () => mudar(() => { x.level += 5; }), 'sec'),
      somarShards(x, 1), botaoEvoluir(s, x)),
    x.priority ? h('p', { className: 'sub nota', textContent: x.priority }) : null,
    detalhes);
}

function telaHerois() {
  const s = store.obter();
  const lista = h('div');
  const pintar = () => lista.replaceChildren(...s.heroes
    .filter(x => x.name.toLowerCase().includes(filtro.busca.toLowerCase()) &&
      ['stars', 'class', 'element'].every(k => !filtro[k] || String(x[k]) === filtro[k]))
    .map(x => cardHeroi(s, x)));
  const busca = h('input', { type: 'search', placeholder: 'Buscar herói', value: filtro.busca });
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
    seletor('stars', 'Estrelas', ['6', '5', '4', '3', '2']),
    seletor('class', 'Classe', ['Civil', 'Military']),
    seletor('element', 'Elemento', ['Ice', 'Fire', 'Dark', 'Light', 'Nature'])), lista];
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
        const el = h('select', { ariaLabel: `Posição ${i + 1}` }, ...nomes.map(n => h('option', { textContent: n })));
        el.value = nome;
        el.onchange = () => mudar(() => { time[i] = el.value; });
        return el;
      }))),
    h('section', { className: 'card' }, h('h2', { textContent: 'Metas da conta' }),
      ...s.priorities.map((meta, i) => h('div', { className: 'opcao' }, h('span', { textContent: meta }),
        botao('Feito', () => mudar(() => { s.priorities.splice(i, 1); }), 'sec'))),
      campo('Nova meta', '', v => v && mudar(() => { s.priorities.push(v); }), 'text')),
  ];
}

async function copiar() {
  const texto = resumoParaIA(store.obter());
  try { await navigator.clipboard.writeText(texto); alert('Copiado. Cole no chat da IA.'); }
  catch { prompt('Copie o texto abaixo:', texto); }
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
    delete novo.topShardPriorities;
    if (!confirm('Substituir os dados atuais por este JSON?')) return;
    store.substituir(novo);
    mostrar(); agendarSync(); alert('Importado.');
  } catch (e) { alert(`JSON inválido: ${e.message}`); }
}

function telaSync() {
  const c = gh.config() ?? {};
  const dono = campo('Usuário do GitHub', c.dono);
  const repo = campo('Repositório privado de dados', c.repo ?? 'GymData');
  const token = campo('Token', c.token);
  for (const [f, tipo] of [[dono, 'text'], [repo, 'text'], [token, 'password']])
    Object.assign(f.querySelector('input'), { type: tipo, inputMode: 'text', autocapitalize: 'off', autocomplete: 'off' });
  const valorDe = f => f.querySelector('input').value.trim();
  const colar = h('textarea', { rows: 4, placeholder: 'Cole aqui o JSON atualizado', ariaLabel: 'JSON para importar' });
  const arquivo = h('input', { type: 'file', accept: '.json,application/json' });
  arquivo.onchange = async () => importar(await arquivo.files[0].text());
  return [
    h('section', { className: 'card' }, h('h2', { textContent: 'Chat IA' }),
      h('div', { className: 'acoes' }, botao('Copiar JSON para Chat IA', copiar)), colar,
      h('div', { className: 'acoes' }, botao('Aplicar JSON colado', () => importar(colar.value), 'sec'))),
    h('section', { className: 'card' }, h('h2', { textContent: 'Sincronizar PC e celular' }), dono, repo, token,
      h('div', { className: 'acoes' }, botao('Salvar e sincronizar', () => {
        gh.salvarConfig({ dono: valorDe(dono), repo: valorDe(repo), token: valorDe(token) });
        sync();
      }))),
    h('section', { className: 'card' }, h('h2', { textContent: 'Backup' }),
      h('div', { className: 'acoes' }, botao('Baixar .json', baixar, 'sec'),
        botao('Restaurar estado inicial', async () => {
          if (!confirm('Voltar aos dados iniciais? As alterações serão perdidas.')) return;
          store.substituir(await store.inicial()); mostrar(); agendarSync();
        }, 'sec')),
      h('label', {}, 'Importar arquivo', arquivo)),
    h('p', { className: 'sub', textContent: `Versão ${self.VERSAO}` }),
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
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' });
sync();
