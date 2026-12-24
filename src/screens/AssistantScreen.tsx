import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { AssistantMessage, InspectionRecord } from '../types/inspection';
import { askInspectorCloud } from '../utils/assistantEngine';

interface AssistantScreenProps {
  record: InspectionRecord | null;
  pendingTopic: string | null;
  onClearPendingTopic: () => void;
}

const QUICK_PROMPTS = [
  'Dame el diagnóstico actual',
  '¿Cómo sé si fue chocado?',
  '¿Qué miro en el motor?',
  '¿Cómo detectar kilometraje adulterado?',
  'Revisar pintura y masilla',
  'Consejos para moto',
];

export function AssistantScreen({
  record,
  pendingTopic,
  onClearPendingTopic,
}: AssistantScreenProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      sender: 'inspector',
      text: '¡Hola! Soy tu Inspector Virtual de peritaje (conectado a Google Cloud). Pregúntame cómo revisar cualquier parte del carro o moto, qué señales de fraude buscar, o pídeme el diagnóstico actual de tu inspección.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      tips: [
        'Toca cualquiera de las consultas rápidas abajo o escribe tu duda.',
      ],
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isLoading) return;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: now,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);

    const reply = await askInspectorCloud(text, record);
    const botMsg: AssistantMessage = {
      id: `b-${Date.now() + 1}`,
      sender: 'inspector',
      text: reply.text,
      tips: reply.tips,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, botMsg]);
    setIsLoading(false);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  };

  useEffect(() => {
    if (pendingTopic) {
      sendMessage(`¿Cómo reviso: ${pendingTopic}?`);
      onClearPendingTopic();
    }
  }, [pendingTopic]);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      {/* Banner del inspector */}
      <View style={styles.headerBanner}>
        <View style={styles.avatar}>
          <Ionicons name="person-circle-outline" size={24} color={COLORS.primaryText} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Inspector Guía Virtual</Text>
          <Text style={styles.headerSub}>
            {record
              ? `Asistiendo peritaje: ${record.vehicle.plate || 'Vehículo activo'}`
              : 'Modo consulta libre'}
          </Text>
        </View>
      </View>

      {/* Historial de chat */}
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.chatContent}
        keyboardShouldPersistTaps="handled"
      >
        {messages.map((msg) => {
          const isBot = msg.sender === 'inspector';
          return (
            <View
              key={msg.id}
              style={[styles.bubbleWrap, isBot ? styles.bubbleWrapLeft : styles.bubbleWrapRight]}
            >
              <View style={[styles.bubble, isBot ? styles.botBubble : styles.userBubble]}>
                <Text style={[styles.bubbleText, !isBot && { color: COLORS.primaryText }]}>
                  {msg.text}
                </Text>

                {isBot && msg.tips && msg.tips.length > 0 && (
                  <View style={styles.tipsBox}>
                    {msg.tips.map((tip, idx) => (
                      <Text key={idx} style={styles.tipItem}>
                        {tip.startsWith('•') || tip.endsWith(':') ? tip : `• ${tip}`}
                      </Text>
                    ))}
                  </View>
                )}

                <Text style={[styles.timeText, !isBot && { color: '#CBD5E1' }]}>
                  {msg.timestamp}
                </Text>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* Chips rápidos */}
      <View style={styles.quickBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickStrip}
        >
          {QUICK_PROMPTS.map((prompt) => (
            <TouchableOpacity
              key={prompt}
              style={styles.quickChip}
              onPress={() => sendMessage(prompt)}
            >
              <Text style={styles.quickChipText}>{prompt}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Caja de texto */}
      <View style={styles.inputBar}>
        <TextInput
          style={styles.input}
          placeholder="Pregunta al inspector (ej. humo blanco, chasis)..."
          placeholderTextColor={COLORS.textMuted}
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => sendMessage(input)}
          returnKeyType="send"
        />
        <TouchableOpacity
          style={[styles.sendBtn, !input.trim() && { opacity: 0.45 }]}
          onPress={() => sendMessage(input)}
          disabled={!input.trim()}
        >
          <Ionicons name="send" size={18} color={COLORS.primaryText} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  headerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.card,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primaryAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  headerSub: { fontSize: 12, color: COLORS.textMuted },

  chatContent: { padding: 14, gap: 12, paddingBottom: 20 },
  bubbleWrap: { flexDirection: 'row' },
  bubbleWrapLeft: { justifyContent: 'flex-start' },
  bubbleWrapRight: { justifyContent: 'flex-end' },
  bubble: {
    maxWidth: '88%',
    borderRadius: 16,
    padding: 12,
    gap: 6,
  },
  botBubble: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderBottomLeftRadius: 4,
  },
  userBubble: {
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: 4,
  },
  bubbleText: { fontSize: 13.5, color: COLORS.text, lineHeight: 19 },
  tipsBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 9,
    gap: 4,
    marginTop: 2,
  },
  tipItem: { fontSize: 12.5, color: COLORS.text, lineHeight: 17 },
  timeText: { fontSize: 10.5, color: COLORS.textMuted, alignSelf: 'flex-end' },

  quickBar: {
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 8,
  },
  quickStrip: { paddingHorizontal: 12, gap: 8 },
  quickChip: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
  },
  quickChipText: { fontSize: 12, fontWeight: '600', color: COLORS.text },

  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 13.5,
    color: COLORS.text,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
