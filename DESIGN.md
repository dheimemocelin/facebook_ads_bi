---
name: Meta BI
description: Sistema operacional neutro da interface principal e referência preservada do BI v2.
colors:
  main-background-light: "oklch(0.99 0 0)"
  main-background-dark: "oklch(0 0 0)"
  main-foreground-light: "oklch(0 0 0)"
  main-foreground-dark: "oklch(1 0 0)"
  main-card-light: "oklch(1 0 0)"
  main-card-dark: "oklch(0.14 0 0)"
  main-border-light: "oklch(0.92 0 0)"
  main-border-dark: "oklch(0.26 0 0)"
  main-series-light: "#27272a"
  main-series-dark: "#d9d9de"
  main-gain-light: "#268259"
  main-gain-dark: "#67c6a2"
  main-risk-light: "#bd4545"
  main-risk-dark: "#ef9696"
  operational-blue: "#356df3"
  gain-green: "#31a36f"
  risk-red: "#d95555"
  attention-amber: "#b7791f"
  cool-canvas: "#f6f8fc"
  continuous-surface: "#fefefe"
  decision-ink: "#172033"
  secondary-ink: "#687286"
  cool-divider: "#e3e7ee"
typography:
  main-headline:
    fontFamily: '"Manrope Variable", Manrope, sans-serif'
    fontSize: "25px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.03em"
  main-body:
    fontFamily: '"Manrope Variable", Manrope, sans-serif'
    fontSize: "13px"
  main-metric:
    fontFamily: '"Manrope Variable", Manrope, sans-serif'
    fontSize: "26px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-0.025em"
  display:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "clamp(22px, 2vw, 30px)"
    fontWeight: 750
    lineHeight: 1.12
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "normal"
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "normal"
rounded:
  main-control: "6px"
  main-panel: "9px"
  control: "8px"
  group: "12px"
  surface: "14px"
spacing:
  main-unit: "4px"
  main-panel: "20px"
  compact: "7px"
  control: "10px"
  grid: "14px"
  section: "20px"
  surface: "24px"
components:
  main-button:
    backgroundColor: "var(--primary)"
    textColor: "var(--primary-foreground)"
    rounded: "{rounded.main-control}"
    height: "36px"
    padding: "8px 16px"
  main-panel:
    backgroundColor: "var(--card)"
    textColor: "var(--foreground)"
    rounded: "{rounded.main-panel}"
    padding: "{spacing.main-panel}"
  decision-surface:
    backgroundColor: "{colors.continuous-surface}"
    textColor: "{colors.decision-ink}"
    rounded: "{rounded.surface}"
    padding: "{spacing.section}"
  period-control:
    backgroundColor: "{colors.continuous-surface}"
    textColor: "{colors.secondary-ink}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "30px"
---

# Design System: Meta BI

## Overview

**Creative North Star: "Central de Decisão"**

A interface principal usa um ambiente operacional neutro, compacto e preciso, baseado no tema Vercel. Preto, branco e cinza organizam navegação e análise; verde comunica conversas e ganho. O tema oferece claro, escuro e sistema.

**Escopo:** esta seção descreve `frontend/src`, compilado para `web/index.html`. A adoção de React e dos componentes MIT do template Kiranism/tanstack-start-dashboard foi autorizada para esta interface; a licença está em `frontend/LICENSE.template`. `web/classic.html` preserva a interface anterior. O BI v2 em `web/bi/` não foi reformulado nesta etapa.

Os tokens com prefixo `main-` pertencem à interface principal; os demais preservam o sistema do BI v2. Na interface principal, as fontes normativas são `frontend/src/styles/vercel.css`, seus ajustes em `app.css` e os componentes em `frontend/src/components`. Para o BI v2, continuam normativos `web/bi/css/tokens.css` e as regras preservadas abaixo. Não transferir automaticamente paletas ou medidas entre essas superfícies.

**Key Characteristics:**
- Neutros de alto contraste e cor semântica contida.
- Manrope e números tabulares.
- Dashboard limitado à altura da tela e rolagem nas regiões de conteúdo.
- Contexto de métricas e comparação acessível também em telas pequenas.

### BI v2 — referência preservada (`web/bi/`)

**Creative North Star: "Central de Decisão"**

O Meta BI usa uma linguagem empresarial convencional, precisa e premium. A interface prioriza leitura rápida em ambientes operacionais: superfícies claras, hierarquia tipográfica compacta, dados tabulares e cor reservada para estado e decisão.

A composição evita fragmentar informação relacionada em cartões equivalentes. Métricas que explicam a mesma decisão permanecem em regiões contínuas; recomendações usam agrupamentos comparáveis e densos.

**Key Characteristics:**
- Superfícies quase brancas sobre um campo frio.
- Azul operacional e cores semânticas usadas com parcimônia.
- Bordas finas, raios moderados e pouca elevação.
- Números tabulares e títulos compactos de alto contraste.

## Colors

### Interface principal

**Primary:** seleção, botões e série principal usam neutros que acompanham o tema. `--primary` inverte entre preto e branco; `--chart-neutral` mantém a série legível. Conversas usam `--chart-positive`; melhora usa `--gain` e risco usa `--risk`. Investimento não recebe julgamento automático de ganho apenas por aumentar.

**Neutral:** fundo, cartões, divisores e texto usam as variáveis do tema Vercel. Usar `--muted-foreground` para metadados e `--ring` para foco, respeitando as variantes claro e escuro. As cores de gráficos fornecidas pelo template não substituem as atribuições semânticas efetivamente usadas no dashboard.

**The Semantic Restraint Rule.** Cor forte comunica estado ou série identificada; a seleção principal permanece neutra.

### BI v2 — referência preservada (`web/bi/`)

A paleta combina neutros frios com acentos semânticos inequívocos.

### Primary
- **Azul Operacional:** identifica seleção, série principal e estado de manutenção.

### Secondary
- **Verde de Ganho:** indica melhora, eficiência e oportunidade de escala.
- **Vermelho de Risco:** identifica deterioração, custo elevado e redução sugerida.
- **Âmbar de Atenção:** representa estabilidade cautelosa ou necessidade de observação.

### Neutral
- **Campo Frio:** fundo geral que separa o shell das superfícies de conteúdo.
- **Superfície Contínua:** base de painéis de decisão e análise.
- **Tinta de Decisão:** títulos, números e informação prioritária.
- **Tinta Secundária:** explicações, metadados e rótulos.
- **Divisor Frio:** bordas e separadores internos de 1px.

**The Semantic Restraint Rule.** Cor forte comunica estado, série ou ação; nunca decora uma região sem significado operacional.

## Typography

### Interface principal

Manrope Variable é carregada localmente por `@fontsource-variable/manrope`. A declaração Geist do template não define a tipografia final: `app.css` e a configuração do tema aplicam Manrope.

Títulos de página usam headline principal; títulos analíticos usam (14px, peso 650), texto base (13px), rótulos (11px) e comparação (10px). Indicadores usam a escala principal de métricas, reduzida conforme altura e largura disponíveis. Valores fortes usam `font-variant-numeric: tabular-nums`.

### BI v2 — referência preservada (`web/bi/`)

**Display Font:** Manrope (com fallback de sistema)
**Body Font:** Manrope (com fallback de sistema)

**Character:** geométrica, clara e econômica, com contraste de peso suficiente para leitura executiva sem aparência editorial.

### Hierarchy
- **Display** (750, fluido de 22px a 30px, 1.12): saúde geral e mensagem dominante.
- **Headline** (750, 17px, 1.25): títulos de regiões analíticas.
- **Metric** (700, fluido de 25px a 34px, 1): valores primários com números tabulares.
- **Body** (500, 13px, 1.5): explicações curtas, limitadas a cerca de 65 caracteres por linha.
- **Label** (700, 11px, 1.25): rótulos, comparações e metadados.

**The Numeric Priority Rule.** Valores usam maior escala e menor altura de linha; rótulos explicam, mas nunca competem com o número.

## Layout

### Interface principal

O shell ocupa (100dvh), sem rolagem do documento. O inset desktop reserva cabeçalho (56px) e rodapé (30px); a área central usa `minmax(0, 1fr)` e regiões com `min-height: 0`. Tabelas, listas, formulários longos e conversa rolam internamente.

Sidebar recolhível, breadcrumb e busca de comandos estruturam o shell. Filtros globais de conta e período mostram datas explícitas. No desktop, quatro indicadores antecedem o gráfico e o resumo lateral; a composição detalhada desta superfície está em `.impeccable/surfaces/overview.md`.

A largura de (1000px) remove o resumo lateral; até (767px), os indicadores formam duas colunas, filtros reorganizam-se e a navegação usa painel móvel. Os intervalos de comparação continuam visíveis. Até (400px), a densidade aumenta sem remover o acesso à definição de Resultados. A altura de (820px) reduz espaçamentos. Preservar o documento na altura da viewport nas duas variantes de tema.

### BI v2 — referência preservada (`web/bi/`)

O conteúdo usa grids com intervalo recorrente de 14px. No desktop, a sidebar fixa organiza as nove áreas e os filtros globais permanecem no topo. Na Visão Geral, KPIs e saúde formam a primeira linha; tendência e alertas ocupam a segunda; a tabela operacional fecha a leitura. Abaixo de 1180px, regiões analíticas passam para uma coluna. Abaixo de 900px, a navegação vira off-canvas e os cartões empilham sem overflow horizontal.

## Elevation & Depth

### Interface principal

Profundidade vem sobretudo de bordas de (1px), contraste tonal e agrupamento. Painéis analíticos permanecem planos; campos e botões outline usam sombra mínima, enquanto popovers, menus e painéis móveis podem usar a elevação do template para indicar sobreposição. Foco usa contorno visível de (2px), afastado (3px), além dos estados próprios dos componentes. Movimento de sidebar usa transições de (200ms); respeitar `prefers-reduced-motion`, como em `app.css`.

### BI v2 — referência preservada (`web/bi/`)

O sistema é plano por padrão. A profundidade vem da diferença tonal entre campo e superfície e de bordas frias de 1px; sombras ficam restritas ao shell legado e a estados transitórios.

**The Border-First Rule.** Painéis de conteúdo usam borda ou sombra, nunca os dois como decoração concorrente.

## Shapes

### Interface principal

Painéis e indicadores usam cantos discretos (`main-panel`); campos e botões usam `main-control`. Bordas finas delimitam regiões. Avatares e posições do ranking podem ser circulares. A escala do template parte de (0.5rem); não aplicar os raios do BI v2 sobre os componentes React.

### BI v2 — referência preservada (`web/bi/`)

Superfícies usam cantos moderados de 14px; grupos internos usam 12px; controles compactos usam 8px. Círculos ficam reservados a indicadores e estados pontuais.

## Components

### Interface principal

- **Buttons:** primário neutro, outline, secondary, ghost e destructive conforme `components/ui/button.tsx`. Hover usa a tonalidade correspondente; foco é visível; desabilitado reduz opacidade e bloqueia interação.
- **Cards / Containers:** fundo `--card`, borda `--border`, sem sombra analítica decorativa. Indicadores usam padding (16px 18px), reduzido em telas menores.
- **Inputs / Fields:** neutros, borda de (1px), estados de foco, erro e desabilitado dos componentes locais. Datas e conta permanecem compreensíveis no tema claro e escuro.
- **Navigation:** sidebar recolhível no desktop, painel móvel, breadcrumb e busca de comandos; seleção neutra e ícones vetoriais consistentes.
- **Indicadores:** Investimento, Resultados, Custo por resultado e Taxa de cliques. Comparações usam o período anterior de mesma duração. Sem base, exibir “Sem base comparativa”; sem dados, “—”. Queda de custo pode ser ganho; aumento de gasto permanece neutro.
- **Contexto de Resultados:** leads + conversas, sem equivalência a pessoas únicas ou vendas. O rodapé desktop e o popover acessível acionado no indicador mantém a definição disponível. Não depender de hover para acessar essa informação no mobile.
- **Gráficos:** Recharts com tooltip interativo, modos de resultados, investimento e custo; cores neutras e verde conforme série. Ausência de dado não vira série inventada.
- **Tabelas:** TanStack Table com busca, paginação e seleção de colunas. Registros por anúncio e análise por idade carregam sob demanda. Preservar estados de carregamento, vazio, erro e imagem ausente.
- **Aparência e usuários:** seletor claro/escuro/sistema e telas de usuários com persistência no backend. A disponibilidade operacional dos endpoints depende do servidor em execução; o design não substitui a confirmação de ativação.

### BI v2 — referência preservada (`web/bi/`)

### Cards / Containers
- **Corner Style:** moderadamente curvo (14px).
- **Background:** superfície branca ou tonalidade semântica muito clara.
- **Shadow Strategy:** sem sombra em repouso.
- **Border:** linha fria de 1px.
- **Internal Padding:** 20px ou 24px conforme a importância da região.

### Inputs / Fields
- **Style:** fundo claro, contorno frio e raio compacto de 8px.
- **Focus:** mudança para azul operacional com anel visível.

### Navigation
- O shell usa navegação lateral para Visão Geral, Campanhas, Conjuntos, Anúncios, Públicos, Conversões, Relatórios, Alertas e Configurações.
- Filtros de conta e período são globais e permanecem visíveis no topo.
- Em telas estreitas, a lateral sai do fluxo e o conteúdo ocupa uma única coluna.
- Ações do shell usam SVGs lineares de 18px, com traço de 1.8px e o mesmo peso visual.

### Matriz de Ação
- Três grupos comparáveis usam apenas uma leve mudança tonal, ponto semântico e divisores finos.
- Itens são linhas densas, não cartões aninhados.
- Recomendações permanecem explicitamente indicativas.

## Do's and Don'ts

### Interface principal

- **Do** manter definições, datas, filtros, atualização e ausência de comparação acessíveis.
- **Do** preservar contraste e significado das séries nos temas claro e escuro.
- **Do** manter comparações legíveis no mobile e acesso por toque/teclado ao contexto de Resultados.
- **Do** usar rolagem interna para conteúdo extenso sem aumentar a altura do documento.
- **Don't** atribuir automaticamente ao BI v2 o tema neutro ou a arquitetura React.
- **Don't** apresentar resultados como vendas ou pessoas únicas.
- **Don't** substituir estados vazios por números fictícios ou ocultar erros.

### BI v2 — referência preservada (`web/bi/`)

### Do:
- **Do** manter métricas relacionadas em uma única região contínua.
- **Do** usar verde, azul, vermelho e âmbar somente com significado operacional.
- **Do** preservar a ordem de decisão ao adaptar para mobile.
- **Do** apresentar estados vazios e ausência de base comparativa de forma explícita.

### Don't:
- **Don't** transformar a página em uma grade de cartões de mesmo peso.
- **Don't** usar gradientes, vidro ou brilho como decoração de conteúdo.
- **Don't** converter sinais indicativos em ordens automáticas de orçamento.
- **Don't** usar cor semântica em grandes áreas sem um estado correspondente.
- **Don't** usar emoji ou caracteres Unicode como substitutos de ícones.
