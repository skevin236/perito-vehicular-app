import { getItemsForVehicle } from '../data/inspectionGuide';
import { InspectionRecord } from '../types/inspection';

export interface InspectionSummaryStats {
  total: number;
  completed: number;
  okCount: number;
  warningCount: number;
  criticalCount: number;
  pendingCount: number;
  photoCount: number;
  score: number;
  verdict: 'RECOMENDADO' | 'CON OBSERVACIONES' | 'NO RECOMENDADO' | 'INCOMPLETO';
  verdictReason: string;
}

export function computeInspectionStats(record: InspectionRecord): InspectionSummaryStats {
  const items = getItemsForVehicle(record.vehicle.type);
  const total = items.length;
  let okCount = 0;
  let warningCount = 0;
  let criticalCount = 0;
  let pendingCount = 0;
  let photoCount = 0;

  for (const item of items) {
    const res = record.results[item.id];
    const status = res?.status ?? 'pending';
    if (status === 'ok') okCount++;
    else if (status === 'warning') warningCount++;
    else if (status === 'critical') criticalCount++;
    else pendingCount++;

    if (res?.photos?.length) {
      photoCount += res.photos.length;
    }
  }

  const completed = total - pendingCount;
  const evaluated = okCount + warningCount + criticalCount;
  let score = 100;
  if (evaluated > 0) {
    const raw = (okCount * 100 + warningCount * 55 + criticalCount * 0) / evaluated;
    score = Math.round(raw);
  }

  let verdict: InspectionSummaryStats['verdict'] = 'INCOMPLETO';
  let verdictReason = `Faltan ${pendingCount} puntos por revisar para emitir un concepto definitivo.`;

  if (criticalCount > 0) {
    verdict = 'NO RECOMENDADO';
    verdictReason = `Se detectaron ${criticalCount} hallazgo(s) crítico(s) que comprometen la seguridad, legalidad o estructura.`;
  } else if (pendingCount === 0 && warningCount === 0) {
    verdict = 'RECOMENDADO';
    verdictReason = 'Todos los puntos evaluados cumplen satisfactoriamente sin alertas registradas.';
  } else if (completed >= Math.ceil(total * 0.6)) {
    if (warningCount > 0) {
      verdict = 'CON OBSERVACIONES';
      verdictReason = `Hay ${warningCount} alerta(s) menor(es) a negociar o corregir antes de cerrar el negocio.`;
    } else if (pendingCount === 0) {
      verdict = 'RECOMENDADO';
      verdictReason = 'Inspección completa sin novedades.';
    }
  }

  return {
    total,
    completed,
    okCount,
    warningCount,
    criticalCount,
    pendingCount,
    photoCount,
    score,
    verdict,
    verdictReason,
  };
}
