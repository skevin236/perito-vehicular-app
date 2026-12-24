import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { InspectionRecord, VehicleInfo, VehicleType } from '../types/inspection';
import { computeInspectionStats } from '../utils/scoring';

interface HomeScreenProps {
  savedInspections: InspectionRecord[];
  activeInspectionId: string | null;
  onStartNew: (vehicle: VehicleInfo) => void;
  onSelectInspection: (record: InspectionRecord) => void;
  onDeleteInspection: (id: string) => void;
}

export function HomeScreen({
  savedInspections,
  activeInspectionId,
  onStartNew,
  onSelectInspection,
  onDeleteInspection,
}: HomeScreenProps) {
  const [type, setType] = useState<VehicleType>('car');
  const [plate, setPlate] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [mileage, setMileage] = useState('');
  const [inspectorName, setInspectorName] = useState('');

  const handleCreate = () => {
    if (!plate.trim() && !brand.trim()) {
      Alert.alert(
        'Datos básicos',
        'Ingresa al menos la placa o la marca del vehículo para identificar el peritaje.'
      );
      return;
    }

    onStartNew({
      type,
      plate: plate.trim().toUpperCase(),
      brand: brand.trim(),
      model: model.trim(),
      year: year.trim(),
      mileage: mileage.trim(),
      inspectorName: inspectorName.trim() || 'Perito',
    });

    setPlate('');
    setBrand('');
    setModel('');
    setYear('');
    setMileage('');
  };

  const confirmDelete = (record: InspectionRecord) => {
    Alert.alert(
      'Eliminar peritaje',
      `¿Deseas eliminar el registro de ${record.vehicle.plate || record.vehicle.brand || 'este vehículo'}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => onDeleteInspection(record.id),
        },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Hero Banner */}
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <Ionicons name="shield-checkmark" size={24} color={COLORS.primaryText} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroTitle}>PeritoPro Vehicular</Text>
          <Text style={styles.heroSub}>
            Guía paso a paso para inspeccionar carros y motos con fotos, notas y asistente experto.
          </Text>
        </View>
      </View>

      {/* Formulario Nuevo Peritaje */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Nuevo Peritaje</Text>

        {/* Selector Carro / Moto */}
        <View style={styles.typeRow}>
          <TouchableOpacity
            style={[styles.typeBtn, type === 'car' && styles.typeBtnActive]}
            onPress={() => setType('car')}
          >
            <Ionicons
              name="car-outline"
              size={20}
              color={type === 'car' ? COLORS.primaryText : COLORS.text}
            />
            <Text style={[styles.typeText, type === 'car' && styles.typeTextActive]}>
              Automóvil / Camioneta
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.typeBtn, type === 'moto' && styles.typeBtnActive]}
            onPress={() => setType('moto')}
          >
            <Ionicons
              name="bicycle-outline"
              size={20}
              color={type === 'moto' ? COLORS.primaryText : COLORS.text}
            />
            <Text style={[styles.typeText, type === 'moto' && styles.typeTextActive]}>
              Motocicleta
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.row2}>
          <View style={styles.fieldHalf}>
            <Text style={styles.label}>Placa</Text>
            <TextInput
              style={styles.input}
              placeholder="ABC123"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
              value={plate}
              onChangeText={setPlate}
              maxLength={10}
            />
          </View>
          <View style={styles.fieldHalf}>
            <Text style={styles.label}>Año / Modelo</Text>
            <TextInput
              style={styles.input}
              placeholder="2021"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="numeric"
              value={year}
              onChangeText={setYear}
              maxLength={4}
            />
          </View>
        </View>

        <View style={styles.row2}>
          <View style={styles.fieldHalf}>
            <Text style={styles.label}>Marca</Text>
            <TextInput
              style={styles.input}
              placeholder="Mazda, Yamaha..."
              placeholderTextColor={COLORS.textMuted}
              value={brand}
              onChangeText={setBrand}
            />
          </View>
          <View style={styles.fieldHalf}>
            <Text style={styles.label}>Línea / Referencia</Text>
            <TextInput
              style={styles.input}
              placeholder="CX-5, MT-03..."
              placeholderTextColor={COLORS.textMuted}
              value={model}
              onChangeText={setModel}
            />
          </View>
        </View>

        <View style={styles.row2}>
          <View style={styles.fieldHalf}>
            <Text style={styles.label}>Kilometraje</Text>
            <TextInput
              style={styles.input}
              placeholder="48.500 km"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="numeric"
              value={mileage}
              onChangeText={setMileage}
            />
          </View>
          <View style={styles.fieldHalf}>
            <Text style={styles.label}>Perito / Inspector</Text>
            <TextInput
              style={styles.input}
              placeholder="Tu nombre"
              placeholderTextColor={COLORS.textMuted}
              value={inspectorName}
              onChangeText={setInspectorName}
            />
          </View>
        </View>

        <TouchableOpacity style={styles.primaryBtn} onPress={handleCreate}>
          <Ionicons name="clipboard-outline" size={18} color={COLORS.primaryText} />
          <Text style={styles.primaryBtnText}>Iniciar Inspección Guiada</Text>
        </TouchableOpacity>
      </View>

      {/* Historial de peritajes */}
      <View style={styles.historyHeader}>
        <Text style={styles.sectionTitle}>Peritajes Guardados ({savedInspections.length})</Text>
      </View>

      {savedInspections.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="folder-open-outline" size={28} color={COLORS.textMuted} />
          <Text style={styles.emptyText}>
            Aún no tienes inspecciones guardadas. Crea una arriba para comenzar.
          </Text>
        </View>
      ) : (
        savedInspections.map((item) => {
          const stats = computeInspectionStats(item);
          const isActive = item.id === activeInspectionId;
          return (
            <TouchableOpacity
              key={item.id}
              style={[styles.historyCard, isActive && styles.historyCardActive]}
              onPress={() => onSelectInspection(item)}
            >
              <View style={styles.historyTop}>
                <View style={styles.plateBadge}>
                  <Ionicons
                    name={item.vehicle.type === 'car' ? 'car-outline' : 'bicycle-outline'}
                    size={15}
                    color={COLORS.primary}
                  />
                  <Text style={styles.plateText}>
                    {item.vehicle.plate || 'SIN PLACA'}
                  </Text>
                </View>

                <View style={styles.historyActions}>
                  <View
                    style={[
                      styles.verdictPill,
                      stats.verdict === 'NO RECOMENDADO' && { backgroundColor: COLORS.critBg },
                      stats.verdict === 'CON OBSERVACIONES' && { backgroundColor: COLORS.warnBg },
                      stats.verdict === 'RECOMENDADO' && { backgroundColor: COLORS.okBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.verdictText,
                        stats.verdict === 'NO RECOMENDADO' && { color: COLORS.critText },
                        stats.verdict === 'CON OBSERVACIONES' && { color: COLORS.warnText },
                        stats.verdict === 'RECOMENDADO' && { color: COLORS.okText },
                      ]}
                    >
                      {stats.score}/100
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={() => confirmDelete(item)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="trash-outline" size={18} color={COLORS.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={styles.historyVehicle}>
                {[item.vehicle.brand, item.vehicle.model, item.vehicle.year]
                  .filter(Boolean)
                  .join(' ') || 'Vehículo sin descripción'}
              </Text>
              <Text style={styles.historyMeta}>
                {stats.completed}/{stats.total} puntos • {stats.photoCount} fotos •{' '}
                {stats.verdict}
              </Text>
            </TouchableOpacity>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  heroSub: { fontSize: 12.5, color: COLORS.textMuted, marginTop: 2, lineHeight: 17 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  typeBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  typeText: { fontSize: 12.5, fontWeight: '600', color: COLORS.text },
  typeTextActive: { color: COLORS.primaryText },
  row2: { flexDirection: 'row', gap: 10 },
  fieldHalf: { flex: 1, gap: 4 },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 14,
    color: COLORS.text,
  },
  primaryBtn: {
    marginTop: 4,
    backgroundColor: COLORS.primaryAccent,
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: COLORS.primaryText, fontSize: 14, fontWeight: '700' },
  historyHeader: { marginTop: 4 },
  emptyBox: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center' },
  historyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  historyCardActive: {
    borderColor: COLORS.primaryAccent,
    borderWidth: 1.5,
  },
  historyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  plateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  plateText: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  historyActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  verdictPill: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  verdictText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  historyVehicle: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  historyMeta: { fontSize: 12, color: COLORS.textMuted },
});
