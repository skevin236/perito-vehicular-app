import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AssistantScreen } from './src/screens/AssistantScreen';
import { ChecklistScreen } from './src/screens/ChecklistScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import {
  deleteInspection,
  loadInspections,
  saveInspection,
} from './src/storage/inspectionStorage';
import { COLORS } from './src/theme/colors';
import { InspectionRecord, ItemResult, VehicleInfo } from './src/types/inspection';

type TabId = 'home' | 'checklist' | 'assistant' | 'summary';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [inspections, setInspections] = useState<InspectionRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pendingTopic, setPendingTopic] = useState<string | null>(null);

  useEffect(() => {
    loadInspections().then((list) => {
      setInspections(list);
      if (list.length > 0) {
        setActiveId(list[0].id);
      }
    });
  }, []);

  const activeRecord = inspections.find((item) => item.id === activeId) ?? null;

  const handleStartNew = async (vehicle: VehicleInfo) => {
    const now = new Date().toISOString();
    const newRecord: InspectionRecord = {
      id: `insp-${Date.now()}`,
      vehicle,
      results: {},
      createdAt: now,
      updatedAt: now,
    };
    const updated = await saveInspection(newRecord);
    setInspections(updated);
    setActiveId(newRecord.id);
    setActiveTab('checklist');
  };

  const handleSelectInspection = (record: InspectionRecord) => {
    setActiveId(record.id);
    setActiveTab('checklist');
  };

  const handleDeleteInspection = async (id: string) => {
    const updated = await deleteInspection(id);
    setInspections(updated);
    if (activeId === id) {
      setActiveId(updated[0]?.id ?? null);
    }
  };

  const handleUpdateItem = async (itemId: string, result: ItemResult) => {
    if (!activeRecord) return;
    const updatedRecord: InspectionRecord = {
      ...activeRecord,
      results: {
        ...activeRecord.results,
        [itemId]: result,
      },
      updatedAt: new Date().toISOString(),
    };
    // Actualización optimista en memoria + guardado local
    setInspections((prev) =>
      prev.map((item) => (item.id === updatedRecord.id ? updatedRecord : item))
    );
    await saveInspection(updatedRecord);
  };

  const handleAskInspector = (topic: string) => {
    setPendingTopic(topic);
    setActiveTab('assistant');
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <StatusBar style="dark" />

        <View style={styles.body}>
          {activeTab === 'home' && (
            <HomeScreen
              savedInspections={inspections}
              activeInspectionId={activeId}
              onStartNew={handleStartNew}
              onSelectInspection={handleSelectInspection}
              onDeleteInspection={handleDeleteInspection}
            />
          )}

          {activeTab === 'checklist' && (
            <ChecklistScreen
              record={activeRecord}
              onUpdateItem={handleUpdateItem}
              onAskInspector={handleAskInspector}
              onGoHome={() => setActiveTab('home')}
            />
          )}

          {activeTab === 'assistant' && (
            <AssistantScreen
              record={activeRecord}
              pendingTopic={pendingTopic}
              onClearPendingTopic={() => setPendingTopic(null)}
            />
          )}

          {activeTab === 'summary' && (
            <SummaryScreen record={activeRecord} onGoHome={() => setActiveTab('home')} />
          )}
        </View>

        {/* Barra de navegación inferior */}
        <View style={styles.tabBar}>
          <TabButton
            icon="home-outline"
            activeIcon="home"
            label="Inicio"
            active={activeTab === 'home'}
            onPress={() => setActiveTab('home')}
          />
          <TabButton
            icon="checkbox-outline"
            activeIcon="checkbox"
            label="Inspección"
            active={activeTab === 'checklist'}
            onPress={() => setActiveTab('checklist')}
          />
          <TabButton
            icon="chatbubble-ellipses-outline"
            activeIcon="chatbubble-ellipses"
            label="Inspector"
            active={activeTab === 'assistant'}
            onPress={() => setActiveTab('assistant')}
          />
          <TabButton
            icon="document-text-outline"
            activeIcon="document-text"
            label="Informe"
            active={activeTab === 'summary'}
            onPress={() => setActiveTab('summary')}
          />
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

interface TabButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
  label: string;
  active: boolean;
  onPress: () => void;
}

function TabButton({ icon, activeIcon, label, active, onPress }: TabButtonProps) {
  return (
    <TouchableOpacity style={styles.tabBtn} onPress={onPress}>
      <Ionicons
        name={active ? activeIcon : icon}
        size={22}
        color={active ? COLORS.primaryAccent : COLORS.textMuted}
      />
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.card },
  body: { flex: 1, backgroundColor: COLORS.bg },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingBottom: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: { fontSize: 11.5, fontWeight: '600', color: COLORS.textMuted },
  tabLabelActive: { color: COLORS.primaryAccent, fontWeight: '700' },
});
