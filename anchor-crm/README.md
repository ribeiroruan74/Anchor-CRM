# Anchor CRM

Sistema privado de gestão comercial da Anchor Studio: leads, pipeline, follow-up, propostas em PDF, clientes/projetos e financeiro.
Next.js 15 · TypeScript · Tailwind · Supabase (banco + autenticação) · Framer Motion. Pronto para a Vercel e feito para rodar nos planos gratuitos.

Começa **zerado**: nenhum dado de exemplo. Tudo o que aparece é o que você cadastrar, importar ou receber pelo site.

## 1. Supabase (grátis)

1. Crie um projeto em <https://supabase.com>.
2. **SQL Editor** → cole o conteúdo de `supabase/schema.sql` → *Run*. Cria as tabelas e as regras de segurança (RLS): cada linha só é visível ao usuário dono. (Quem já tinha rodado uma versão antiga do schema executa apenas `supabase/update-2026-12.sql`.)
3. **Authentication → Users → Add user**: crie o seu usuário (e-mail + senha). Copie o **User UID**.
4. **Authentication → Sign In / Providers → Email**: desative *Allow new users to sign up* (acesso apenas para você).
5. **Project Settings → API**: copie `Project URL`, `anon key` e `service_role key`.

## 2. Variáveis de ambiente

Copie `.env.example` para `.env.local` (local) ou cadastre as mesmas chaves na Vercel:

| Variável | Para quê |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | conexão do app |
| `SUPABASE_SERVICE_ROLE_KEY` | só servidor; grava leads vindos do site e serve a página pública da proposta (nunca expor) |
| `OWNER_USER_ID` | o User UID do passo 3; dono dos leads do site |
| `ALLOWED_ORIGINS` | domínios da landing autorizados a enviar orçamentos |
| `INTAKE_TOKEN` | opcional; exige o cabeçalho `X-Intake-Token` |

## 3. Rodar

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # produção
```

Deploy: importe o repositório na Vercel, defina as variáveis acima e publique.

## 4. Integração com a landing page

O CRM expõe `POST /api/intake` (público, com CORS por lista de origens, honeypot, validação e limite de requisições).
Na landing, defina `NEXT_PUBLIC_CRM_INTAKE_URL=https://SEU-CRM.vercel.app/api/intake` (e `NEXT_PUBLIC_CRM_INTAKE_TOKEN`, se usar token).
Os arquivos já ajustados estão em `site-integration/` (`src/lib/crm.ts` e `QuoteModal.tsx`). Ao enviar o formulário, o visitante segue para o WhatsApp como antes e, em paralelo, o pedido vira um lead novo (prioridade alta, origem "Site (formulário)", serviço identificado, follow-up para hoje).
Sem a variável, a landing funciona normalmente, sem enviar nada ao CRM.

## Novidades (dezembro/2026)

- **Novo lead por link do Google Maps**: cole o link do negócio (Compartilhar → Copiar link, inclusive o curto `maps.app.goo.gl`). O CRM lê nome e coordenadas do link, busca o endereço aproximado no OpenStreetMap e, quando o OSM tem, telefone e site. Sem chave de API e sem cartão. O que não for encontrado fica para você completar.
- **Análise do site do lead**: o CRM abre o site e marca *sem site*, *site fraco* (sem HTTPS, não adaptado ao celular, lento, sem WhatsApp, desatualizado…) ou *site ok*. O motivo vira gancho nas mensagens de abordagem. Só usa o que foi verificado.
- **CNPJ (BrasilAPI, grátis)**: preenche razão/fantasia, segmento, telefone, e-mail e endereço.
- **Follow-up padrão em 2 dias** (10h) para todo lead novo e após cada mensagem registrada.
- **Mensagens prontas com 2–3 versões** por etapa (botão *Outra versão*); a primeira varia de lead para lead. Sempre revisadas por você antes de abrir o WhatsApp.
- **Hoje**: fila do dia (atrasados primeiro), com mensagem sugerida e botão de WhatsApp; **leads parados** (sem contato há 5 dias ou retorno atrasado) destacados no Pipeline, em Leads e em Hoje.
- **Etiquetas e filtros salvos**: etiquetas livres (as automáticas *sem-site*, *site-fraco* e *google-maps* entram sozinhas), filtros por site/etiqueta/parados e filtros nomeados que ficam salvos na sua conta.
- **Detector de duplicados**: avisa no cadastro (telefone, link do Maps ou CNPJ) e ignora duplicados na importação CSV.
- **Proposta online**: *Copiar link* gera uma página pública (`/p/<token secreto>`) com os itens, a condição 50/50 e o botão **Aceitar** (nome + confirmação). O CRM registra a abertura e o aceite no histórico do lead. Exige `SUPABASE_SERVICE_ROLE_KEY` configurada.
- **Meta e ritmo da semana**: meta de contatos em *Configurações*; barra de progresso e ritmo no Hoje e no Dashboard.
- **PWA**: instalável no celular/computador (*Configurações → Instalar como app*).

## Como funciona

- **Dashboard**: total de leads, novos (7 dias), negociações em andamento (Em negociação + Proposta enviada), follow-ups pendentes (hoje + atrasados), clientes, conversão (clientes ÷ leads), receita prevista (pagamentos pendentes + valor das negociações em andamento), realizada (mês e total), recorrente (manutenções ativas), meta do mês, gráficos e prioridades de hoje.
- **Pipeline**: Kanban com arrastar e soltar. Mover para *Fechado* abre a conversão em cliente; para *Perdido*, pede o motivo.
- **Leads**: cadastro completo, histórico de interações, filtros por status/serviço/origem/prioridade, importação CSV (colunas reconhecidas automaticamente) e exportação CSV.
- **Follow-up**: atrasados, hoje e próximos; sugestões de mensagem por etapa, editáveis. **Nada é enviado automaticamente**: o botão abre o WhatsApp com o texto aprovado e, depois, você confirma para registrar no histórico e reagendar. Avisos nativos do navegador (opcional) e contador no menu.
- **Propostas**: tabela de preços Anchor, extras, item personalizado, entrega expressa (+30%), desconto (R$ ou %), plano de manutenção, validade; PDF com a identidade Anchor gerado no navegador.
- **Clientes e projetos**: ao fechar, vira cliente e nascem dois pagamentos (50% na contratação, 50% antes da publicação). Pagar a entrada avança para *Briefing*. Etapas, prazo, link do projeto, manutenção mensal e pagamentos.
- **Financeiro**: recebido, pendente, recorrente, previsão dos próximos 3 meses, meta mensal e histórico.
- **Busca global**: `⌘K` / `Ctrl+K` em leads, clientes e propostas.

## Estrutura

```
supabase/schema.sql        tabelas + RLS (instalação nova)
supabase/update-2026-12.sql atualização para bancos já criados
src/middleware.ts          protege todas as rotas (exceto /login, /api/intake, /p/<token> e PWA)
src/store/CRMProvider.tsx  dados e regras de negócio (otimista, com reversão em erro)
src/app/(app)/*            telas privadas
src/app/api/intake         recebimento de leads do site
src/app/api/{maps,cnpj,site-check}  importação por link, CNPJ e análise de site (exigem login)
src/app/p/[token]          página pública da proposta
```
