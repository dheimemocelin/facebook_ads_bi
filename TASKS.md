# TASKS.md - Backlog Priorizado e Plano de Execução (Meta BI v2)

## Solicitação adicional: interface principal profissional

### `DEV-06`: Dashboard original baseado na referência TanStack
- **Status:** implementação, ativação e validação concluídas.
- **Escopo entregue:** React autorizado pelo usuário, componentes do template MIT, entrada em `web/index.html`, clássico preservado em `web/classic.html`, temas preto/claro, uso da altura da tela sem rolagem do documento, navegação recolhível, busca por atalhos, tabelas paginadas, gráficos interativos, filtros globais, relatório executivo, usuários persistentes e assistente conectado ao serviço local de IA.
- **Relatorio executivo:** estrutura baseada na referencia enviada, com navegacao por secoes, indicadores, evolucao, campanhas, funil, criativos e gestao; identidade Meta BI em paleta teal/azul, emojis pontuais e modos Auto/Computador/Celular. Removida qualquer identificacao DDM; metricas e conteudo seguem exclusivamente os dados disponiveis no Meta BI.
- **Assistente e contas:** respostas Markdown seguras; contexto de contas e campanhas consultado pela visão Gold agregada; aliases compartilhados em `shared/account_name_rules.json` e nomes canônicos também emitidos pela dimensão Gold.
- **Validação:** build TypeScript/Vite, navegador com fixtures em 12 rotas e desktop/mobile, testes sintéticos de contas/assistente e agregações Gold, testes de usuários em armazenamento temporário, regressões de workspace/criativos/relatório e sanitização pública. Nenhum teste alterou o DuckDB de produção.
- **Operação:** servidor atualizado na porta 5500 e serviço de IA ativo na 8001. Nenhum usuário real foi criado e nenhuma credencial foi alterada.
- **Preservação:** DEV-01 e DEV-05 e as alterações anteriores continuam sem serem reiniciadas ou incluídas em commits desta entrega.

<!-- Versão 1.0 - Coordenador Técnico -->

Este documento define o backlog prioritário para evolução do **Meta BI v2**, detalhando critérios de aceite, dependências e tarefas independentes para Desenvolvimento (DEV) e Garantia da Qualidade (QA).

---

## Matriz de Rastreabilidade e Prioridades

| ID | Prioridade | Épico / Área | Responsável | Dependência | Paralelizável |
|---|---|---|---|---|---|
| **DEV-01** | P0 (Bloqueador) | Roteamento & Unificação do BI v2 | Dev Frontend | Nenhuma | Sim (com DEV-05) |
| **QA-01** | P0 | Teste de Navegação & Integridade de Rotas | QA Agent | DEV-01 | Após DEV-01 |
| **DEV-02** | P1 (Crítico) | Paridade de Dados em Criativos (`CreativesPage`) | Dev Frontend | DEV-01 | Sim (com DEV-03) |
| **QA-02** | P1 | Validação Visual & Sanitização de Criativos | QA Agent | DEV-02 | Após DEV-02 |
| **DEV-03** | P1 (Crítico) | Análise de Faixa Etária (`age`) em Públicos | Dev Frontend | DEV-01 | Sim (com DEV-02) |
| **QA-03** | P1 | Validação de Agregações Demográficas | QA Agent | DEV-03 | Após DEV-03 |
| **DEV-04** | P2 (Importante) | Relatório Executivo & Exportação no BI v2 | Dev Frontend | DEV-01 | Sim (com DEV-02, DEV-03) |
| **QA-04** | P2 | Teste de Segurança XSS & Exportação HTML | QA Agent | DEV-04 | Após DEV-04 |
| **DEV-05** | P2 (Importante) | Otimização de Agregações Gold & Lazy Loading | Dev Dados | Nenhuma | Sim (com DEV-01, DEV-02, DEV-03) |
| **QA-05** | P2 | Benchmark de Carga & Regressão de Dados | QA Agent | DEV-05 | Após DEV-05 |

---

## Detalhamento das Tarefas

### Épico 1: Roteamento e Unificação da Interface BI v2 (`web/bi`)

#### `DEV-01`: Despacho Limpo de Páginas e Limpeza de Código Redundante
- **Contexto:** Atualmente em `web/bi/js/main.js` e `EntityPage.js` existem duplicações de renderização (ex.: rota `audiences` injeta duas tabelas diferentes de forma consecutiva; rota `conversions` retorna antes de completar e tem código morto; páginas como `CreativesPage` e `ReportsPage` são chamadas por dentro de `EntityPage` com tratamentos heterogêneos).
- **Escopo:**
  - Centralizar o roteador em `web/bi/js/main.js` ou modularizar o dispatch de páginas especializadas.
  - Garantir que cada rota monte sua própria estrutura isolada e limpa.
  - Eliminar código inalcançável e chamadas duplicadas a componentes de leads.
- **Critérios de Aceite:**
  1. Todas as 10 rotas (`overview`, `campaigns`, `adsets`, `ads`, `creatives`, `audiences`, `conversions`, `alerts`, `reports`, `settings`) renderizam exatamente sua página de destino sem artefatos ou elementos sobrepostos.
  2. Nenhuma exceção de JavaScript é disparada no console ao alternar repetidamente entre as abas.
  3. O estado de filtros globais (conta e período) é propagado com integridade para todas as páginas.

#### `QA-01`: Verificação Automatizada de Rotas e Integridade DOM
- **Contexto:** Garantir que nenhuma alteração de roteamento quebre telas secundárias.
- **Escopo:**
  - Criar/estender script de teste headless em `scripts/` validando a montagem e desmontagem de cada rota.
  - Verificar títulos de página, aria-labels e foco de navegação.
- **Critérios de Aceite:**
  1. Script de teste passa com status de saída 0 para todas as 10 abas.
  2. Verificado que a URL hash reflete o estado correto e suporta histórico de navegação (botão Voltar/Avançar).

---

### Épico 2: Paridade e Desempenho da Biblioteca de Criativos

#### `DEV-02`: Vinculação de Anúncios Reais e Imagens em `CreativesPage`
- **Contexto:** A tela `CreativesPage.js` atualmente recebe o array de `campaigns`, não tendo acesso direto à granularidade de anúncio (`ad_id`) nem às URLs completas de criativos locais (`data/gold/exports/ad_images/`).
- **Escopo:**
  - Ajustar o fluxo de dados em `bootstrap.js` e `CreativesPage.js` para consumir a granularidade de anúncios com criativo disponível em `fact_campaign_age_daily` ou export correlato.
  - Tratar a resolução de caminho de imagem para arquivos locais servidos por `secure_bi_server.py`.
  - Implementar fallback resiliente para anúncios que não possuem imagem baixada.
- **Critérios de Aceite:**
  1. A listagem de criativos exibe a foto do anúncio ou o placeholder com texto legível "Imagem indisponível".
  2. Métricas de investimento, leads, conversas, CPL e CTR são calculadas no nível de anúncio/criativo e ordenadas por resultados.
  3. Não há requisições 404 quebradas no console causadas por URLs inválidas.

#### `QA-02`: Validação Visual e Sanitização de URLs de Mídia
- **Contexto:** Proteção contra URLs inseguras e garantia de layout em grid responsivo.
- **Escopo:**
  - Executar testes contra injeção de URLs maliciosas (`javascript:`, schemas desconhecidos).
  - Validar cálculo de ordenação e deduplicação de anúncios.
- **Critérios de Aceite:**
  1. Conformidade total com os testes já estabelecidos em `scripts/test_monthly_creatives.cjs`.
  2. Grid de cards de criativo permanece legível e alinhado conforme o [DESIGN.md](DESIGN.md).

---

### Épico 3: Análise Detalhada de Faixa Etária e Demografia

#### `DEV-03`: Módulo Analítico de Faixa Etária (`age`)
- **Contexto:** O pipeline gera `fact_campaign_age_daily` com riqueza de dados por idade, mas essa informação ainda não está visualmente explorada no BI v2.
- **Escopo:**
  - Criar um componente analítico em `web/bi/js/components/` (ex.: `AgeDistributionChart.js` ou painel demográfico) integrado à aba `audiences` ou subseção de segmentação.
  - Exibir investimento por faixa etária, conversões e taxa de eficiência (CPL por idade).
- **Critérios de Aceite:**
  1. Distribuição percentual de investimento e resultados por faixa etária (ex.: 18-24, 25-34, 35-44, 45-54, 55-64, 65+).
  2. Respeita a regra de contenção semântica do [DESIGN.md](DESIGN.md) (sem arco-íris de cores; uso de tons neutros com destaques funcionais).
  3. Tratamento de registros sem idade identificada (rotulado como "Não classificado").

#### `QA-03`: Validação de Cálculos e Consistência Demográfica
- **Contexto:** Garantir que o recorte de idade não gere discrepâncias financeiras em relação ao total da campanha.
- **Escopo:**
  - Comparar a soma das fatias por idade com os totais de `fact_campaign_daily`.
- **Critérios de Aceite:**
  1. Variação entre o investimento total e a soma das faixas etárias menor que tolerância de arredondamento (< 0.01%).
  2. Exibição consistente mesmo com filtros de conta única ou múltiplas contas.

---

### Épico 4: Relatório Executivo e Exportação no BI v2

#### `DEV-04`: Integração do Relatório Executivo e Exportação Autônoma
- **Contexto:** O BI v1 possui `executive-report.js` que gera relatórios HTML autônomos para envio à diretoria. O BI v2 possui apenas uma visualização preliminar em `ReportsPage.js`.
- **Escopo:**
  - Conectar a lógica de narrativa de gestão (destaques, atenção, ações recomendadas) ao `ReportsPage.js` do BI v2.
  - Oferecer exportação para download de arquivo HTML autocontido (com CSS inline e dados embutidos) e suporte a impressão/PDF (`@media print`).
- **Critérios de Aceite:**
  1. O botão "Baixar relatório HTML" gera um arquivo independente que abre perfeitamente em qualquer navegador sem necessidade do backend estar rodando.
  2. Todos os textos e variáveis no relatório são devidamente escapados contra XSS.
  3. Layout de impressão limpo, sem barras de navegação ou controles de UI.

#### `QA-04`: Teste de Segurança XSS e Integridade da Exportação
- **Contexto:** Garantir conformidade com os requisitos estritos de segurança do relatório executivo.
- **Escopo:**
  - Executar e expandir `scripts/test_executive_report.cjs`.
- **Critérios de Aceite:**
  1. Passar em 100% dos asserts de `scripts/test_executive_report.cjs`.
  2. O HTML gerado não realiza requisições externas não autorizadas.

---

### Épico 5: Otimização da Camada de Dados (DuckDB & Carga Web)

#### `DEV-05`: Otimização de Agregações Gold e Pré-processamento
- **Contexto:** O cliente web baixa CSVs com dezenas de megabytes (`fact_campaign_daily.csv` ~24MB, `fact_campaign_age_daily.csv` ~26MB) na inicialização, causando latência perceptível.
- **Escopo:**
  - No `src/transform/build_gold_views.py`, adicionar visões e exportações agregadas diárias mais leves para consumo direto das telas de overview (ex.: `agg_campaign_summary_daily.csv`).
  - Ajustar `exportRepository.js` para carregar dados detalhados sob demanda (lazy loading quando o usuário navega para as abas específicas).
- **Critérios de Aceite:**
  1. O payload inicial para renderizar a Visão Geral cai em pelo menos 60%.
  2. Zero regressão na integridade dos dados exibidos no BI clássico e no BI v2.

#### `QA-05`: Teste de Desempenho e Validação de Não-Regressão
- **Contexto:** Validar estabilidade e rapidez do pipeline e do carregamento web.
- **Escopo:**
  - Medir tempo de parse e renderização no navegador.
  - Executar suíte de validação de dados entre Silver e Gold.
- **Critérios de Aceite:**
  1. Tempo de bootstrap inicial menor que 1.5s em ambiente local.
  2. Todos os valores de KPIs coincidem exatamente com as exportações consolidadas.
