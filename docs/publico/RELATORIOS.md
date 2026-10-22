# Relatórios e agente

O relatório em `web/app.js` combina cálculos locais com narrativa opcional do agente.
Sem IA disponível ou resposta utilizável, aplica leitura por regras. Inclui período,
KPIs, comparação, campanhas, investigação priorizada, funil e próximos passos.

A resposta esperada é JSON com `headline`, `intro`, `interpretation`, `highlights`,
`attention`, `actions` e `campaignReviews`. Cada campanha usa `name`, `reading` e
`investigation`. A interface identifica análise assistida e fallback local, inclusive
quando determinada campanha não recebeu avaliação da IA.

O pedido orienta o agente a usar apenas os dados fornecidos, distinguir fato de
hipótese e não inventar vendas, receita, metas ou causas. Reconhecimento não deve
ser julgado só por leads. As ações orientam investigação e testes, sem alterar
automaticamente orçamento. Instruções não garantem acerto: revise números, bases,
denominadores e conclusões antes de enviar o relatório.

HTML baixado e PDF impresso podem conter clientes, campanhas, indicadores e imagens.
Não publique esses arquivos nem capturas da operação privada. Para demonstrar o
projeto, use futuramente dados inteiramente fictícios, sem derivação dos dados reais.

Pedidos e contexto habilitado podem ser transmitidos ao provedor externo. Não
habilite essa integração com dados de terceiros sem a autorização apropriada.
