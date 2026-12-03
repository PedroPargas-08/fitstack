# FitStack — CalisTrack, NutriStock e LinguaTrack (v1.2)

Três PWAs mobile-first (React + TypeScript) com design system compartilhado (Inter, ícones Lucide,
paleta #101815 / #1C2722 / #B9F56A). Publicados em https://pedropargas-08.github.io/fitstack/.

```
packages/design-tokens/  tokens.css (cores, tipografia, espaçamento) — fonte única
packages/ui/             AppShell, componentes, ícones (Lucide), logotipos, store local-first
                         (localStorage ou IndexedDB), exportação PDF (jsPDF)
apps/calistrack/         treinos + Evolução semanal (pesagens, ficha, medidas, fotos locais)
apps/nutristock/         estoque/receitas/diário + leitura de código de barras (Open Food Facts)
apps/linguatrack/        inglês e russo: FSRS, lições, fala, vídeo do dia, jogos
scripts/                 ícones PWA e página inicial
docs/ARQUITETURA-v1.2.md análise, cotas gratuitas, riscos e plano por etapas
```

## Comandos

```
npm install
npm run dev:calis | dev:nutri | dev:lingua
npm test               # 75 testes de regras de negócio
npm run build          # gera dist/ (index + 3 apps)
```

## Estado da v1.2 (Etapa 0 — sem contas, custo zero)

- **Local-first.** Dados ficam no aparelho (localStorage / IndexedDB), com backup, exportação e
  exclusão no Perfil de cada app. Nenhuma chave de API no cliente.
- **CalisTrack:** perfil 175 cm / 56 kg / 3×semana; Evolução com pesagens e média semanal, ficha
  (sono, energia, recuperação, dor, tontura), medidas, fotos só no celular (reencodadas, sem EXIF,
  fora de relatórios e backups), comparação de semanas e relatório PDF/MD/JSON/CSV.
- **NutriStock:** código de barras (ZXing, ou digitado) → Open Food Facts com cache de 30 dias e
  limite de 10 consultas/min; sempre confirmação manual com o rótulo. Diário exporta PDF/CSV/JSON.
- **LinguaTrack:** revisão FSRS (ts-fsrs) com 4 notas, fala pelo reconhecimento do navegador
  (com consentimento, sem gravar áudio), diálogos com roteiro fixo, vídeo do dia via catálogo.

## Próximas etapas (dependem de contas criadas pelo usuário)

1. Supabase (Auth + Postgres com RLS + Storage privado) e Cloudflare Pages.
2. FastAPI no Render com Gemini (rótulo por foto, tutor) e YouTube Data API — chaves só no backend.
3. Azure Speech (opcional; exige cartão, por isso desligado por padrão).

Detalhes, fontes das cotas e decisões (TACO no lugar da TBCA por licença) em `docs/ARQUITETURA-v1.2.md`.
