import React, { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, Card, Chip, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { assignUnassigned, listUnassignedGroups, type UnassignedGroup } from '../src/services/maintenance';
import { listAccounts } from '../src/services/repo';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

const GENERIC = new Set(['com', 'co', 'app', 'android', 'mobileapp', 'production', 'mobile']);
function appName(pkg: string | null): string {
  if (!pkg) return 'Origen desconocido (avisos de hace más de 7 días)';
  const t = pkg.split('.').find((x) => x && !GENERIC.has(x.toLowerCase()));
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : pkg;
}
const signed = (n: number) => `${n >= 0 ? '+' : '-'}${formatCOP(Math.abs(n))}`;

export default function Unassigned() {
  const { colors } = useTheme();
  const [groups, reload] = useFocusData<UnassignedGroup[]>(listUnassignedGroups, []);
  const [accounts] = useFocusData(listAccounts, []);
  const [target, setTarget] = useState<string | null>(null);

  const run = (pkg: string | null | undefined, count: number, label: string) => {
    if (!target) { Alert.alert('Elige una cuenta', 'Toca primero la cuenta a la que quieres asignarlos.'); return; }
    const name = accounts.find((a) => a.id === target)?.name ?? 'la cuenta';
    const go = (moveBalance: boolean) => {
      void assignUnassigned(target, { ...(pkg === undefined ? {} : { pkg }), moveBalance })
        .then(() => reload())
        .catch((e) => Alert.alert('No se pudo asignar', e instanceof Error ? e.message : String(e)));
    };
    Alert.alert(`Asignar ${count} movimiento(s) de ${label} a "${name}"`,
      '¿El saldo de la cuenta ya incluye estos movimientos? Si no, elige "Sumar al saldo".', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Solo asignar', onPress: () => go(false) },
        { text: 'Sumar al saldo', onPress: () => go(true) },
      ]);
  };

  const total = groups.reduce((s, g) => s + g.count, 0);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Movimientos sin cuenta" />
        <AppText color={colors.textSecondary}>
          Son avisos leídos antes de que existiera la cuenta de esa app: guardan el movimiento pero no movieron ningún saldo.
          Elige la cuenta y asígnalos.
        </AppText>
        {accounts.length === 0 ? (
          <Card><AppText color={colors.warning}>Primero crea una cuenta (por ejemplo Nu o Nequi) en Ajustes → Cuentas y activos.</AppText></Card>
        ) : (
          <Card>
            <AppText variant="subtitle">¿A qué cuenta?</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {accounts.map((a) => <Chip key={a.id} label={a.name} selected={target === a.id} onPress={() => setTarget(a.id)} />)}
            </View>
          </Card>
        )}
        {groups.length === 0 && <Card><AppText color={colors.success}>No hay movimientos sin cuenta.</AppText></Card>}
        {groups.map((g) => (
          <Card key={g.pkg ?? 'unknown'}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View style={{ flexShrink: 1 }}>
                <AppText>{appName(g.pkg)}</AppText>
                <AppText variant="caption" color={colors.textSecondary}>{g.count} movimiento(s)</AppText>
              </View>
              <AppText color={g.net >= 0 ? colors.success : colors.danger}>{signed(g.net)}</AppText>
            </View>
            <Button variant="ghost" label="Asignar a la cuenta elegida" onPress={() => run(g.pkg, g.count, appName(g.pkg))} />
          </Card>
        ))}
        {groups.length > 1 && <Button label={`Asignar los ${total} a la cuenta elegida`} onPress={() => run(undefined, total, 'todas las apps')} />}
      </ScrollView>
    </SafeAreaView>
  );
}