# Instalação local

Execute na raiz da distribuição pública. Não sirva a raiz com `python -m http.server`:
isso pode expor arquivos privados. No Linux/macOS, adapte para `.venv/bin/python`.

```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item config/.env.example config/.env
```

Edite `config/.env`, que não deve ser versionado. Preencha `BI_USERNAME`,
`BI_PASSWORD_HASH` e `BI_SESSION_SECRET`. Gere os valores sem pôr a senha no histórico:

```powershell
.\.venv\Scripts\python.exe -c "from getpass import getpass; from src.app.secure_bi_server import hash_password; print(hash_password(getpass('Senha: ')))"
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

Configure um `META_ACCESS_TOKEN` próprio. O pipeline descobre as contas acessíveis
ao token: confira o escopo antes da carga. A versão `META_API_VERSION` do exemplo
é a usada pelo código, não uma garantia de suporte futuro da API.

RD e descoberta orgânica ficam desligados no exemplo. Lead Ads não tem conta fixa:
configure `META_LEADS_ACCOUNT_ID` e `META_LEADS_ACCOUNT_NAME` somente se precisar
importar contatos. Sem conta configurada, essa extração é ignorada.

```powershell
.\.venv\Scripts\python.exe -m src.pipelines.backfill_60d
.\.venv\Scripts\python.exe -m src.app.secure_bi_server --host 127.0.0.1 --port 5500
```

Abra `http://localhost:5500/web/index.html`. A carga acessa APIs e grava arquivos
locais; não foi executada na preparação pública. XLSX pode exigir `openpyxl`, ausente
das dependências atuais: prefira CSV ou instale essa dependência separadamente.

## IA opcional

O relatório funciona por regras locais sem IA. Para análise assistida, configure
`GROQ_API_KEY` e um `GROQ_MODEL` disponível em seu provedor:

```powershell
.\.venv\Scripts\python.exe -m src.app.groq_agent_server
```

O frontend chama `http://localhost:8001/api/groq/chat`, supondo execução no mesmo
computador do navegador. Contexto do banco e SQL ficam desligados no exemplo.
Mesmo assim, dados do pedido de relatório podem ir ao provedor. Leia [Segurança](SEGURANCA.md).
