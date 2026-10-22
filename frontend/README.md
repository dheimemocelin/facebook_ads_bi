# Interface principal do Meta BI

Aplicativo React/TypeScript baseado nos componentes do
[TanStack Start Dashboard de Kiranism](https://github.com/Kiranism/tanstack-start-dashboard).
A licença original está em `LICENSE.template`. A adoção de React foi autorizada
pelo usuário durante a reformulação da interface original.

```powershell
npm --prefix frontend ci
npm --prefix frontend run build
```

O build gera `web/dashboard/` e instala a entrada em `web/index.html`.
Na primeira instalação, a interface anterior é preservada em `web/classic.html`.
O servidor Python existente entrega o aplicativo e continua protegendo os exports.
Os arquivos gerados devem ser reconstruídos após alterações de fonte.

Para desenvolvimento, execute `npm --prefix frontend run dev`. O proxy usa
`http://127.0.0.1:5500`; `META_BI_BACKEND` permite apontar para um servidor de
fixtures durante os testes.

A Visão Geral utiliza `agg_campaign_summary_daily.csv`, com fallback para o fato
detalhado quando o agregado não existe. Anúncios, conjuntos, idades e registros
individuais são carregados sob demanda. Métricas e ações da Meta preservam as
definições utilizadas pelo BI clássico.

Os novos endpoints de usuários exigem reiniciar o servidor Python após atualizar
seu código. As contas são gravadas em `config/bi_users.json`, ignorado pelo Git;
o administrador principal continua definido pela configuração existente.
Todos os usuários autenticados compartilham os dados da operação. Os perfis
identificam suas funções; somente o administrador gerencia acessos. Desativação
e redefinição de senha invalidam sessões anteriores.

O assistente usa o serviço opcional em `127.0.0.1:8001` através do backend.
Sua ausência produz um erro explícito, sem respostas demonstrativas.

Validação visual com dados sintéticos: inicie `scripts/preview_workspace.py`
e execute `python scripts/test_dashboard_browser.py` em um Python com Playwright
e Microsoft Edge. O teste acessa somente a porta de fixtures 5519.

A preparação pública continua exportando a interface clássica sanitizada e
excluindo este aplicativo, os bundles, usuários locais e dados privados.
