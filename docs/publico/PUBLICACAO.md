# Publicação

## Preparação no ambiente privado

Execute `python scripts/prepare_public_release.py`. Uma lista explícita seleciona
arquivos e neutraliza personalizações, gerando `public-release/meta-bi/`. Dados,
`.env`, logs, imagens, ferramentas locais, túneis, segunda interface e `.git` não
são copiados. A operação original permanece intacta.

Saída existente causa erro para evitar sobrescrita. Use
`--output public-release/revisao-2` para uma nova cópia. Mudanças no pacote não são
sincronizadas de volta. O preparador é privado: conhece referências da origem e
não acompanha a distribuição. `MANIFEST.json` lista apenas caminhos e hashes públicos.

## Antes de compartilhar

1. Revise manifesto, árvore e conteúdo, inclusive nomes e personalizações.
2. Rode scanner de segredos e revisão humana; o preparador só verifica padrões conhecidos.
3. Confirme ausência de dados, prints, relatórios, credenciais e histórico antigo.
4. Teste com fontes próprias ou dados fictícios independentes.
5. Confirme direitos sobre o código e escolha uma licença. Prestar serviço não
   implica necessariamente autorização para publicar propriedade de terceiros.
6. Copie a distribuição revisada para fora do repositório operacional e inicialize
   um repositório novo, sem importar commits antigos.
7. Inspecione os arquivos staged antes de publicar no destino escolhido.

Esta preparação não cria remoto, commit ou push. Também não publica uma instância.

## Interface única

A distribuição mantém o antigo BI v1, agora simplesmente Meta BI, em
`web/index.html`; o login aponta para ele. A interface alternativa fica fora do
pacote, mas sua cópia privada é preservada para não apagar trabalho.

Não há dados de demonstração neste pacote. Se desejar uma demonstração navegável,
prepare dados inteiramente fictícios; não use dados de cliente, mesmo agregados
ou anonimizados, sem autorização específica.
