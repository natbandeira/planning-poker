# zingpoker

Planning poker do time: salas em tempo real, votação escondida até a revelação, média/mediana/faixa, nota final fechada pela PO, import/export em markdown e integração com Jira e Outline.

## Como funciona

**Host (PO)**
1. Cria a sala (nome, número da sprint, início e fim).
2. Cai no lobby: copia o link do time, importa os cards (.md ou Outline) e vê as pessoas chegando.
3. Clica em **Iniciar planning** quando quiser (sem mínimo de pessoas).
4. Conduz cada card: Discutir → Votar → Revelar → fecha a nota → próximo card. A PO não vota.
5. Quando todos os cards têm nota, aparece **Finalizar planning**: manda pro Jira e atualiza o Outline, ou baixa o `.md`.
   Dá pra exportar o que já foi definido a qualquer momento pelo botão **Exportar** no topo.

A chave de host fica guardada no navegador de quem criou a sala. Para abrir como host em outro aparelho: clique no bloco da sprint › “Copiar link de host” (não mande esse link pro time).

**Time**
1. Abre o link e escolhe nick, avatar em pixel art, cor e verso da carta (tudo obrigatório; fica salvo no navegador pra próxima planning).
2. Espera a PO iniciar, vota com as cartas de 4 a 30 ou digita qualquer número (aceita ,5).
   Os votos ficam escondidos no servidor até a PO revelar.

**Cards**: importar vários `.md` de uma vez (cada `##` vira um card; `PLA-3782` ou `[T07]` no começo vira o número; `[TAG]` vira tag), editar, reordenar, remover (dentro de “Editar”), anotar ajustes pra descrição.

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
5. Abra `https://SEU-APP.vercel.app/api/health`: deve mostrar `"storage": "redis"` e `"working": true`.
   Se mostrar `"memory"`, o banco não está ligado ao projeto (veja `similarVariables`, que lista só os nomes das variáveis encontradas).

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
