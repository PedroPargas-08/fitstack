// Página inicial (dist/index.html) com links para instalar cada app.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
const css = readFileSync('packages/design-tokens/tokens.css', 'utf8');
copyFileSync('apps/calistrack/public/icon.svg', 'dist/calistrack.svg');
copyFileSync('apps/nutristock/public/icon.svg', 'dist/nutristock.svg');
copyFileSync('apps/linguatrack/public/icon.svg', 'dist/linguatrack.svg');
const card = (app, name, desc) => `
  <a class="app" href="./${app}/">
    <img src="./${app}.svg" width="56" height="56" alt="" />
    <span><strong>${name}</strong><small>${desc}</small></span>
  </a>`;
writeFileSync('dist/index.html', `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="#101815" />
<title>Seus apps</title>
<style>${css}
*{box-sizing:border-box}body{margin:0;background:var(--color-background);color:var(--color-text);font:var(--font-body);padding:var(--space-6) var(--margin-mobile)}
main{max-width:480px;margin:0 auto;display:flex;flex-direction:column;gap:var(--space-4)}
h1{font:var(--font-title);margin:0}p,small{color:var(--color-muted)}
.app{display:flex;gap:var(--space-4);align-items:center;padding:var(--space-4);background:var(--color-surface);border:1px solid var(--color-border);border-radius:var(--radius-card);color:inherit;text-decoration:none;min-height:88px}
.app strong{display:block;font:var(--font-subtitle)}.app:focus-visible{outline:2px solid var(--color-focus)}
ol{color:var(--color-muted);padding-left:20px;margin:0}li{margin-bottom:6px}
</style></head><body><main>
<h1>Seus apps</h1>
<p>Abra cada um e instale no celular.</p>
${card('calistrack', 'CalisTrack', 'Treinos de calistenia')}
${card('nutristock', 'NutriStock', 'Geladeira, receitas e diário')}
${card('linguatrack', 'LinguaTrack', 'Inglês e russo')}
<p><strong style="color:var(--color-text)">Como instalar no Android (Chrome):</strong></p>
<ol><li>Toque no app acima para abrir.</li><li>Toque em ⋮ (canto superior direito) → <strong>Instalar app</strong> (ou “Adicionar à tela inicial”).</li><li>Pronto: ícone na tela inicial, abre em tela cheia e funciona offline.</li></ol>
<p>Seus dados ficam salvos apenas no celular. Use “Exportar backup” no Perfil de cada app.</p>
</main></body></html>`);
console.log('dist/index.html ok');
