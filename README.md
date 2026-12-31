# P&C Tracker

PWA para Puzzles & Chaos: Frozen Castle. HTML, CSS e JavaScript puro, sem build e sem dependências.

## Prioridade de Shards
`pontos = benefício x 10 / (10 + shards que faltam)`, em que
`benefício = nota Match-3 x peso + nota Tropas x (1 - peso)`. Quem já pode subir vem primeiro.

- As notas (0 a 10) são **estimativas iniciais** tiradas de `docs/`; ajuste em Heroes > Editar.
- Recrutar custa 10 Shards. O custo de cada Enhancement é informado por você e vale para a raridade.
- Enhancement vai de 0 a 5; herói em +5 sai da lista de prioridade.
- Herói novo: busque pelo nome em Heroes e toque em Recruited ou Collecting. O catálogo está em `data/heroes.json`, tirado de
  https://puzzlesandchaos.wiki.gg/wiki/Heroes (edição de 20/12/2026).
- O campo `tier` vem de tier lists de terceiros (hopesgaming.com, ldshop.gg, packsify.com). S e A dão notas
  iniciais melhores a heróis novos.

## Rodar no PC
`python -m http.server 5500` (ou Live Server do VS Code) e abra `http://localhost:5500`.
Testes: `npm test`.

## Publicar
GitHub > Settings > Pages > Deploy from a branch > `main` / `(root)`. No plano grátis o repositório precisa ser público.

## Sincronizar PC e celular
Use um repositório **privado** (ex.: `GymData`) e um fine-grained token com **Contents: Read and write** só nele.
Preencha na aba Sync em cada aparelho. Os dados vão para `puzzlechaos.json`.
O envio é automático a cada alteração; mudanças feitas nos dois aparelhos são unidas campo a campo
(no mesmo campo, prevalece o aparelho que sincroniza por último).
No iPhone: Safari > Compartilhar > Adicionar à Tela de Início, e preencha o Sync dentro do app instalado.
