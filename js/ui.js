// cria elementos sem innerHTML (nada digitado vira HTML)
export function h(tag, props = {}, ...filhos) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...filhos.filter(f => f !== null && f !== undefined && f !== false));
  return el;
}
export function campo(rotulo, valor, onchange, tipo = 'number') {
  const input = h('input', { type: tipo, value: valor ?? '' });
  if (tipo === 'number') { input.inputMode = 'numeric'; input.min = 0; }
  if (onchange) input.onchange = () => onchange(tipo === 'number' ? Math.max(0, Math.trunc(+input.value || 0)) : input.value.trim());
  return h('label', {}, rotulo, input);
}
export const botao = (texto, onclick, className = '') => h('button', { type: 'button', textContent: texto, onclick, className });
