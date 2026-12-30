# Puzzles & Chaos: Frozen Castle — PWA Tracker Handoff

## 1. Objetivo do Projeto
Criar um Progressive Web App (PWA) estático leve, mobile-first (otimizado para iPhone / iOS Safari), hospedado via **GitHub Pages**, para gerenciar e rastrear a evolução de uma conta de *Puzzles & Chaos: Frozen Castle*. O app deve permitir edição rápida de níveis, *Enhancements*, *Shards*, prédios, *Totems* e estoque de livros, além de exportar um JSON compacto com 1 toque para ser colado em chats de IA (Gemini / Claude) para análise estratégica.

## 2. Requisitos Técnicos (GitHub Pages + iOS Safari)
1. **Arquitetura Estática Pura:** HTML5, CSS3 e Vanilla JS (ou bundle estático sem backend).
2. **Caminhos Relativos:** Todos os links de assets, ícones, `manifest.webmanifest` e registro do Service Worker (`./sw.js`) devem usar caminhos relativos (`./`) para funcionar perfeitamente em subpastas do GitHub Pages (ex: `https://<usuario>.github.io/<repo>/`).
3. **Configuração PWA para iPhone:**
   - Meta tags Apple (`apple-mobile-web-app-capable="yes"`, `apple-mobile-web-app-status-bar-style="black-translucent"`, `apple-mobile-web-app-title="P&C Tracker"`).
   - `manifest.webmanifest` com `display: "standalone"`, `start_url: "./"`, `scope: "./"` e ícones SVG/PNG embutidos ou locais.
   - `sw.js` com cache offline básico (Cache-First para assets estáticos).
4. **Proteção contra a Regra de 7 Dias do iOS Safari:**
   - Salvar automaticamente todas as alterações no `localStorage`.
   - Incluir botões obrigatórios de **Exportar Backup (`.json`)** e **Importar Backup (`.json`)**, pois o iOS Safari pode limpar o `localStorage` de PWAs que ficarem 7 dias sem serem abertos.
5. **Integração com IA ("Copiar Estado para IA"):**
   - Botão fixo/destacado que copia para a área de transferência (`navigator.clipboard.writeText`) um JSON enxuto com o estado atual da conta e resumo das prioridades.
   - Modal/campo para colar um JSON atualizado retornado pela IA e sobrescrever o estado local.

## 3. Convenções do Jogo (Obrigatório na UI)
- **Priorizar nomes oficiais em inglês:** `Citadel`, `War Hall`, `Embassy`, `Warehouse`, `Cavalry Camp`, `Infantry Camp`, `Weapon Forge`, `Institute`, `Hero Plaza` (`Recruit` / `Redeem`), `Auction House` (`Bank`), `Mesdi Portal`, `Monster Dens`, `Sapphire Mine`, `Totems`, `Curios`, `Favorability`, `Hero Bond`, `Enhancement`, `Shards`, `Diamonds`.
- **Diferença entre Classes de Heróis:**
  - **Civil:** Bônus de tropas (*Troop HP*, *DEF*, *ATK*, *Troop Capacity*, *Rally Size*) e de economia são **100% passivos** apenas por existirem na conta nos marcos de nível (**Lv. 1**, **Lv. 31**, **Lv. 131**). Não precisam entrar nas marchas no mapa.
  - **Military:** Bônus de tropa (*Archer*, *Cavalry*, *Infantry*) aplicam **apenas quando lideram uma marcha** com tropas daquele tipo.

## 4. Funcionalidades da Interface Sugeridas
- **Aba 1: Heroes (`33` heróis pré-carregados)**
  - Filtros por Estrelas (`6★`, `5★`, `4★`, `3★`, `2★`), Classe (`Civil`, `Military`) e Elemento (`Ice`, `Fire`, `Dark`, `Light`, `Nature`).
  - Controles rápidos por card: `+1 Lv`, `+5 Lv`, `+Enh`, input numérico para `Shards` e tag visual da prioridade atual.
  - Destaque para marcos críticos de nível: `11`, `31`, `71`, `130`, `131`, `210`, `211`.
- **Aba 2: Citadel & Inventory**
  - Contadores para prédios principais (`Citadel`, `War Hall`, `Embassy`, `Warehouse`, `Cavalry Camp`, `Weapon Forge`).
  - Controle dos 3 `Totems` (3★ Bear, Eagle, Wolf) e nível de aprimoramento (`+7`).
  - Estoque de `Diamonds`, `Sapphires`, `Evolution Books` (`T1`, `T2`, `T3`, `T4`, `T5`), `5★ Omni Hero Shards` e `Curio Scrolls`.
- **Aba 3: Lineups & Strategy**
  - Exibição das formações ativas (*Match-3 Boss/Damage*, *Match-3 Heavy Survival*, *Monster Den Rally*) e checklist das metas atuais da conta.
- **Aba 4: Sync / JSON**
  - Botão **Copiar JSON para Chat IA**, **Colar JSON**, **Baixar `.json`** e **Restaurar Estado Inicial**.

## 5. Resumo Estratégico Atual da Conta
- **Perfil:** Sem foco em um único tipo de tropa (treinando todas, atualmente com `T6 Infantry` liberada e subindo `Cavalry Camp` rumo ao `Lv. 19`).
- **Meta de Construção:** `Citadel 19` → `Citadel 20` (exige `Wall 19` + `Cavalry Camp 19`, que por sua vez exige `Warehouse 19`) → preparar `Embassy 21` + `War Hall 21` para o `Citadel 22` (reservando `~50.000 Diamonds` para comprar `War Hall Scrolls`).
- **Economia de Diamonds (`Auction House -> Bank`):** Girar o teto de `1.500 Diamonds` no plano de **1 Dia (7% = +105 Diamonds/dia)** sempre que disponível; nunca usar o plano de 7 dias (paga os mesmos 7% travando por 1 semana); usar 14 ou 30 dias se o plano diário tiver limite.
- **Prioridade de Evolução de Heróis:**
  1. **Hero EXP:** Completar `Sirona` (`Lv. 162 -> 210`), depois subir `Snowball & Ivy`, `Moleg` e `Edmund` (`Lv. 31 -> 71`) e `Odell` (`Lv. 31 -> 130`).
  2. **T4 Evolution Books:** Romper `Gina` (`Lv. 130 +4 -> 131` para `+8.000 Troop Capacity` passiva), depois `Wu Kong`, `Snowball & Ivy`, `Moleg` e `Edmund` para `Lv. 131`.
  3. **T5 Evolution Books:** Juntar `200` livros para romper `Edith` (`Lv. 210 -> 211+`) e liberar o primeiro slot de `Curio`.
  4. **Hero Plaza (Redeem) & Shards:** Subir todos os `2★` e `3★` até `+5` antes de reciclar excedentes; gastar pontos de reciclagem em fragmentos da `Edith` (`13/20` para `+2`).
