# AGENTS.md - Diretrizes para Agentes de IA (Meta BI)
<!-- Versão 1.0 - Coordenador Técnico -->

Este documento estabelece as regras compartilhadas, padrões técnicos e o protocolo de colaboração para todos os agentes de IA que atuam no repositório **facebook_ads** (Meta BI).

---

## 1. Princípios e Regras Fundamentais

1. **Integridade de Produção e Dados:**
   - Nunca modifique nem execute comandos destrutivos no banco de dados analítico de produção (`warehouse/warehouse.duckdb`).
   - Nunca altere, exponha ou registre credenciais reais, chaves de API, senhas ou arquivos de ambiente (`config/.env`).
   - Nunca realize commits diretos ou deploys sem autorização explícita do Coordenador / Usuário.

2. **Preservação de Funcionalidades Atuais:**
   - O BI clássico (`web/index.html`) e seus componentes (`monthly-creatives.js`, `executive-report.js`, `workspace.js`) devem permanecer 100% operacionais durante toda a evolução incremental.
   - Qualquer refatoração no pipeline de dados deve manter compatibilidade com os esquemas consumidos pelas duas interfaces (`web/index.html` e `web/bi/index.html`).

3. **Verdade e Fidelidade aos Dados:**
   - Respeite o princípio do [PRODUCT.md](PRODUCT.md): clareza visual nunca pode esconder definições, períodos, filtros ou ausência de dados.
   - Se não houver dados em um período ou recorte, mostre estado vazio explícito (`—`), nunca invente valores fictícios nem oculte falhas de agregação.

---

## 2. Papéis e Especialização dos Agentes

- **Tech Lead (Coordenador Técnico):**
  - Mantém o backlog em [TASKS.md](TASKS.md), define contratos de interface, aprova arquitetura e coordena tarefas paralelas.
- **Data Engineer Agent:**
  - Responsável pelas camadas Bronze, Silver, Gold (`src/extract/`, `src/transform/`, `src/pipelines/`).
  - Garante desempenho e integridade em DuckDB e Parquet, otimizando agregações para consumo web.
- **Frontend / UI Agent:**
  - Responsável pelas interfaces em `web/bi/` e `web/`.
  - Implementa páginas, componentes e estados seguindo estritamente o [DESIGN.md](DESIGN.md) (sistema "Central de Decisão").
- **QA & Reliability Agent:**
  - Validações automatizadas via testes em `scripts/` (Node.js e Python).
  - Testes de regressão, segurança (sanitização XSS em relatórios) e integridade de carregamento no navegador.

---

## 3. Padrões Técnicos e Convenções

### 3.1 Python & Engenharia de Dados
- **Python 3.11+ / Windows PowerShell:** Scripts devem ser compatíveis com caminhos do Windows (`pathlib.Path`) e execução local.
- **Camadas Medallion:**
  - **Bronze:** JSON puro da API com timestamp e particionamento diário.
  - **Silver:** Arquivos Parquet limpos, colunares e fortemente tipados.
  - **Gold:** Views no DuckDB (`warehouse.duckdb`) e exports otimizados (`data/gold/exports/`).
- **Performance DuckDB:** Agregações analíticas pesadas devem ser calculadas no DuckDB (Gold) para que o frontend não precise processar dezenas de megabytes no cliente.

### 3.2 Frontend & Design System
- **Tecnologia:** Vanilla JavaScript com ES Modules nativos. Sem dependências ou frameworks externos (React, Vue, etc.) sem alinhamento prévio.
- **Design Tokens ([DESIGN.md](DESIGN.md)):**
  - Uso obrigatório das variáveis de `web/bi/css/tokens.css`.
  - **Cores Semânticas:** Azul Operacional (`#356df3`), Verde de Ganho (`#31a36f`), Vermelho de Risco (`#d95555`), Âmbar de Atenção (`#b7791f`).
  - **The Semantic Restraint Rule:** Cor forte comunica estado ou métrica crítica, nunca decoração arbitrária.
  - **Tipografia:** Família `Manrope` com números tabulares (`font-variant-numeric: tabular-nums`).
- **Segurança Frontend:**
  - Todo dado textual interpolado deve ser sanitizado contra XSS.
  - URLs de imagens de criativos devem aceitar apenas protocolos válidos (`http:`, `https:`, `data:image/` seguro ou caminhos locais autorizados).

---

## 4. Protocolo de QA e Critérios de Conclusão

Nenhuma tarefa é considerada concluída sem passar pelos seguintes gates de qualidade:
1. **Verificação de Regressão:** Executar as suítes de teste existentes:
   ```powershell
   node scripts/test_workspace.cjs
   node scripts/test_monthly_creatives.cjs
   node scripts/test_executive_report.cjs
   python scripts/test_public_release.py
   ```
2. **Checagem de Sintaxe e Imports:** Todo arquivo JS em `web/bi/` deve resolver seus imports relativos sem erros de módulo no console.
3. **Validação de Estados Vazios:** Toda tabela ou gráfico deve ter tratamento para:
   - Filtro sem retorno (ex.: período sem campanhas).
   - Ausência de comparação com período anterior.
   - Imagens de criativos ausentes (fallback elegante sem quebrar layout).
