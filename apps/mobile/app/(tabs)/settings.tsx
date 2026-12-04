import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useRouter, type Href } from 'expo-router';
import { NotificationListener } from '../../modules/finzen-notifications';
import { AppText, Card, Divider, InfoRow, ListRow, Screen, ScreenHeader, Segmented, type IconName } from '../../src/components/ui';
import { useFocusData } from '../../src/hooks/useFocusData';
import { getDb, isDbEncrypted } from '../../src/services/db';
import { getSetting } from '../../src/services/repo';
import { isSignedIn, lastSyncAt, pendingCount } from '../../src/services/sync';
import { PALETTES, type ModePreference, type PaletteId } from '../../src/theme/palettes';
import { useTheme } from '../../src/theme/ThemeProvider';
import { space } from '../../src/theme/tokens';

const MODES: { id: ModePreference; label: string }[] = [
  { id: 'light', label: 'Claro' }, { id: 'dark', label: 'Oscuro' }, { id: 'auto', label: 'Automático' },
];

async function diagnostics() {
  const db = await getDb();
  const q = (sql: string) => db.getFirstAsync<{ n: number }>(sql).then((r) => r?.n ?? 0);
  const last = await lastSyncAt();
  return {
    version: (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0,
    queue: await pendingCount(),
    tx: await q('SELECT COUNT(*) AS n FROM transactions WHERE deleted_at IS NULL'),
    synced: await isSignedIn(),
    lastBackup: Number((await getSetting('last_backup_at')) ?? 0) || null,
    last,
    encrypted: isDbEncrypted(),
    listener: NotificationListener.available ? (NotificationListener.isEnabled() ? 'Activado' : 'Desactivado') : 'No disponible en esta versión',
  };
}

function backupHint(last: number | null): string {
  if (!last) return 'Nunca hiciste un respaldo. Si pierdes el celular, pierdes tus datos.';
  const days = Math.floor((Date.now() - last) / 86_400_000);
  if (days >= 30) return `Tu último respaldo fue hace ${days} días. Haz uno nuevo.`;
  return `Último respaldo: hace ${days === 0 ? 'menos de un día' : `${days} día(s)`}.`;
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="overline" color="#6B7280" style={{ textTransform: 'uppercase', paddingHorizontal: space.xs }}>{title}</AppText>
      <Card style={{ gap: 0, paddingVertical: space.xs }}>{children}</Card>
    </View>
  );
}

export default function Settings() {
  const { colors, paletteId, mode, setPalette, setMode } = useTheme();
  const router = useRouter();
  const [diag] = useFocusData(diagnostics, { version: 0, queue: 0, tx: 0, synced: false, last: null as number | null, lastBackup: null as number | null, listener: '-', encrypted: true });

  const row = (title: string, icon: IconName, path: string, subtitle?: string, last = false) => (
    <React.Fragment key={path}>
      <ListRow title={title} subtitle={subtitle} icon={icon} onPress={() => router.push(path as Href)} />
      {last ? null : <Divider />}
    </React.Fragment>
  );

  return (
    <Screen edges={['top']}>
      <ScreenHeader title="Ajustes" />

      <View style={{ gap: space.sm }}>
        <AppText variant="overline" color={colors.textSecondary} style={{ textTransform: 'uppercase', paddingHorizontal: space.xs }}>Apariencia</AppText>
        <Card style={{ gap: space.lg }}>
          <View style={{ gap: space.sm }}>
            <AppText variant="label">Color</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
              {(Object.keys(PALETTES) as PaletteId[]).map((id) => {
                const on = paletteId === id;
                return (
                  <Pressable
                    key={id} onPress={() => setPalette(id)} accessibilityRole="button"
                    accessibilityState={{ selected: on }} accessibilityLabel={`Paleta ${PALETTES[id].label}`}
                    style={{ alignItems: 'center', gap: 4, minWidth: 64, minHeight: 44 }}
                  >
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: PALETTES[id].light.primary, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 3 : 0, borderColor: colors.text }}>
                      {on ? <Ionicons name="checkmark" size={20} color="#FFFFFF" /> : null}
                    </View>
                    <AppText variant="caption" color={on ? colors.text : colors.textSecondary}>{PALETTES[id].label}</AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={{ gap: space.sm }}>
            <AppText variant="label">Modo</AppText>
            <Segmented<ModePreference> options={MODES} value={mode} onChange={setMode} />
          </View>
        </Card>
      </View>

      <Group title="Captura automática">
        {row('Lectura de notificaciones', 'notifications-outline', '/notification-sources', `Estado: ${diag.listener}. Elige qué bancos y billeteras lee FinZen.`)}
        {row('Probar notificaciones', 'flask-outline', '/notification-test', 'Pega un texto y mira cómo lo interpreta FinZen.', true)}
      </Group>

      <Group title="Asistente">
        {row('Configurar IA del asistente', 'sparkles-outline', '/assistant-settings', 'Gemini o Ollama. Solo recibe totales anonimizados.', true)}
      </Group>

      <Group title="Seguridad y datos">
        {row('Bloqueo con huella y PIN', 'lock-closed-outline', '/security')}
        {row('Exportar, importar y borrar datos', 'download-outline', '/data', backupHint(diag.lastBackup))}
        {row('Sincronización en la nube', 'cloud-outline', '/sync', diag.synced ? 'Conectada' : 'Desconectada: tus datos solo están en este celular.', true)}
      </Group>

      <Group title="Otros">
        {row('Modo demo', 'videocam-outline', '/demo', 'Datos de ejemplo para grabar sin mostrar tus finanzas.', true)}
      </Group>

      <Group title="Diagnóstico">
        <View style={{ gap: space.sm, padding: space.md }}>
          <InfoRow label="Versión de la app" value={Constants.expoConfig?.version ?? '-'} />
          <InfoRow label="Versión de la base de datos" value={String(diag.version)} />
          <InfoRow label="Base de datos" value={diag.encrypted ? 'Cifrada (AES-256)' : 'SIN CIFRAR'} color={diag.encrypted ? colors.successText : colors.dangerText} />
          <InfoRow label="Transacciones" value={String(diag.tx)} />
          <InfoRow label="Lector de notificaciones" value={diag.listener} />
          <InfoRow label="Sincronización" value={diag.synced ? 'Conectada' : 'No configurada'} />
          {diag.synced ? <InfoRow label="Cambios por subir" value={String(diag.queue)} /> : null}
          {diag.last ? <InfoRow label="Última sincronización" value={new Date(diag.last).toLocaleString('es-CO')} /> : null}
        </View>
      </Group>
    </Screen>
  );
}