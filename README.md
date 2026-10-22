# Meta BI

Plataforma privada de Business Intelligence para campanhas de mídia paga. O projeto reúne coleta de dados, transformação analítica e interfaces para gestores e diretoria.

> Este repositório pode conter dados operacionais locais. Nunca adicione credenciais, exports, bancos DuckDB ou dados de clientes ao Git. Para preparar uma distribuição de código, use `scripts/prepare_public_release.py` e siga `docs/publico/PUBLICACAO.md`.

## Recursos

- Indicadores de investimento, impressões, cliques, leads, conversas e custo por resultado.
- Análises por conta, campanha, conjunto, anúncio e público.
- Relatórios executivos e análise de criativos.
- Assistente de IA opcional conectado às visões Gold.
- Autenticação e controle de acesso ao dashboard.
- BI clássico mantido para compatibilidade operacional.

## Arquitetura

O pipeline organiza os dados em Bronze, Silver e Gold. Python coleta e transforma os dados; DuckDB constrói as visões analíticas; exports Gold atendem às interfaces web.

```text
Meta Ads / RD Station opcional
              ↓
       Bronze → Silver → Gold (DuckDB + exports)
                              ↓
                 Dashboard e BI clássico
```

O dashboard usa HTML, CSS e JavaScript ES Modules. A aplicação é servida pelo backend Python; o frontend principal é compilado com Vite.

## Requisitos

- Windows e PowerShell para os scripts operacionais.
- Python 3.11 ou superior.
- Node.js compatível com a versão de Vite declarada em `frontend/package.json`.
- Token Meta Ads. RD Station e provedor de IA são opcionais.

## Instalação local

Crie e prepare o ambiente Python:

```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
```

Crie a configuração local a partir dos modelos e preencha somente no computador autorizado:

```powershell
Copy-Item config/.env.example config/.env
Copy-Item config/account_name_rules.example.json config/account_name_rules.json
```

`config/.env` guarda credenciais e opções locais. `config/account_name_rules.json` guarda os nomes e identificadores privados das contas. Ambos são ignorados pelo Git.

Instale as dependências e compile o dashboard:

```powershell
npm --prefix frontend ci
npm --prefix frontend run build
```

Execute a carga inicial e inicie o servidor local:

```powershell
.\.venv\Scripts\python.exe -m src.pipelines.backfill_60d
.\.venv\Scripts\python.exe -m src.app.secure_bi_server --host 127.0.0.1 --port 5500
```

Acesse `http://127.0.0.1:5500/web/index.html`. A rotina diária pode ser executada com:

```powershell
.\.venv\Scripts\python.exe -m src.pipelines.daily_job
```

## Testes

Execute as verificações pertinentes a partir da raiz:

```powershell
node scripts/test_workspace.cjs
node scripts/test_monthly_creatives.cjs
node scripts/test_executive_report.cjs
python scripts/test_public_release.py
.\.venv\Scripts\python.exe -m scripts.test_gold_aggregations
```

Os testes de agregação Gold usam banco temporário. Não aponte testes ao banco analítico de produção.

## Estrutura

```text
src/                  Extração, transformação, pipelines e servidores Python
frontend/             Código-fonte do dashboard principal
web/                  Interfaces web e BI clássico
web/bi/               BI v2 em JavaScript ES Modules
config/               Modelos versionados e configuração local privada
data/                 Dados Bronze, Silver e Gold locais (privados)
warehouse/            Banco DuckDB local (privado)
docs/                 Documentação de produto, operação e distribuição
scripts/              Build, validações e utilitários
```

## Documentação

- [Guia operacional](docs/GUIA_OPERACIONAL.md)
- [Documentação para distribuição sanitizada](docs/publico/README.md)
- [Preparação de uma distribuição](docs/publico/PUBLICACAO.md)
- [Licença do template do dashboard](frontend/LICENSE.template)

Consulte também `PRODUCT.md`, `DESIGN.md` e `TASKS.md` para contexto de produto, sistema visual e backlog.
