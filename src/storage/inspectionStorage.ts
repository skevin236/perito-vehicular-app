import AsyncStorage from '@react-native-async-storage/async-storage';
import { InspectionRecord } from '../types/inspection';

const STORAGE_KEY = '@perito_vehicular_inspections_v1';

export async function loadInspections(): Promise<InspectionRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveInspection(record: InspectionRecord): Promise<InspectionRecord[]> {
  const list = await loadInspections();
  const idx = list.findIndex((item) => item.id === record.id);
  const updated = { ...record, updatedAt: new Date().toISOString() };
  if (idx >= 0) {
    list[idx] = updated;
  } else {
    list.unshift(updated);
  }
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  return list;
}

export async function deleteInspection(id: string): Promise<InspectionRecord[]> {
  const list = await loadInspections();
  const filtered = list.filter((item) => item.id !== id);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  return filtered;
}
