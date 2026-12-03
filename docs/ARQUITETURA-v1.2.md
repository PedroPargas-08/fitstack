# Ecossistema pessoal — análise e plano da versão 1.2

Data: 03/12/2026. Documento de decisão para as atualizações de NutriStock, CalisTrack e LinguaTrack.
Cotas foram consultadas na web nesta data. Nada abaixo foi testado com contas reais ainda.

---

## 1. Arquitetura existente

| Item | Situação atual (v1.1 publicada) |
|---|---|
| Monorepo | `apps/calistrack`, `apps/nutristock`, `apps/linguatrack` (UI em construção), `packages/ui`, `packages/design-tokens`, `scripts/` |
| Front-end | React 19 + TypeScript + Vite, PWA (manifest + service worker próprio), rotas por hash |
| Dados | Somente no celular (`localStorage`), backup/restauração em JSON. Sem conta, sem servidor |
| Hospedagem | GitHub Pages (`pedropargas-08.github.io/fitstack`) |
| Design System | Tokens já com as cores exigidas (#101815, #1C2722, #B9F56A, #F4F7F5, #9CAFA4, #EF6464). Fonte Inter **declarada, mas não carregada** (cai na fonte do sistema). Ícones próprios em SVG, não Lucide |
| Testes | Vitest, 63 testes de domínio passando |

O que já está pronto e será preservado: plano de adaptação e Full Body A/B/C, sessão com séries/RIR/descanso, versionamento de plano, progressão sugerida, relatórios Markdown/JSON (CalisTrack); estoque FEFO, receitas com ranking, diário, lista de compras, baixa de estoque com confirmação, exportação (NutriStock); domínio do LinguaTrack (conteúdo EN/RU, revisão, missão, vídeo do dia, jogos, exportação).

## 2. Compatibilidade dos requisitos

| Requisito v1.2 | Compatível? | Observação |
|---|---|---|
| React + TS, PWA, monorepo | Sim | Já é assim. Faltam `packages/shared-utils`, `backend/`, `database/migrations/` |
| Cloudflare Pages | Sim | Troca do GitHub Pages; usa o subdomínio gratuito `*.pages.dev` |
| FastAPI no Render | Sim, com ressalva | O serviço dorme após 15 min sem uso e leva até ~1 min para acordar. A interface precisa mostrar "servidor iniciando" e funcionar offline |
| Supabase Postgres + Auth + Storage | Sim | Um projeto para os três apps, RLS por usuário |
| Dados locais → nuvem | Exige refatoração | Hoje tudo é `localStorage`. Passa a ser IndexedDB local + fila de sincronização com chave de idempotência |
| Inter + Lucide | Sim | `@fontsource/inter` (licença OFL, inclui cirílico, servida pelo próprio app) e `lucide-react` (ISC) |
| Gemini multimodal grátis | Sim, com limites baixos | Ver seção 3. Modelo 2.5 Flash-Lite fechado para projetos novos |
| ZXing + Open Food Facts | Sim | Bibliotecas abertas; OFF é gratuito |
| TBCA | **Não, por licença** | Consulta pelo site é livre, mas usar a base dentro de outro software exige licença paga. Não há API oficial. Substituída por TACO (UNICAMP, uso livre) + Open Food Facts |
| Azure Speech / Pronunciation Assessment | **Conflita com custo zero** | Exige cartão de crédito; ver seção 4 |
| YouTube Data API | Sim | Cota diária gratuita; sem conta de faturamento |
| FSRS + IndexedDB | Sim | `ts-fsrs` (MIT) no celular para revisar offline; `py-fsrs` (MIT) no servidor para validar/recalcular na sincronização. Mesma versão do algoritmo (FSRS-6), retenção 0,90 |
| Fotos corporais privadas | Sim | Bucket privado no Supabase Storage, URLs assinadas de curta duração, nunca enviadas a IA |
| Exportação PDF | Sim | Gerada no próprio celular (`jsPDF`, MIT), sem servidor |

## 3. Cotas gratuitas consultadas (03/12/2026)

| Serviço | Cota gratuita | Precisa de cartão? | Como garantir R$ 0 |
|---|---|---|---|
| Cloudflare Pages | 500 builds/mês, banda ilimitada | Não | Plano Free não tem cobrança |
| Render Free | 750 h/mês de instância; dorme após 15 min; disco efêmero | Não para o plano Free | Um único serviço web Free. Nada persistente no disco |
| Supabase Free | 500 MB de banco, 1 GB de arquivos (máx. 50 MB por arquivo), 5 GB de tráfego, 50 mil usuários/mês, 2 projetos. **Pausa após 1 semana sem atividade** | Não | Organização no plano Free (sem cobrança). Pausa: reativar pelo painel; o uso semanal normal evita |
| Gemini API (AI Studio) | Google não publica mais a tabela; medições recentes: ~20 req/dia em alguns modelos, ~500 req/dia nos Flash-Lite 3.x. 2.5 Flash-Lite fechado a projetos novos desde 18/09/2026 | Não | **Não vincular conta de faturamento** ao projeto Google. Sem faturamento, o Google responde 429 em vez de cobrar |
| YouTube Data API v3 | 10.000 unidades/dia; uma busca custa 100 (≈ 100 buscas/dia) | Não | Mesmo projeto Google, sem faturamento |
| Open Food Facts | Leitura de produto: 15 req/min por IP; exige User-Agent identificado | Não | Gratuito; cache local de produtos já consultados |
| Azure AI Speech F0 | 5 h/mês de transcrição, 500 mil caracteres de voz neural. Pronunciation Assessment aparece na tabela como recurso adicional cobrado por hora; gratuidade no F0 **não confirmada** | **Sim** (crédito, não pré-pago; no Brasil só crédito) | Conta gratuita expira em 30 dias e precisa virar pagamento por uso para continuar. Ver seção 4 |

Privacidade do Gemini gratuito: o Google pode usar o conteúdo enviado no plano gratuito para melhorar seus produtos, inclusive com revisão humana. Por isso: nunca enviar nome, e-mail, peso, medidas, fotos corporais ou dados de saúde; fotos de alimentos vão comprimidas e sem metadados (EXIF/GPS) e são descartadas após a análise.

Fontes: [Gemini — mudanças](https://ai.google.dev/gemini-api/docs/changelog), [medição de cota Gemini](https://aiplug.work/en/blog/gemini-free-tier-limits), [Azure Speech — preços](https://azure.microsoft.com/en-us/pricing/details/speech/), [Azure — termos da conta gratuita](https://azure.microsoft.com/offers/ms-azr-0044p/), [Supabase — preços](https://supabase.com/pricing), [Supabase — pausa](https://supabase.com/docs/guides/platform/free-project-pausing.md), [Render Free](https://render.com/docs/free), [YouTube — custo de cota](https://developers.google.com/youtube/v3/determine_quota_cost), [Open Food Facts API](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/), [TBCA — licença (Jornal da USP)](https://jornal.usp.br/?p=268561).

## 4. Riscos de custo e dependências pagas

1. **Azure Speech** — único serviço que exige cartão. A conta gratuita dura 30 dias; depois é preciso converter para pagamento por uso (cartão cadastrado, sem limite de gastos), mesmo que o recurso F0 em si recuse uso acima da cota. Pela regra "se não houver garantia de bloqueio de cobrança, desativar o serviço", **a recomendação é deixar o Azure desligado** e usar a voz e o reconhecimento do próprio Chrome (gratuitos), com o aviso de que não é avaliação fonética. O adaptador do Azure fica pronto no código, desligado por variável de ambiente, para ativar só se você decidir.
2. **Gemini** — cotas baixas e sem número oficial. Mitigação: reserva atômica de cota no banco antes de cada chamada, limite interno abaixo do observado, cache de respostas, e todo fluxo com alternativa manual.
3. **Render dormindo** — não gera custo, mas gera espera. Mitigação: cadastro, treinos, estoque e revisões gravam no celular e sincronizam depois; só IA e busca de vídeos dependem do servidor acordado.
4. **Supabase pausado** — sem custo; o app continua funcionando offline e avisa que a sincronização está parada.
5. **Domínio** — usar `*.pages.dev` e `*.onrender.com`, sem domínio pago.
6. **Dependências npm/pip** — todas de código aberto (MIT, ISC, Apache-2.0, OFL).

## 5. Arquitetura proposta

```
celular (PWA) ── IndexedDB (cópia local + fila de sincronização)
   │
   ├── Supabase (Auth, Postgres com RLS, Storage privado) ← leitura/escrita dos próprios dados
   │
   └── FastAPI no Render ← só o que precisa de segredo ou de cota:
         Gemini (foto, rótulo, receitas, tutor), YouTube, Open Food Facts (proxy + cache),
         reserva de cota, exclusão de conta, validação FSRS na sincronização
```

Decisão: CRUD direto no Supabase com RLS (funciona com o Render dormindo) e FastAPI apenas para integrações. O FastAPI valida o JWT do Supabase em todo endpoint e consulta o banco com o token do próprio usuário, então o RLS vale também ali. A chave `service_role` só é usada na exclusão de conta, dentro do servidor.

Novas pastas: `packages/shared-utils` (auth, sync, IndexedDB, cliente da API), `backend/` (FastAPI, adaptadores, testes pytest), `database/migrations/` (SQL com RLS).

Controle de cota: tabela `usage_counters(provider, user_id, dia, usado, limite)` e função SQL `reserve_quota(provider, unidades)` que incrementa só se `usado + unidades <= limite` (uma única instrução `UPDATE ... RETURNING`). Sem reserva, sem chamada. Erro 429 do fornecedor bloqueia o fornecedor até a virada do dia. A tela de Perfil mostra consumo do dia por serviço. Limites iniciais (ajustáveis): Gemini 15/dia somando os apps (NutriStock 7, LinguaTrack 8), YouTube 20 buscas/dia, Open Food Facts 10/min.

Cache: `ai_cache(hash da entrada, resposta, validade)` para receitas e correções; buscas do YouTube por 7 dias; produtos do Open Food Facts por 30 dias.

## 6. Mudanças por aplicativo

**Comum:** Inter local com cirílico; ícones Lucide no lugar dos próprios; logotipos com a mesma geometria (já são); login por e-mail (Supabase Auth); sincronização; exportar e excluir todos os dados pessoais.

**NutriStock:** câmera com consentimento → Gemini devolve candidatos em JSON validado, quantidade sempre "desconhecida" → você confirma, corrige ou exclui cada item. Leitura de rótulo pelo Gemini. Código de barras com ZXing (e `BarcodeDetector` do Chrome quando existir) → Open Food Facts → se não achar, cadastro manual. Receitas para ganho de massa sugeridas pelo Gemini, com nutrientes calculados pelo app (TACO/Open Food Facts), nunca pela IA. A IA não define peso, validade nem segurança. Exportação em PDF somada às atuais.

**CalisTrack:** nova aba Evolução (menu: Início | Treinos | Histórico | Evolução | Perfil; Exercícios passa para dentro de Treinos). Perfil inicial 175 cm, 56 kg, 3 treinos/semana, ganho muscular. Ficha semanal: pesagens e média só com dados existentes, sono (horas e qualidade), energia e recuperação 1–5, dor (intensidade, local, observação), notas; medidas opcionais (peitoral, cintura, braços, coxas); fotos opcionais (frente, costas, perfil) em bucket privado. Relatório semanal com comparação entre semanas, gráficos, dados faltantes marcados, exportação PDF/JSON/CSV/Markdown sem fotos. Sem IA.

**LinguaTrack:** terminar as telas; FSRS (`ts-fsrs`) com notas Again/Hard/Good/Easy no lugar dos intervalos fixos, guardando histórico; IndexedDB para revisar offline; tutor e conversação pelo Gemini (com os diálogos de roteiro fixo como alternativa quando a cota acabar); recomendação de vídeos pela YouTube Data API com player oficial (catálogo manual como alternativa); voz pelo navegador (Azure só se você optar).

## 7. Plano por etapas

| Etapa | Entrega | Precisa de conta? |
|---|---|---|
| 0 | Design System (Inter, Lucide), LinguaTrack completo com FSRS e IndexedDB, Evolução do CalisTrack (fotos ainda só no celular), código de barras + Open Food Facts, PDF. Publicado no link atual | Não |
| 1 | Supabase: migrações, RLS, login, sincronização idempotente, fotos no Storage privado. Testes de isolamento com dois usuários. Migração para Cloudflare Pages | Supabase, Cloudflare |
| 2 | Backend FastAPI no Render: reserva de cota, cache, adaptadores Gemini (foto, rótulo, receitas, tutor) e YouTube, proxy do Open Food Facts | Render, Google AI Studio |
| 3 | (Opcional) Adaptador Azure Speech, só se você aceitar o cartão | Azure |
| 4 | Testes funcionais e de segurança (JWT, RLS, CORS, cota esgotada, API fora do ar, rede caindo), documentação de resultados reais | — |

Cada etapa termina com testes, build e verificação no navegador em tamanho de celular antes da próxima.

## 8. O que só você pode fazer

Criar as contas (Supabase, Cloudflare, Render, Google AI Studio e um projeto Google Cloud para a chave do YouTube) e colar as chaves secretas direto no painel do Render — não no chat nem no Git. A chave pública do Supabase (`anon`) e a URL do projeto podem ser compartilhadas comigo. Eu escrevo o passo a passo de cada cadastro quando chegarmos à etapa.
