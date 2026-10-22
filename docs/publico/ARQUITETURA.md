# Arquitetura

```text
Meta Ads / Lead Ads / RD / arquivos
                |
           src/extract
                v
      data/bronze (originais)
                |
   transform_meta_to_silver
                v
      data/silver (Parquet)
                |
        build_gold_views
                v
 DuckDB + data/gold/exports
                |
       secure_bi_server
                v
       web/index.html
                |
 agente opcional -> provedor IA
```

| Caminho | Responsabilidade |
| --- | --- |
| `src/extract/` | Contas, anúncios, idade, orgânico, contatos e Lead Ads |
| `src/pipelines/` | Carga diária e histórico de 60 dias |
| `src/transform/` | Normalização, views DuckDB e exportação |
| `src/utils/common.py` | Caminhos, ambiente, HTTP e utilitários |
| `src/utils/pipeline_status.py` | Registro de execução |
| `src/utils/run_sql.py` | Consultas locais de leitura |
| `src/utils/cleanup_bronze.py` | Retenção; remove snapshots excedentes |
| `src/utils/preview_meta_json.py` | Inspeção de API; saída pode ser privada |
| `src/app/secure_bi_server.py` | Login, sessão e arquivos autorizados |
| `src/app/groq_agent_server.py` | Chat e contexto opcional do banco |
| `web/app.js` | Estado, filtros, métricas, visualização e relatórios |
| `web/styles.css` | Estilos da interface única |
| `web/auth.js` | Cliente de autenticação |
| `scripts/` | Agendamento Windows |

Login, administração e troca de senha são páginas auxiliares, não outros BIs.
Algumas operações administrativas são placeholders: o servidor usa uma credencial
configurada, não uma gestão multiusuário completa.

O navegador lê exports, não DuckDB diretamente. O agente é outro processo e não
compartilha automaticamente a sessão do BI. Views podem referenciar arquivos Parquet:
copiar somente o banco não garante restauração. Fontes opcionais podem falhar com
aviso sem interromper a carga; `ok` não garante cobertura integral.

A distribuição não inclui a interface alternativa, túneis, automações n8n,
configuração local ou regras específicas de nomes/IDs de clientes.
