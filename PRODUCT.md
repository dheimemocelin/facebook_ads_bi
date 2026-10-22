# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Diretores e outros tomadores de decisão que precisam acompanhar investimento, resultados e desempenho das empresas em uma visão executiva confiável.
- Gestores de tráfego que precisam investigar contas, campanhas, conjuntos, anúncios, públicos e leads para decidir onde otimizar a operação.

Os dois públicos usam o mesmo produto, mas com profundidades diferentes: a diretoria precisa entender rapidamente o estado da operação; os gestores precisam sair da visão geral e chegar aos detalhes acionáveis.

## Product Purpose

O Meta BI centraliza, em um servidor web privado, os relatórios de mídia paga e leads usados pela operação. Ele existe para facilitar o compartilhamento recorrente de resultados, reduzir a dependência de relatórios montados manualmente e apoiar decisões executivas e operacionais a partir da mesma fonte.

O objetivo de evolução é transformar um BI hoje funcional, porém básico, em um dos pontos fortes da operação: uma experiência que possa ser apresentada com confiança à diretoria e que continue sendo útil no trabalho diário dos gestores de tráfego.

## Positioning

O produto reúne duas camadas de decisão em uma única experiência: leitura executiva dos resultados e investigação operacional da mídia. A diferenciação desejada ainda está em construção; o dashboard deve deixar de ser apenas um local conveniente para enviar relatórios e tornar visível a qualidade da operação por meio de clareza, confiança nos dados e capacidade de aprofundamento.

## Operating Context

- O BI é acessado pelo navegador e publicado a partir de um servidor privado.
- Relatórios são compartilhados com tomadores de decisão e usados internamente pelos gestores de tráfego.
- A operação acompanha múltiplas contas e empresas, com filtros por período, conta, campanha, conjunto, anúncio, faixa etária e origem de lead.
- O fluxo de dados coleta informações de Meta Ads e, opcionalmente, RD Station, processando-as em camadas Bronze, Silver e Gold antes de publicar os arquivos consumidos pelo dashboard.

## Capabilities and Constraints

- Visão geral de investimento, leads, conversas e custo por resultado.
- Análises de performance por empresa, campanha, conjunto e anúncio.
- Análises por faixa etária e criativos.
- Listagem, classificação e exploração de leads.
- Exportação de relatórios em CSV, PNG e PDF.
- Status da atualização do pipeline e assistente de IA opcional.
- Autenticação obrigatória para proteger o dashboard e seus dados.
- A interface atual usa HTML, CSS e JavaScript sem framework e é servida por um backend Python; a evolução deve preservar as integrações e funcionalidades existentes enquanto melhora a experiência.
- O conteúdo e a terminologia do produto são em português do Brasil.
- A experiência precisa acomodar, sem misturar prioridades, a leitura rápida da diretoria e a análise detalhada dos gestores.

## Brand Commitments

- O nome de trabalho presente no produto é “Meta BI”. A manutenção ou substituição desse nome permanece uma decisão aberta.
- Não há logotipo, identidade visual formal ou diretrizes de marca confirmadas no repositório; trabalhos futuros não devem inventar compromissos de marca sem validação.

## Evidence on Hand

- Dados reais de campanhas, contas, faixas etárias, criativos e leads são gerados pelo pipeline e publicados em `data/gold/exports/`.
- O dashboard e os relatórios existentes demonstram as métricas e fluxos já usados pela operação.
- Não há no projeto depoimentos, benchmarks externos, estudos de caso ou alegações comerciais aprovadas; trabalhos futuros não devem fabricá-los.

## Product Principles

1. Servir primeiro à decisão: cada visão deve deixar claro o que aconteceu, por que importa e onde investigar.
2. Unir síntese e profundidade: a diretoria entende a operação rapidamente, enquanto o gestor consegue chegar aos detalhes sem trocar de ferramenta.
3. Tornar a operação apresentável: o produto deve transmitir organização, domínio dos dados e confiança profissional em cada relatório compartilhado.
4. Preservar a verdade dos dados: clareza visual nunca pode esconder definições, períodos, filtros, atualização ou limitações das métricas.
5. Evoluir sem quebrar o fluxo: as funcionalidades e integrações existentes são patrimônio operacional e devem permanecer disponíveis durante o redesign.
