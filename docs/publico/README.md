# Meta BI

Projeto de referência para análise de mídia: extração Meta Ads, processamento em
Python, consultas DuckDB e BI web com relatórios assistidos por IA opcionais.

A distribuição pública contém **um único BI**, em `web/index.html`. Não inclui dados
reais, exemplos derivados de clientes, imagens de anúncios, credenciais ou histórico
Git da operação. Sem configurar suas fontes e executar a carga, não haverá gráficos
populados. Publicar o código não equivale a publicar uma demonstração pronta.

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [Instalação](INSTALACAO.md) | Ambiente, configuração e primeiro acesso |
| [Arquitetura](ARQUITETURA.md) | Componentes e responsabilidades |
| [Dados e métricas](DADOS.md) | Contratos, cálculos e limitações |
| [Relatórios](RELATORIOS.md) | Narrativa, diagnósticos e agente |
| [Operação](OPERACAO.md) | Carga, agendamento e manutenção |
| [Segurança](SEGURANCA.md) | Privacidade e limites da implementação |
| [Publicação](PUBLICACAO.md) | Preparação para compartilhar |

## Escopo e desenvolvimento

Análise por período, conta, campanha e idade; indicadores de investimento, entrega,
cliques, leads e conversas; relatórios HTML e impressão; RD Station e Lead Ads
opcionais. Classificações setoriais de leads (como consórcio) são heurísticas da
implementação e devem ser revistas para outros segmentos.

Python 3.11+ é a base recomendada; dependências fixadas em `requirements.txt`.
Frontend HTML/CSS/JavaScript sem build. Node.js é opcional para verificar sintaxe.
Não anexe dados de produção, prints de clientes ou logs reais a contribuições.

Nenhuma licença foi escolhida nesta preparação. O responsável deve confirmar os
direitos sobre o código e definir os termos antes de publicar.
