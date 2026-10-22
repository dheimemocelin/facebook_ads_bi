# Segurança e privacidade

Código público não significa instalação pública. Devem permanecer privados:

- `.env`, chaves, senhas, hashes e segredos de sessão.
- Bronze/Silver/Gold, banco, planilhas, contatos e imagens de anúncios.
- Nomes/IDs de clientes, domínios internos e túneis.
- Logs, relatórios, capturas e histórico Git operacional.

`.gitignore` não remove arquivos já rastreados nem segredos de commits anteriores.
Use um repositório novo com a distribuição revisada, nunca o histórico operacional.

## Limites atuais

O servidor do BI usa hash de senha e cookie assinado, mas é uma implementação local
de referência, não uma solução endurecida para produção. Não há gestão multiusuário
completa ou isolamento por cliente; o cookie atual não tem `Secure`.

O chat do agente não exige a sessão do BI. CORS **não é autenticação**. Mantenha
os serviços em `127.0.0.1`; não exponha o agente diretamente em rede ou por túnel.
Hospedagem pública exige revisão separada de HTTPS, autorização, proteção contra
abuso e infraestrutura. SQL fica desligado por padrão; quando ligado, requer token
separado. Mesmo leitura pode expor informações.

O contexto do banco e pedidos de relatório podem enviar dados ao provedor LLM.
Fontes e recursos visuais também usam CDNs; a aplicação não é inteiramente offline.

Antes de compartilhar, rode scanner de segredos e revisão humana. O preparador
verifica padrões conhecidos, não reconhece toda informação privada. Se algo já
vazou, revogue/rotacione segredos; apagar o arquivo não desfaz a exposição.
