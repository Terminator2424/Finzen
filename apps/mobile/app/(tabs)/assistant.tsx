import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { parseAiText, type ChatMessage } from '@finzen/core';
import { EmptyArt } from '../../src/components/illustrations';
import { AppText, Button, Card, Chip, ScreenHeader } from '../../src/components/ui';
import { useFocusData } from '../../src/hooks/useFocusData';
import { askAssistant, isAiConfigured } from '../../src/services/ai';
import { useTheme } from '../../src/theme/ThemeProvider';
import { radius, space } from '../../src/theme/tokens';

/** Muestra la respuesta de la IA sin simbolos de Markdown: negrilla real, vinetas y parrafos cortos. */
function AiMessage({ text, color }: { text: string; color: string }) {
  const blocks = parseAiText(text);
  return (
    <View style={{ gap: 6 }}>
      {blocks.map((b, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 6 }}>
          {b.kind === 'bullet' && <AppText color={color}>•</AppText>}
          {b.kind === 'number' && <AppText color={color}>{b.n}.</AppText>}
          <View style={{ flex: 1 }}>
            <AppText color={color}>
              {b.spans.map((s, j) => (s.bold || b.kind === 'heading'
                ? <Text key={j} style={{ fontWeight: '700' }}>{s.text}</Text>
                : <Text key={j}>{s.text}</Text>))}
            </AppText>
          </View>
        </View>
      ))}
    </View>
  );
}

const SUGGESTIONS = [
  '¿Cuánto gasté en comida este mes?',
  '¿Voy bien con mi presupuesto?',
  '¿Qué deuda debería pagar primero?',
  '¿Dónde puedo recortar gastos?',
];

export default function Assistant() {
  const { colors } = useTheme();
  const router = useRouter();
  const [configured] = useFocusData(isAiConfigured, true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastQ, setLastQ] = useState<string | null>(null);
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    const sub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => {
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60);
    });
    return () => sub.remove();
  }, []);

  const send = async (text: string, isRetry = false) => {
    const q = text.trim();
    if (!q || busy) return;
    setError(null); setBusy(true); setLastQ(q);
    const history = isRetry ? messages.slice(0, -1) : messages;
    if (!isRetry) {
      setInput('');
      setMessages([...history, { role: 'user', content: q }]);
    }
    try {
      const answer = await askAssistant(q, history);
      setMessages((m) => [...m, { role: 'assistant', content: answer }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  const canSend = !busy && input.trim().length > 0;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={{ paddingHorizontal: space.xl, paddingTop: space.md }}>
          <ScreenHeader
            title="Asistente"
            right={
              <Pressable
                onPress={() => router.push('/assistant-settings')} accessibilityRole="button" accessibilityLabel="Configurar IA"
                style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="options-outline" size={24} color={colors.primaryText} />
              </Pressable>
            }
          />
        </View>

        <ScrollView ref={scroll} contentContainerStyle={{ padding: space.xl, gap: space.md }} keyboardShouldPersistTaps="handled">
          {!configured ? (
            <Card style={{ borderColor: colors.warning, gap: space.sm }}>
              <AppText style={{ fontWeight: '600' }} color={colors.warningText}>El asistente necesita una IA configurada</AppText>
              <AppText variant="caption" color={colors.textSecondary}>
                Pega una clave gratuita de Gemini (Google AI Studio) o la dirección de tu Ollama. El resto de la app funciona sin esto.
              </AppText>
              <Button label="Configurar IA" onPress={() => router.push('/assistant-settings')} />
            </Card>
          ) : null}

          {messages.length === 0 ? (
            <View style={{ alignItems: 'center', gap: space.md }}>
              <EmptyArt kind="chart" />
              <AppText variant="subtitle" style={{ textAlign: 'center' }}>Pregúntame sobre tus finanzas</AppText>
              <AppText color={colors.textSecondary} style={{ textAlign: 'center' }}>Solo veo totales, sin nombres de cuentas, bancos ni comercios.</AppText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' }}>
                {SUGGESTIONS.map((s) => <Chip key={s} label={s} selected={false} onPress={() => send(s)} />)}
              </View>
            </View>
          ) : null}

          {messages.map((m, i) => {
            const mine = m.role === 'user';
            return (
              <View key={i} style={mine ? { alignSelf: 'flex-end', maxWidth: '86%' } : { alignSelf: 'flex-start', maxWidth: '92%' }}>
                <View
                  style={{
                    backgroundColor: mine ? colors.primary : colors.surface, borderWidth: mine ? 0 : 1, borderColor: colors.border,
                    borderRadius: radius.lg, borderBottomRightRadius: mine ? 4 : radius.lg, borderBottomLeftRadius: mine ? radius.lg : 4,
                    paddingHorizontal: space.lg, paddingVertical: space.md,
                  }}
                >
                  {mine ? <AppText color={colors.onPrimary}>{m.content}</AppText> : <AiMessage text={m.content} color={colors.text} />}
                </View>
              </View>
            );
          })}

          {busy ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <ActivityIndicator color={colors.primary} />
              <AppText color={colors.textSecondary}>Pensando…</AppText>
            </View>
          ) : null}

          {error ? (
            <Card variant="flat" style={{ gap: space.sm }}>
              <AppText color={colors.dangerText}>{error}</AppText>
              {lastQ && !busy ? <Button variant="ghost" label="Reintentar" icon="refresh-outline" onPress={() => send(lastQ, true)} /> : null}
            </Card>
          ) : null}
        </ScrollView>

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, padding: space.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface }}>
          <TextInput
            value={input} onChangeText={setInput} placeholder="Escribe tu pregunta…" placeholderTextColor={colors.textSecondary}
            onSubmitEditing={() => send(input)} returnKeyType="send" multiline accessibilityLabel="Pregunta para el asistente"
            style={{ flex: 1, color: colors.text, backgroundColor: colors.surfaceAlt, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, maxHeight: 110, minHeight: 48, fontSize: 16 }}
          />
          <Pressable
            onPress={() => send(input)} disabled={!canSend} accessibilityRole="button" accessibilityLabel="Enviar pregunta"
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', opacity: canSend ? 1 : 0.4 }}
          >
            <Ionicons name="arrow-up" size={22} color={colors.onPrimary} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}