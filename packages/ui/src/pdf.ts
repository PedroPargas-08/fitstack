/**
 * Gera PDF a partir do relatório Markdown, no próprio celular (jsPDF, MIT), sem servidor.
 * Fonte padrão do PDF cobre português; caracteres fora dela são trocados por equivalentes.
 */
const map: Record<string, string> = { '≥': '>=', '≤': '<=', '→': '->', '✓': 'ok', '…': '...', '\u0301': '' };
const clean = (s: string) => s.replace(/[≥≤→✓…\u0301]/g, (c) => map[c] ?? '').replace(/[^\u0000-\u00ff—–·•’“”‘]/g, '?');

export async function downloadPdf(fileName: string, markdown: string) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210;
  const M = 16;
  let y = M;
  const line = (text: string, size: number, bold = false, indent = 0) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    const rows = doc.splitTextToSize(clean(text), W - 2 * M - indent) as string[];
    for (const r of rows) {
      if (y > 297 - M) {
        doc.addPage();
        y = M;
      }
      doc.text(r, M + indent, y);
      y += size * 0.45;
    }
  };
  for (const raw of markdown.split('\n')) {
    const t = raw.trimEnd();
    if (!t) {
      y += 2;
      continue;
    }
    if (t.startsWith('# ')) line(t.slice(2), 16, true);
    else if (t.startsWith('## ')) {
      y += 2;
      line(t.slice(3), 13, true);
    } else if (t.startsWith('### ')) line(t.slice(4), 11, true);
    else if (/^\s*[-*] /.test(t)) line(`• ${t.replace(/^\s*[-*] /, '').replace(/\*\*/g, '')}`, 10, false, t.startsWith('  ') ? 8 : 3);
    else line(t.replace(/\*\*/g, ''), 10);
  }
  doc.save(fileName);
}
