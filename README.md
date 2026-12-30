# zingpoker

Planning poker do time: salas em tempo real, votação escondida até a revelação, média/mediana/faixa, nota final fechada pela PO, import/export em markdown e integração com Jira e Outline.

## Como funciona

- **Criar sala**: quem cria é a **host (PO)**. A chave de host fica guardada no navegador dela; só ela muda cards, fases, notas e integrações.
  Para abrir como host em outro aparelho: clique no bloco da sprint › “Copiar link de host” (não mande esse link pro time).
- **Time**: entra pelo link da sala, escolhe nick, ícone e cor (ou “Sortear”). Dá pra entrar só como observador.
- **Rodada**: Discutir → Votar → Revelar. Cartas de 4 a 30, ou qualquer número em “Digitar valor” (aceita ,5).
  Os votos ficam escondidos no servidor até a PO revelar.
- **Nota final**: a PO confirma (vem sugerida a média) e passa pro próximo card.
- **Ajustes pra descrição**: a PO anota o que precisa mudar no card; sai no export.
- **Cards**: adicionar, editar, reordenar e remover; importar `.md` (cada `##` vira um card; `PLA-3782` ou `[T07]` no começo vira o número; `[TAG]` vira tag); exportar `.md` com notas e votos.
- **Jira**: puxa issues por JQL e grava os story points das notas fechadas.
- **Outline**: importa cards de um documento e publica o resumo da sessão.

As salas expiram depois de 120 dias sem uso.

## Rodar localmente

```bash
npm install
npm run dev
```

Sem Redis configurado, os dados ficam na memória do servidor (somem ao reiniciar). Serve pra testar.

```bash
npm test          # testes do import/export e das estatísticas
npm run typecheck
```

## Publicar na Vercel

1. Em [vercel.com/new](https://vercel.com/new), importe este repositório (framework: Next.js, sem configuração extra).
2. No projeto, aba **Storage** › **Create Database** › **Upstash for Redis** (plano grátis) › conecte ao projeto.
   A Vercel cria sozinha `KV_REST_API_URL` e `KV_REST_API_TOKEN`.
3. (Opcional) Em **Settings › Environment Variables**, adicione as do Jira e do Outline (veja `.env.example`).
4. Faça um novo deploy (**Deployments › Redeploy**) para pegar as variáveis.

O plano grátis da Upstash (500 mil comandos/mês) aguenta várias planning por semana: a tela consulta a sala a cada 1,5 s (15 s com a aba em segundo plano) e cada consulta é um comando.

### Variáveis de ambiente

| Variável | Para quê |
| --- | --- |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Redis (Upstash). Também aceita `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`. |
| `JIRA_BASE_URL` | ex.: `https://suaempresa.atlassian.net` |
| `JIRA_EMAIL`, `JIRA_API_TOKEN` | conta e [token de API](https://id.atlassian.com/manage-profile/security/api-tokens) com acesso ao projeto |
| `JIRA_STORY_POINTS_FIELD` | id do campo de story points (padrão `customfield_10016`) |
| `JIRA_DEFAULT_JQL` | filtro que já aparece preenchido (opcional) |
| `OUTLINE_BASE_URL` | padrão `https://app.getoutline.com` |
| `OUTLINE_API_TOKEN` | token em Outline › Settings › API |
| `OUTLINE_COLLECTION_ID` | coleção onde o resumo é publicado |

Os tokens ficam só no servidor; o navegador nunca vê.

**Achar o campo de story points do Jira:** abra `https://SUAEMPRESA.atlassian.net/rest/api/3/field` logado e procure por “Story point”: o `id` é o valor (`customfield_…`).

## Estrutura

- `app/` páginas (`/` cria sala, `/r/[id]` é a sala) e rotas da API (`app/api/rooms/...`)
- `components/` telas: entrada, sala, painel da host, editores
- `lib/room.ts` regras da sala (votos, fases, permissões da host)
- `lib/store.ts` Redis ou memória
- `lib/markdown.ts` import/export
- `lib/integrations.ts` Jira e Outline
