# CalisTrack + NutriStock

Dois PWAs mobile-first (React + TypeScript) com design system compartilhado.

```
packages/design-tokens/  tokens.css (cores, tipografia, espaçamento) — fonte única
packages/ui/             AppShell, Header, BottomNav, Button, Card, MetricCard, ProgressBar,
                         Input, NumberInput, Select, Modal, Toast, Alert, EmptyState, Skeleton,
                         Chart, ícones SVG, logotipos, store local-first
apps/calistrack/         treinos: domain/ (regras + testes) e screens/
apps/nutristock/         estoque/receitas/diário: domain/ (regras + testes) e screens/
scripts/                 geração de ícones PWA e página inicial
```

## Comandos

```
npm install
npm run dev:calis      # desenvolvimento CalisTrack
npm run dev:nutri      # desenvolvimento NutriStock
npm test               # 42 testes de regras de negócio
npm run build          # gera dist/ (index + calistrack/ + nutristock/)
```

## Decisões (diferenças em relação à especificação)

- **Local-first, sem servidor (por enquanto).** Uso individual num celular: dados ficam no
  `localStorage` do aparelho, gravados a cada toque (sobrevivem a fechar o app). Backup/restauração
  em JSON no Perfil. A API FastAPI/PostgreSQL e autenticação da especificação ficam para quando
  houver sincronização entre aparelhos — o modelo de dados já usa IDs únicos e chaves de idempotência.
- **NutriStock v2** (foto com IA, código de barras) não implementado: botão aparece desativado.
- **Valores nutricionais** iniciais são aproximações da TACO, marcados como tal e editáveis.
