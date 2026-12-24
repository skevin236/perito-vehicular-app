import React from 'react';
import {
  Image,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { INSPECTION_CATEGORIES, getItemsForVehicle } from '../data/inspectionGuide';
import { COLORS } from '../theme/colors';
import { InspectionRecord } from '../types/inspection';
import { computeInspectionStats } from '../utils/scoring';

interface SummaryScreenProps {
  record: InspectionRecord | null;
  onGoHome: () => void;
}

export function SummaryScreen({ record, onGoHome }: SummaryScreenProps) {
  if (!record) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="document-text-outline" size={40} color={COLORS.textMuted} />
        <Text style={styles.emptyTitle}>Sin informe disponible</Text>
        <Text style={styles.emptySub}>
          Selecciona o inicia un peritaje en Inicio para ver el concepto técnico y compartirlo.
        </Text>
        <TouchableOpacity style={styles.goHomeBtn} onPress={onGoHome}>
          <Text style={styles.goHomeBtnText}>Ir a Inicio</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const stats = computeInspectionStats(record);
  const items = getItemsForVehicle(record.vehicle.type);

  const findings = items.filter((item) => {
    const st = record.results[item.id]?.status;
    return st === 'critical' || st === 'warning' || (record.results[item.id]?.notes ?? '').trim().length > 0;
  });

  const handleShare = async () => {
    const v = record.vehicle;
    const lines = [
      `INFORME DE PERITAJE VEHICULAR - PERITOPRO`,
      `Vehículo: ${v.type === 'car' ? 'Automóvil' : 'Motocicleta'} ${v.brand} ${v.model} ${v.year}`.trim(),
      `Placa: ${v.plate || 'N/A'} | Kilometraje: ${v.mileage || 'N/A'}`,
      `Perito: ${v.inspectorName}`,
      `----------------------------------------`,
      `PUNTAJE: ${stats.score}/100`,
      `CONCEPTO: ${stats.verdict}`,
      `${stats.verdictReason}`,
      `Puntos revisados: ${stats.completed}/${stats.total} (OK: ${stats.okCount}, Alertas: ${stats.warningCount}, Críticos: ${stats.criticalCount})`,
    ];

    if (findings.length > 0) {
      lines.push(`\nHALLAZGOS Y OBSERVACIONES:`);
      findings.forEach((f) => {
        const res = record.results[f.id];
        const tag =
          res.status === 'critical' ? '[CRÍTICO]' : res.status === 'warning' ? '[ALERTA]' : '[NOTA]';
        lines.push(`${tag} ${f.title}${res.notes ? `: ${res.notes}` : ''}`);
      });
    }

    await Share.share({
      message: lines.join('\n'),
      title: `Peritaje ${v.plate || 'Vehículo'}`,
    });
  };

  const verdictStyle =
    stats.verdict === 'NO RECOMENDADO'
      ? { bg: COLORS.critBg, border: COLORS.critBorder, text: COLORS.critText }
      : stats.verdict === 'CON OBSERVACIONES'
      ? { bg: COLORS.warnBg, border: COLORS.warnBorder, text: COLORS.warnText }
      : stats.verdict === 'RECOMENDADO'
      ? { bg: COLORS.okBg, border: COLORS.okBorder, text: COLORS.okText }
      : { bg: COLORS.surface, border: COLORS.border, text: COLORS.text };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Tarjeta de Veredicto */}
      <View
        style={[
          styles.verdictCard,
          { backgroundColor: verdictStyle.bg, borderColor: verdictStyle.border },
        ]}
      >
        <View style={styles.verdictTop}>
          <Text style={[styles.verdictBadge, { color: verdictStyle.text }]}>{stats.verdict}</Text>
          <Text style={[styles.scoreBig, { color: verdictStyle.text }]}>{stats.score}/100</Text>
        </View>
        <Text style={[styles.verdictReason, { color: verdictStyle.text }]}>
          {stats.verdictReason}
        </Text>
      </View>

      {/* Datos del vehículo */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Resumen del Vehículo</Text>
        <Text style={styles.metaLine}>
          Placa: <Text style={styles.bold}>{record.vehicle.plate || 'Sin placa'}</Text> • Tipo:{' '}
          <Text style={styles.bold}>
            {record.vehicle.type === 'car' ? 'Automóvil' : 'Motocicleta'}
          </Text>
        </Text>
        <Text style={styles.metaLine}>
          Vehículo:{' '}
          <Text style={styles.bold}>
            {[record.vehicle.brand, record.vehicle.model, record.vehicle.year]
              .filter(Boolean)
              .join(' ') || 'No especificado'}
          </Text>
        </Text>
        <Text style={styles.metaLine}>
          Kilometraje: <Text style={styles.bold}>{record.vehicle.mileage || 'N/A'}</Text> • Perito:{' '}
          <Text style={styles.bold}>{record.vehicle.inspectorName}</Text>
        </Text>
      </View>

      {/* Desglose numérico */}
      <View style={styles.statsGrid}>
        <View style={[styles.statBox, { backgroundColor: COLORS.okBg }]}>
          <Text style={[styles.statNum, { color: COLORS.okText }]}>{stats.okCount}</Text>
          <Text style={[styles.statLabel, { color: COLORS.okText }]}>Cumplen</Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: COLORS.warnBg }]}>
          <Text style={[styles.statNum, { color: COLORS.warnText }]}>{stats.warningCount}</Text>
          <Text style={[styles.statLabel, { color: COLORS.warnText }]}>Alertas</Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: COLORS.critBg }]}>
          <Text style={[styles.statNum, { color: COLORS.critText }]}>{stats.criticalCount}</Text>
          <Text style={[styles.statLabel, { color: COLORS.critText }]}>Críticos</Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: COLORS.surface }]}>
          <Text style={[styles.statNum, { color: COLORS.text }]}>{stats.photoCount}</Text>
          <Text style={[styles.statLabel, { color: COLORS.textMuted }]}>Fotos</Text>
        </View>
      </View>

      {/* Avance por categoría */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Estado por Sistema</Text>
        {INSPECTION_CATEGORIES.map((cat) => {
          const catItems = items.filter((i) => i.categoryId === cat.id);
          const done = catItems.filter(
            (i) => record.results[i.id] && record.results[i.id].status !== 'pending'
          ).length;
          const crits = catItems.filter(
            (i) => record.results[i.id]?.status === 'critical'
          ).length;
          const warns = catItems.filter(
            (i) => record.results[i.id]?.status === 'warning'
          ).length;

          return (
            <View key={cat.id} style={styles.catRow}>
              <Text style={styles.catRowName}>{cat.name}</Text>
              <Text style={styles.catRowRight}>
                {done}/{catItems.length}
                {crits > 0 ? ` • ${crits} crít.` : ''}
                {warns > 0 ? ` • ${warns} al.` : ''}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Hallazgos */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Hallazgos y Evidencias ({findings.length})</Text>
        {findings.length === 0 ? (
          <Text style={styles.metaLine}>
            No hay alertas, hallazgos críticos ni notas registradas todavía.
          </Text>
        ) : (
          findings.map((f) => {
            const res = record.results[f.id];
            return (
              <View key={f.id} style={styles.findingBox}>
                <View style={styles.findingTop}>
                  <Text style={styles.findingTitle}>{f.title}</Text>
                  <Text
                    style={[
                      styles.findingTag,
                      res.status === 'critical' && { color: COLORS.critText },
                      res.status === 'warning' && { color: COLORS.warnText },
                    ]}
                  >
                    {res.status === 'critical'
                      ? 'CRÍTICO'
                      : res.status === 'warning'
                      ? 'ALERTA'
                      : 'NOTA'}
                  </Text>
                </View>
                {!!res.notes && <Text style={styles.findingNote}>{res.notes}</Text>}
                {res.photos.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.photoRow}>
                      {res.photos.map((uri, idx) => (
                        <Image key={idx} source={{ uri }} style={styles.photoThumb} />
                      ))}
                    </View>
                  </ScrollView>
                )}
              </View>
            );
          })
        )}
      </View>

      <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
        <Ionicons name="share-social-outline" size={18} color={COLORS.primaryText} />
        <Text style={styles.shareBtnText}>Compartir Informe con Cliente</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  emptyContainer: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  emptySub: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', lineHeight: 19 },
  goHomeBtn: {
    marginTop: 8,
    backgroundColor: COLORS.primaryAccent,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
  },
  goHomeBtnText: { color: COLORS.primaryText, fontWeight: '700', fontSize: 14 },

  verdictCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    gap: 6,
  },
  verdictTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  verdictBadge: { fontSize: 16, fontWeight: '800' },
  scoreBig: { fontSize: 22, fontWeight: '800' },
  verdictReason: { fontSize: 13, lineHeight: 18 },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  metaLine: { fontSize: 13, color: COLORS.textMuted, lineHeight: 18 },
  bold: { fontWeight: '700', color: COLORS.text },

  statsGrid: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  statNum: { fontSize: 18, fontWeight: '800' },
  statLabel: { fontSize: 11.5, fontWeight: '600' },

  catRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface,
  },
  catRowName: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  catRowRight: { fontSize: 12.5, color: COLORS.textMuted, fontWeight: '600' },

  findingBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  findingTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  findingTitle: { flex: 1, fontSize: 13, fontWeight: '700', color: COLORS.text },
  findingTag: { fontSize: 11.5, fontWeight: '800', color: COLORS.textMuted },
  findingNote: { fontSize: 12.5, color: COLORS.text, lineHeight: 17 },
  photoRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  photoThumb: { width: 64, height: 64, borderRadius: 8 },

  shareBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  shareBtnText: { color: COLORS.primaryText, fontSize: 14, fontWeight: '700' },
});
