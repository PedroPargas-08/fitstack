import { fmtDate, isoDate } from '@ui';
import { activePlan, elapsedMs, ladoLabel, metaLabel, plannedSessionsBetween, setValue } from './logic';
import type { AppData, SessionExercise } from './types';

export interface Report {
  markdown: string;
  json: object;
}

const faseLabel = { adaptacao: 'Adaptação', fullbody: 'Full Body A/B/C' } as const;

/** Relatório fiel às séries realizadas (para colar no ChatGPT ou outro assistente). */
export function buildReport(data: AppData, from: string, to: string): Report {
  const sessions = data.sessions
    .filter((s) => s.status !== 'em_andamento')
    .filter((s) => {
      const d = isoDate(new Date(s.inicio));
      return d >= from && d <= to;
    })
    .sort((a, b) => (a.inicio < b.inicio ? -1 : 1));
  const pesos = data.measurements.filter((m) => m.data >= from && m.data <= to && m.pesoKg !== null).map((m) => m.pesoKg!);
  const pesoMedio = pesos.length ? Math.round((pesos.reduce((a, b) => a + b, 0) / pesos.length) * 10) / 10 : null;
  const previstas = plannedSessionsBetween(data, from, to);
  const concluidas = sessions.filter((s) => s.status === 'concluida').length;
  const incompletas = sessions.filter((s) => s.status === 'incompleta').length;
  const plan = activePlan(data);
  const ausentes: string[] = [];
  if (pesoMedio === null) ausentes.push('Peso corporal não registrado no período.');

  const md: string[] = [];
  md.push(`# Relatório CalisTrack — ${fmtDate(from)} a ${fmtDate(to)}`);
  md.push('');
  md.push(`- Fase atual: ${plan ? faseLabel[plan.fase] : '—'}${plan ? ` (plano v${plan.versao})` : ''}`);
  md.push(`- Sessões previstas (dias configurados): ${previstas}`);
  md.push(`- Sessões realizadas: ${concluidas} concluídas, ${incompletas} incompletas`);
  md.push(`- Peso médio: ${pesoMedio !== null ? `${pesoMedio} kg` : 'não registrado'}`);
  if (data.settings.alturaCm) md.push(`- Altura: ${data.settings.alturaCm} cm`);
  md.push('');

  const jsonSessions = sessions.map((s) => {
    const dur = Math.round(elapsedMs(s) / 60000);
    md.push(`## ${fmtDate(s.inicio)} — ${s.dayNome} (${s.status === 'concluida' ? 'concluída' : 'incompleta'}${s.interrompida ? ', interrompida' : ''})`);
    md.push(`Plano: ${s.planNome} v${s.planVersao} · Duração: ${dur} min · Recuperação: ${s.recuperacao ?? 'não informada'}`);
    if (!s.recuperacao) ausentes.push(`${fmtDate(s.inicio)} ${s.dayNome}: recuperação não informada.`);
    for (const ex of s.exercises) {
      md.push(`- ${exerciseLine(ex)}`);
      const missing = ex.sets.filter((x) => x.status === 'feita' && x.rir === null).length;
      if (missing) ausentes.push(`${fmtDate(s.inicio)} ${ex.nome} (${ex.variante}): RIR ausente em ${missing} série(s).`);
      if (ex.observacoes) md.push(`  - Obs.: ${ex.observacoes}`);
    }
    if (s.notas) md.push(`Notas: ${s.notas}`);
    md.push('');
    return {
      data: s.inicio,
      treino: s.dayNome,
      plano: { nome: s.planNome, versao: s.planVersao, fase: s.fase },
      status: s.status,
      interrompida: s.interrompida,
      duracaoMin: dur,
      recuperacao: s.recuperacao,
      notas: s.notas || null,
      exercicios: s.exercises.map((ex) => ({
        nome: ex.nome,
        variante: ex.variante,
        unidade: ex.unidade,
        meta: ex.meta,
        observacoes: ex.observacoes || null,
        series: ex.sets.map((x) => ({
          ordem: x.ordem,
          lado: x.lado,
          status: x.status,
          reps: x.reps,
          segundos: x.segundos,
          cargaKg: x.cargaKg,
          rir: x.rir,
          tecnica: x.tecnica,
          dor: x.dor,
        })),
      })),
    };
  });
  if (sessions.length === 0) md.push('_Nenhuma sessão registrada no período._', '');
  md.push('## Dados ausentes');
  md.push(...(ausentes.length ? ausentes.map((a) => `- ${a}`) : ['- Nenhum.']));
  md.push('');
  md.push('_Séries puladas não contam como realizadas. Sugestões de ajuste devem ser revisadas manualmente._');

  return {
    markdown: md.join('\n'),
    json: {
      app: 'CalisTrack',
      periodo: { de: from, ate: to },
      faseAtual: plan?.fase ?? null,
      planoVersao: plan?.versao ?? null,
      sessoesPrevistas: previstas,
      sessoesConcluidas: concluidas,
      sessoesIncompletas: incompletas,
      pesoMedioKg: pesoMedio,
      alturaCm: data.settings.alturaCm,
      sessoes: jsonSessions,
      dadosAusentes: ausentes,
    },
  };
}

/** Ex.: "Flexão (inclinada) | 2 séries | 10, 9 reps | RIR 3, 2 | sem dor" */
export function exerciseLine(ex: SessionExercise): string {
  const done = ex.sets.filter((x) => x.status === 'feita');
  const skipped = ex.sets.filter((x) => x.status === 'pulada').length;
  const unit = ex.unidade === 'reps' ? 'reps' : 's';
  const vals = done.map((x) => `${setValue(x, ex.unidade)}${x.lado ? ` ${ladoLabel(x.lado)}` : ''}`).join(', ');
  const parts = [`${ex.nome} — ${ex.variante}`, `meta ${metaLabel(ex.meta, ex.unidade, ex.unilateral)}`, `${done.length} série${done.length === 1 ? '' : 's'}`];
  if (done.length) parts.push(`${vals} ${unit}`);
  const cargas = done.map((x) => x.cargaKg);
  if (cargas.some((c) => c !== null && c > 0)) parts.push(`carga ${cargas.map((c) => (c === null ? '—' : `${String(c).replace('.', ',')} kg`)).join(', ')}`);
  if (done.length) parts.push(`RIR ${done.map((x) => (x.rir === null ? '?' : x.rir)).join(', ')}`);
  if (done.some((x) => x.tecnica === 'ajustar')) parts.push('técnica a ajustar');
  parts.push(done.some((x) => x.dor) ? 'COM DOR' : 'sem dor');
  if (skipped) parts.push(`${skipped} pulada${skipped === 1 ? '' : 's'}`);
  return parts.join(' | ');
}
