import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { INSPECTION_CATEGORIES, getItemsForVehicle } from '../data/inspectionGuide';
import { COLORS } from '../theme/colors';
import {
  CategoryId,
  GuideItemTemplate,
  InspectionRecord,
  InspectionStatus,
  ItemResult,
} from '../types/inspection';
import { computeInspectionStats } from '../utils/scoring';
import {
  analyzeVinCloud,
  extractVinFromPhotoCloud,
  VinAnalysisResult,
} from '../utils/vinValidator';

interface ChecklistScreenProps {
  record: InspectionRecord | null;
  onUpdateItem: (itemId: string, result: ItemResult) => void;
  onAskInspector: (topic: string) => void;
  onGoHome: () => void;
}

export function ChecklistScreen({
  record,
  onUpdateItem,
  onAskInspector,
  onGoHome,
}: ChecklistScreenProps) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('legal');
  const [expandedId, setExpandedId] = useState<string | null>('legal-vin');
  const [vinInput, setVinInput] = useState('');
  const [vinResult, setVinResult] = useState<VinAnalysisResult | null>(null);
  const [vinLoading, setVinLoading] = useState(false);
  const [vinNotice, setVinNotice] = useState<string | null>(null);
  const [lastVinPhotoB64, setLastVinPhotoB64] = useState<string | null>(null);

  const [soatState, setSoatState] = useState<'Vigente' | 'Vencido'>('Vigente');
  const [rtmState, setRtmState] = useState<'Vigente' | 'Vencida' | 'No aplica'>('Vigente');
  const [lienState, setLienState] = useState<'Sin prendas/embargos' | 'Con prenda o embargo'>('Sin prendas/embargos');
  const [finesState, setFinesState] = useState<'Sin multas' | 'Con multas SIMIT'>('Sin multas');

  const allItems = useMemo(
    () => (record ? getItemsForVehicle(record.vehicle.type) : []),
    [record]
  );

  const categoryItems = useMemo(
    () => allItems.filter((item) => item.categoryId === selectedCategory),
    [allItems, selectedCategory]
  );

  if (!record) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="car-outline" size={40} color={COLORS.textMuted} />
        <Text style={styles.emptyTitle}>No hay un peritaje activo</Text>
        <Text style={styles.emptySub}>
          Crea o selecciona un vehículo en Inicio para activar la guía de inspección paso a paso.
        </Text>
        <TouchableOpacity style={styles.goHomeBtn} onPress={onGoHome}>
          <Text style={styles.goHomeBtnText}>Ir a Inicio</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const stats = computeInspectionStats(record);
  const progressPct = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

  const getItemResult = (itemId: string): ItemResult =>
    record.results[itemId] ?? { status: 'pending', notes: '', photos: [] };

  const setStatus = (itemId: string, status: InspectionStatus) => {
    const current = getItemResult(itemId);
    onUpdateItem(itemId, {
      ...current,
      status,
      updatedAt: new Date().toISOString(),
    });
  };

  const setNotes = (itemId: string, notes: string) => {
    const current = getItemResult(itemId);
    onUpdateItem(itemId, {
      ...current,
      notes,
      updatedAt: new Date().toISOString(),
    });
  };

  const applyVinAnalysisToItem = (analysis: VinAnalysisResult) => {
    const current = getItemResult('legal-vin');
    const autoNote = `VIN: ${analysis.vin} | Resultado: ${analysis.verdict} (${analysis.manufacturer}, ${analysis.country}, Año ${analysis.modelYear})`;
    const nextNotes = current.notes.includes(`VIN: ${analysis.vin}`)
      ? current.notes
      : current.notes
      ? `${current.notes}\n${autoNote}`
      : autoNote;

    onUpdateItem('legal-vin', {
      ...current,
      status:
        analysis.verdict === 'FALSO'
          ? 'critical'
          : analysis.verdict === 'SOSPECHOSO'
          ? 'warning'
          : current.status === 'pending'
          ? 'ok'
          : current.status,
      notes: nextNotes,
      updatedAt: new Date().toISOString(),
    });
  };

  const scanVinPhoto = async (base64OrUri: string) => {
    setVinLoading(true);
    setVinNotice('Leyendo el VIN desde la foto...');
    const ocr = await extractVinFromPhotoCloud(base64OrUri);
    setVinLoading(false);

    if (ocr.detectedVin) {
      setVinInput(ocr.detectedVin);
      if (ocr.analysis) {
        setVinResult(ocr.analysis);
        setVinNotice(`VIN detectado en la foto: ${ocr.detectedVin}`);
        applyVinAnalysisToItem(ocr.analysis);
      } else {
        setVinResult(null);
        setVinNotice(
          `Se leyó parcialmente "${ocr.detectedVin}" (${ocr.detectedVin.length} caracteres). Complétalo a 17 caracteres y toca Analizar.`
        );
      }
    } else {
      setVinNotice(
        'No se pudo leer el VIN con claridad en la foto (reflejo o ángulo). Escríbelo arriba y toca Analizar.'
      );
    }
  };

  const addPhoto = async (itemId: string, source: 'camera' | 'library') => {
    try {
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        quality: 0.5,
        base64: Platform.OS === 'web' || itemId === 'legal-vin',
      };

      let res: ImagePicker.ImagePickerResult;
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Permiso requerido', 'Activa el permiso de cámara para tomar evidencias.');
          return;
        }
        res = await ImagePicker.launchCameraAsync(options);
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Permiso requerido', 'Activa el permiso de galería para adjuntar fotos.');
          return;
        }
        res = await ImagePicker.launchImageLibraryAsync(options);
      }

      if (!res.canceled && res.assets[0]?.uri) {
        const asset = res.assets[0];
        const persistedUri =
          Platform.OS === 'web' && asset.base64
            ? asset.base64.startsWith('data:image')
              ? asset.base64
              : `data:image/jpeg;base64,${asset.base64}`
            : asset.uri;

        const current = getItemResult(itemId);
        onUpdateItem(itemId, {
          ...current,
          photos: [...current.photos, persistedUri],
          updatedAt: new Date().toISOString(),
        });

        if (itemId === 'legal-vin') {
          const b64 = asset.base64 || (asset.uri.startsWith('data:image') ? asset.uri : null);
          if (b64) {
            setLastVinPhotoB64(b64);
            scanVinPhoto(b64);
          }
        }
      }
    } catch {
      Alert.alert('Error', 'No se pudo cargar la imagen en este dispositivo.');
    }
  };

  const handleApplyLegalSummary = () => {
    const current = getItemResult('legal-docs');
    const plateLabel = record.vehicle.plate ? `Placa ${record.vehicle.plate}` : 'Vehículo';
    const summaryNote = `Consulta RUNT/SIMIT (${plateLabel}): SOAT ${soatState} | RTM ${rtmState} | ${lienState} | ${finesState}.`;

    let nextStatus: InspectionStatus = 'ok';
    if (lienState === 'Con prenda o embargo' || soatState === 'Vencido' || rtmState === 'Vencida') {
      nextStatus = 'critical';
    } else if (finesState === 'Con multas SIMIT') {
      nextStatus = 'warning';
    }

    onUpdateItem('legal-docs', {
      ...current,
      status: nextStatus,
      notes: summaryNote,
      updatedAt: new Date().toISOString(),
    });
  };

  const removePhoto = (itemId: string, index: number) => {
    const current = getItemResult(itemId);
    onUpdateItem(itemId, {
      ...current,
      photos: current.photos.filter((_, i) => i !== index),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAnalyzeVin = async () => {
    const clean = vinInput.trim().toUpperCase().replace(/\s+/g, '');
    if (!clean) {
      setVinNotice(
        'Escribe o pega el VIN arriba, o sube una foto clara de la plaqueta para leerlo automáticamente.'
      );
      return;
    }
    setVinNotice(null);
    setVinLoading(true);
    const analysis = await analyzeVinCloud(clean);
    setVinResult(analysis);
    setVinLoading(false);
    applyVinAnalysisToItem(analysis);
  };

  const renderStatusPill = (status: InspectionStatus) => {
    if (status === 'ok') return { label: 'OK', bg: COLORS.okBg, color: COLORS.okText };
    if (status === 'warning') return { label: 'Alerta', bg: COLORS.warnBg, color: COLORS.warnText };
    if (status === 'critical') return { label: 'Crítico', bg: COLORS.critBg, color: COLORS.critText };
    return { label: 'Pendiente', bg: COLORS.surface, color: COLORS.textMuted };
  };

  const currentCatInfo = INSPECTION_CATEGORIES.find((c) => c.id === selectedCategory);

  return (
    <View style={styles.container}>
      {/* Cabecera de progreso */}
      <View style={styles.topBar}>
        <View style={styles.topBarRow}>
          <View>
            <Text style={styles.vehicleTitle}>
              {record.vehicle.plate || 'SIN PLACA'} •{' '}
              {[record.vehicle.brand, record.vehicle.model].filter(Boolean).join(' ') ||
                (record.vehicle.type === 'car' ? 'Automóvil' : 'Moto')}
            </Text>
            <Text style={styles.vehicleMeta}>
              {stats.completed} de {stats.total} puntos ({progressPct}%) • Puntaje: {stats.score}/100
            </Text>
          </View>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>

        {/* Carrusel de categorías */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catStrip}
        >
          {INSPECTION_CATEGORIES.map((cat) => {
            const catItems = allItems.filter((i) => i.categoryId === cat.id);
            const catDone = catItems.filter(
              (i) => record.results[i.id] && record.results[i.id].status !== 'pending'
            ).length;
            const active = selectedCategory === cat.id;

            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.catPill, active && styles.catPillActive]}
                onPress={() => {
                  setSelectedCategory(cat.id);
                  const first = allItems.find((i) => i.categoryId === cat.id);
                  if (first) setExpandedId(first.id);
                }}
              >
                <Ionicons
                  name={cat.icon as keyof typeof Ionicons.glyphMap}
                  size={15}
                  color={active ? COLORS.primaryText : COLORS.text}
                />
                <Text style={[styles.catText, active && styles.catTextActive]}>
                  {cat.shortName} ({catDone}/{catItems.length})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Lista de puntos de la categoría */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
      >
        {currentCatInfo && (
          <View style={styles.catHeaderBox}>
            <Text style={styles.catTitle}>{currentCatInfo.name}</Text>
            <Text style={styles.catDesc}>{currentCatInfo.description}</Text>
          </View>
        )}

        {categoryItems.map((item: GuideItemTemplate) => {
          const res = getItemResult(item.id);
          const pill = renderStatusPill(res.status);
          const expanded = expandedId === item.id;

          return (
            <View key={item.id} style={styles.itemCard}>
              <TouchableOpacity
                style={styles.itemHeader}
                onPress={() => setExpandedId(expanded ? null : item.id)}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.itemTitleRow}>
                    <Text style={styles.itemTitle}>{item.title}</Text>
                  </View>
                  <View style={styles.itemMetaRow}>
                    {item.requiresPhoto && (
                      <Text style={styles.photoHint}>
                        <Ionicons name="camera-outline" size={11} /> Foto recomendada
                      </Text>
                    )}
                    {res.photos.length > 0 && (
                      <Text style={styles.photoCountText}>• {res.photos.length} foto(s)</Text>
                    )}
                  </View>
                </View>

                <View style={[styles.statusBadge, { backgroundColor: pill.bg }]}>
                  <Text style={[styles.statusBadgeText, { color: pill.color }]}>
                    {pill.label}
                  </Text>
                </View>
                <Ionicons
                  name={expanded ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={COLORS.textMuted}
                />
              </TouchableOpacity>

              {expanded && (
                <View style={styles.itemBody}>
                  {/* Guía de cómo revisar */}
                  <View style={styles.guideBox}>
                    <Text style={styles.guideLabel}>Cómo revisarlo (Guía del Perito)</Text>
                    <Text style={styles.guideText}>{item.howToCheck}</Text>
                  </View>

                  <View style={styles.redFlagBox}>
                    <Text style={styles.redFlagLabel}>Señales de alerta / Fraude</Text>
                    <Text style={styles.redFlagText}>{item.redFlags}</Text>
                  </View>

                  {item.id === 'legal-vin' && (
                    <View style={styles.vinCard}>
                      <Text style={styles.vinTitle}>Verificador de VIN (¿Original o Falso?)</Text>
                      <View style={styles.vinInputRow}>
                        <TextInput
                          style={styles.vinInput}
                          placeholder="VIN de 17 caracteres"
                          placeholderTextColor={COLORS.textMuted}
                          autoCapitalize="characters"
                          maxLength={20}
                          value={vinInput}
                          onChangeText={(txt) => {
                            setVinInput(txt.toUpperCase());
                            setVinNotice(null);
                          }}
                        />
                        <TouchableOpacity
                          style={[styles.vinBtn, vinLoading && { opacity: 0.6 }]}
                          onPress={handleAnalyzeVin}
                          disabled={vinLoading}
                        >
                          <Ionicons name="scan-outline" size={16} color={COLORS.primaryText} />
                          <Text style={styles.vinBtnText}>
                            {vinLoading ? 'Analizando...' : 'Analizar'}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      {lastVinPhotoB64 && (
                        <TouchableOpacity
                          style={styles.rescanBtn}
                          onPress={() => scanVinPhoto(lastVinPhotoB64)}
                          disabled={vinLoading}
                        >
                          <Ionicons name="aperture-outline" size={14} color={COLORS.primaryAccent} />
                          <Text style={styles.rescanBtnText}>
                            Volver a leer VIN desde la última foto
                          </Text>
                        </TouchableOpacity>
                      )}

                      {vinNotice && (
                        <Text style={styles.vinNoticeText}>{vinNotice}</Text>
                      )}

                      {vinResult && (
                        <View
                          style={[
                            styles.vinResultBox,
                            vinResult.verdict === 'FALSO' && {
                              backgroundColor: COLORS.critBg,
                              borderColor: COLORS.critBorder,
                            },
                            vinResult.verdict === 'SOSPECHOSO' && {
                              backgroundColor: COLORS.warnBg,
                              borderColor: COLORS.warnBorder,
                            },
                            vinResult.verdict === 'VALIDO' && {
                              backgroundColor: COLORS.okBg,
                              borderColor: COLORS.okBorder,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.vinVerdict,
                              vinResult.verdict === 'FALSO' && { color: COLORS.critText },
                              vinResult.verdict === 'SOSPECHOSO' && { color: COLORS.warnText },
                              vinResult.verdict === 'VALIDO' && { color: COLORS.okText },
                            ]}
                          >
                            {vinResult.verdict === 'VALIDO'
                              ? 'VIN VÁLIDO (ISO 3779)'
                              : vinResult.verdict === 'SOSPECHOSO'
                              ? 'POSIBLE ALTERACIÓN / SOSPECHOSO'
                              : 'VIN FALSO O INVÁLIDO'}
                          </Text>
                          <Text style={styles.vinSummary}>{vinResult.summary}</Text>
                          <Text style={styles.vinMeta}>
                            País: {vinResult.country} • Marca: {vinResult.manufacturer} • Año:{' '}
                            {vinResult.modelYear}
                          </Text>
                          {vinResult.issues.map((iss, idx) => (
                            <Text key={idx} style={styles.vinIssue}>
                              • {iss}
                            </Text>
                          ))}
                        </View>
                      )}
                    </View>
                  )}

                  {item.id === 'legal-docs' && (
                    <View style={styles.vinCard}>
                      <Text style={styles.vinTitle}>
                        Consulta Oficial RUNT / SIMIT {record.vehicle.plate ? `(${record.vehicle.plate})` : ''}
                      </Text>
                      <View style={styles.linkBtnRow}>
                        <TouchableOpacity
                          style={styles.portalBtn}
                          onPress={() =>
                            Linking.openURL('https://www.runt.gov.co/consultaCiudadana/#/consultaVehiculo')
                          }
                        >
                          <Ionicons name="open-outline" size={14} color={COLORS.primaryAccent} />
                          <Text style={styles.portalBtnText}>Abrir RUNT (SOAT / RTM)</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.portalBtn}
                          onPress={() =>
                            Linking.openURL('https://www.fcm.org.co/simit/#/home-public')
                          }
                        >
                          <Ionicons name="open-outline" size={14} color={COLORS.primaryAccent} />
                          <Text style={styles.portalBtnText}>Abrir SIMIT (Multas)</Text>
                        </TouchableOpacity>
                      </View>

                      <Text style={styles.legalSubLabel}>Registra lo que encontraste para generar la observación:</Text>

                      <View style={styles.legalRow}>
                        <Text style={styles.legalField}>SOAT:</Text>
                        {(['Vigente', 'Vencido'] as const).map((opt) => (
                          <TouchableOpacity
                            key={opt}
                            style={[styles.miniChip, soatState === opt && styles.miniChipActive]}
                            onPress={() => setSoatState(opt)}
                          >
                            <Text style={[styles.miniChipText, soatState === opt && styles.miniChipTextActive]}>
                              {opt}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>

                      <View style={styles.legalRow}>
                        <Text style={styles.legalField}>RTM:</Text>
                        {(['Vigente', 'Vencida', 'No aplica'] as const).map((opt) => (
                          <TouchableOpacity
                            key={opt}
                            style={[styles.miniChip, rtmState === opt && styles.miniChipActive]}
                            onPress={() => setRtmState(opt)}
                          >
                            <Text style={[styles.miniChipText, rtmState === opt && styles.miniChipTextActive]}>
                              {opt}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>

                      <View style={styles.legalRow}>
                        <Text style={styles.legalField}>Prenda:</Text>
                        {(['Sin prendas/embargos', 'Con prenda o embargo'] as const).map((opt) => (
                          <TouchableOpacity
                            key={opt}
                            style={[styles.miniChip, lienState === opt && styles.miniChipActive]}
                            onPress={() => setLienState(opt)}
                          >
                            <Text style={[styles.miniChipText, lienState === opt && styles.miniChipTextActive]}>
                              {opt === 'Sin prendas/embargos' ? 'Libre' : 'Con prenda'}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>

                      <View style={styles.legalRow}>
                        <Text style={styles.legalField}>Multas:</Text>
                        {(['Sin multas', 'Con multas SIMIT'] as const).map((opt) => (
                          <TouchableOpacity
                            key={opt}
                            style={[styles.miniChip, finesState === opt && styles.miniChipActive]}
                            onPress={() => setFinesState(opt)}
                          >
                            <Text style={[styles.miniChipText, finesState === opt && styles.miniChipTextActive]}>
                              {opt === 'Sin multas' ? 'Al día' : 'Con multas'}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>

                      <TouchableOpacity style={styles.applyLegalBtn} onPress={handleApplyLegalSummary}>
                        <Ionicons name="checkmark-done-outline" size={15} color={COLORS.primaryText} />
                        <Text style={styles.applyLegalBtnText}>Generar observación y evaluar</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* Botones de evaluación */}
                  <View style={styles.evalRow}>
                    <TouchableOpacity
                      style={[
                        styles.evalBtn,
                        res.status === 'ok' && {
                          backgroundColor: COLORS.okBg,
                          borderColor: COLORS.okBorder,
                        },
                      ]}
                      onPress={() => setStatus(item.id, 'ok')}
                    >
                      <Ionicons name="checkmark-circle-outline" size={16} color={COLORS.okText} />
                      <Text style={[styles.evalText, { color: COLORS.okText }]}>Cumple (OK)</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.evalBtn,
                        res.status === 'warning' && {
                          backgroundColor: COLORS.warnBg,
                          borderColor: COLORS.warnBorder,
                        },
                      ]}
                      onPress={() => setStatus(item.id, 'warning')}
                    >
                      <Ionicons name="alert-circle-outline" size={16} color={COLORS.warnText} />
                      <Text style={[styles.evalText, { color: COLORS.warnText }]}>Alerta</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.evalBtn,
                        res.status === 'critical' && {
                          backgroundColor: COLORS.critBg,
                          borderColor: COLORS.critBorder,
                        },
                      ]}
                      onPress={() => setStatus(item.id, 'critical')}
                    >
                      <Ionicons name="close-circle-outline" size={16} color={COLORS.critText} />
                      <Text style={[styles.evalText, { color: COLORS.critText }]}>Crítico</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Evidencia fotográfica */}
                  <View style={styles.photoSection}>
                    <View style={styles.photoBtnRow}>
                      <TouchableOpacity
                        style={styles.photoBtn}
                        onPress={() => addPhoto(item.id, 'camera')}
                      >
                        <Ionicons name="camera" size={15} color={COLORS.primary} />
                        <Text style={styles.photoBtnText}>Tomar foto</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.photoBtn}
                        onPress={() => addPhoto(item.id, 'library')}
                      >
                        <Ionicons name="images-outline" size={15} color={COLORS.primary} />
                        <Text style={styles.photoBtnText}>Galería</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.photoBtn, styles.askBtn]}
                        onPress={() => onAskInspector(item.title)}
                      >
                        <Ionicons name="chatbubble-ellipses-outline" size={15} color={COLORS.primaryAccent} />
                        <Text style={[styles.photoBtnText, { color: COLORS.primaryAccent }]}>
                          Consultar
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {res.photos.length > 0 && (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                        <View style={styles.thumbRow}>
                          {res.photos.map((uri, idx) => (
                            <View key={`${uri}-${idx}`} style={styles.thumbWrap}>
                              <Image source={{ uri }} style={styles.thumbImg} />
                              <TouchableOpacity
                                style={styles.thumbDelete}
                                onPress={() => removePhoto(item.id, idx)}
                              >
                                <Ionicons name="close" size={12} color="#fff" />
                              </TouchableOpacity>
                            </View>
                          ))}
                        </View>
                      </ScrollView>
                    )}
                  </View>

                  {/* Notas del perito */}
                  <TextInput
                    style={styles.notesInput}
                    placeholder="Observaciones del perito (ej. puerta derecha repintada, llantas al 40%)..."
                    placeholderTextColor={COLORS.textMuted}
                    multiline
                    value={res.notes}
                    onChangeText={(txt) => setNotes(item.id, txt)}
                  />
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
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

  topBar: {
    backgroundColor: COLORS.card,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  topBarRow: { paddingHorizontal: 16 },
  vehicleTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  vehicleMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  progressTrack: {
    height: 6,
    backgroundColor: COLORS.surface,
    marginHorizontal: 16,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: COLORS.primaryAccent, borderRadius: 99 },
  catStrip: { paddingHorizontal: 16, gap: 8 },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catPillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  catText: { fontSize: 12.5, fontWeight: '600', color: COLORS.text },
  catTextActive: { color: COLORS.primaryText },

  listContent: { padding: 16, gap: 12, paddingBottom: 32 },
  catHeaderBox: { gap: 2, marginBottom: 2 },
  catTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  catDesc: { fontSize: 12.5, color: COLORS.textMuted },

  itemCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 10,
  },
  itemTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  itemTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  itemMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  photoHint: { fontSize: 11.5, color: COLORS.primaryAccent, fontWeight: '500' },
  photoCountText: { fontSize: 11.5, color: COLORS.textMuted, fontWeight: '600' },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  statusBadgeText: { fontSize: 11.5, fontWeight: '700' },

  itemBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
    gap: 10,
  },
  guideBox: {
    backgroundColor: COLORS.surface,
    padding: 10,
    borderRadius: 10,
    gap: 3,
  },
  guideLabel: { fontSize: 11.5, fontWeight: '700', color: COLORS.primaryAccent },
  guideText: { fontSize: 13, color: COLORS.text, lineHeight: 18 },

  redFlagBox: {
    backgroundColor: '#FFFBEB',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 3,
  },
  redFlagLabel: { fontSize: 11.5, fontWeight: '700', color: COLORS.warnText },
  redFlagText: { fontSize: 12.5, color: '#78350F', lineHeight: 18 },

  evalRow: { flexDirection: 'row', gap: 8 },
  evalBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  evalText: { fontSize: 12, fontWeight: '700' },

  photoSection: { marginTop: 2 },
  photoBtnRow: { flexDirection: 'row', gap: 8 },
  photoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  askBtn: { backgroundColor: '#F0F9FF', borderColor: '#BAE6FD' },
  photoBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.text },

  thumbRow: { flexDirection: 'row', gap: 8 },
  thumbWrap: { position: 'relative' },
  thumbImg: { width: 68, height: 68, borderRadius: 10, backgroundColor: COLORS.surface },
  thumbDelete: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.critText,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notesInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: COLORS.text,
    minHeight: 54,
    textAlignVertical: 'top',
  },
  vinCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  vinTitle: { fontSize: 12.5, fontWeight: '700', color: COLORS.text },
  vinInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  vinInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  vinBtn: {
    backgroundColor: COLORS.primaryAccent,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  vinBtnText: { color: COLORS.primaryText, fontSize: 12.5, fontWeight: '700' },
  vinResultBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  vinVerdict: { fontSize: 12.5, fontWeight: '800' },
  vinSummary: { fontSize: 12, color: COLORS.text, lineHeight: 17 },
  vinMeta: { fontSize: 11.5, fontWeight: '600', color: COLORS.text, marginTop: 2 },
  vinIssue: { fontSize: 11.5, color: COLORS.critText, lineHeight: 16 },
  rescanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  rescanBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.primaryAccent },
  vinNoticeText: { fontSize: 12, color: COLORS.warnText, lineHeight: 16, fontWeight: '500' },
  linkBtnRow: { flexDirection: 'row', gap: 8 },
  portalBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 9,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  portalBtnText: { fontSize: 11.5, fontWeight: '700', color: COLORS.primaryAccent },
  legalSubLabel: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 2 },
  legalRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  legalField: { fontSize: 12, fontWeight: '700', color: COLORS.text, width: 52 },
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  miniChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  miniChipText: { fontSize: 11.5, fontWeight: '600', color: COLORS.text },
  miniChipTextActive: { color: COLORS.primaryText },
  applyLegalBtn: {
    marginTop: 4,
    backgroundColor: COLORS.primaryAccent,
    borderRadius: 10,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  applyLegalBtnText: { color: COLORS.primaryText, fontSize: 12.5, fontWeight: '700' },
});
