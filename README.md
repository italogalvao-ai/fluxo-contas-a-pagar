# Fluxo — Painel de contas a pagar

MVP responsivo para acompanhar despesas, vencimentos e pagamentos. Construído com React + Vite e preparado para publicação na Netlify.

## Rodar localmente

```bash
npm install
npm run dev
```

## Build de produção

```bash
npm run build
```

O arquivo `netlify.toml` já define o comando de build, a pasta `dist`, o fallback da SPA e cabeçalhos de segurança/cache.

## Funcionalidades

- indicadores financeiros e gráficos de visão geral;
- mesa de revisão da diretoria com pauta diária detalhada;
- aprovação ou devolução de pagamentos e progresso da rodada;
- detalhamento de documento, centro de custo, responsável e dados bancários;
- importação validada de arquivos Excel/CSV, com modelo para download;
- bloqueio de documentos duplicados e exportação da pauta em CSV;
- login corporativo com Netlify Identity em ambientes publicados;
- armazenamento compartilhado com Netlify Blobs;
- API protegida e trilha de auditoria para importações, aprovações e devoluções;
- listagem, pesquisa e filtros de contas;
- cadastro de nova despesa;
- registro de pagamento;
- persistência local no navegador;
- layout responsivo para desktop e celular.

## Segurança e ambientes

- Em produção, o painel exige autenticação e usa Blobs com consistência forte.
- Deploys de teste usam armazenamento isolado do ambiente de produção.
- O modo demonstrativo só é habilitado em `localhost`.
- Nenhuma credencial do banco financeiro é usada ou armazenada.
