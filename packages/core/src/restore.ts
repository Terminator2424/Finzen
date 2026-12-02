/**
 * Validación de respaldos a restaurar. Un archivo de respaldo NO es de confianza: puede venir
 * de otra persona o estar manipulado. Reglas:
 *  - Solo se aceptan ajustes de una lista cerrada (tema y estado del onboarding). Un respaldo
 *    jamás debe poder cambiar ajustes de dispositivo (PIN, IA, URL de Ollama…).
 *  - Las fuentes de notificaciones (notification_sources) se reconstruyen desde cero: solo las
 *    agregadas por el usuario, con patrón exacto "^paquete$", SIEMPRE desactivadas y SIN
 *    vínculo (bound_package). Así un respaldo no puede activar la lectura de SMS,
 *    meter un regex catastrófico ni preasignar un paquete falso como "verdadero".
 *  - Tamaño y número de filas acotados (evita agotar la memoria).
 *  - Todo valor se escribe con parámetros; los nombres de columna se filtran contra el esquema.
 */
export const RESTORABLE_SETTINGS = ['palette', 'mode', 'onboarded', 'challenge52', 'budget_carryover'] as const;
export const MAX_BACKUP_CHARS = 30_000_000;
export const MAX_BACKUP_ROWS = 200_000;

export interface SettingRow { key: string; value: string; updated_at?: number }

/** Deja solo los ajustes permitidos y fuerza su ámbito a 'user'. */
function validChallenge(v: string): boolean {
  if (v.length > 2000) return false;
  try {
    const p = JSON.parse(v) as { base?: unknown; done?: unknown };
    return typeof p.base === 'number' && Number.isFinite(p.base) && p.base > 0 && p.base <= 1e9
      && Array.isArray(p.done) && p.done.length <= 52 && p.done.every((w) => Number.isInteger(w) && w >= 1 && w <= 52);
  } catch {
    return false;
  }
}

export function filterRestoredSettings(rows: unknown): { key: string; value: string; scope: 'user'; updated_at: number }[] {
  if (!Array.isArray(rows)) return [];
  const out: { key: string; value: string; scope: 'user'; updated_at: number }[] = [];
  for (const r of rows as SettingRow[]) {
    if (!r || typeof r.key !== 'string' || typeof r.value !== 'string') continue;
    if (!(RESTORABLE_SETTINGS as readonly string[]).includes(r.key)) continue;
    if (r.key === 'palette' && !['purple', 'blue'].includes(r.value)) continue;
    if (r.key === 'mode' && !['light', 'dark', 'auto'].includes(r.value)) continue;
    if (r.key === 'onboarded' && r.value !== '1') continue;
    if (r.key === 'budget_carryover' && r.value !== '0' && r.value !== '1') continue;
    if (r.key === 'challenge52' && !validChallenge(r.value)) continue;
    out.push({ key: r.key, value: r.value, scope: 'user', updated_at: Number.isFinite(r.updated_at) ? Number(r.updated_at) : Date.now() });
  }
  return out;
}

/** ¿Es un objeto-fila plano? (descarta null, arrays, anidados). */
export function isPlainRow(r: unknown): r is Record<string, string | number | null> {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return false;
  return Object.values(r as object).every((v) => v === null || typeof v === 'string' || typeof v === 'number');
}

/** Cuenta filas y rechaza respaldos desproporcionados. */
export function assertBackupSize(text: string, tables: Record<string, unknown[]>): void {
  if (text.length > MAX_BACKUP_CHARS) throw new Error('El respaldo es demasiado grande.');
  let n = 0;
  for (const rows of Object.values(tables)) n += Array.isArray(rows) ? rows.length : 0;
  if (n > MAX_BACKUP_ROWS) throw new Error('El respaldo tiene demasiadas filas.');
}

/** Patrón que genera la UI: ^com\.paquete\.app$ (solo minúsculas, dígitos, _ y puntos escapados). */
const USER_PATTERN = /^\^(?:[a-z0-9_]|\\\.){3,150}\$$/;

export interface RestoredSource {
  id: string;
  label: string;
  kind: 'bank' | 'wallet' | 'bnpl';
  package_pattern: string;
  enabled: 0;
  user_added: 1;
  bound_package: null;
}

/** Devuelve la fila saneada o null si no es aceptable. Úsala en el restore de notification_sources. */
export function sanitizeRestoredSource(r: unknown): RestoredSource | null {
  if (!isPlainRow(r)) return null;
  const { id, label, kind, package_pattern, user_added } = r;
  if (user_added !== 1) return null; // las predefinidas las siembra la app, nunca el respaldo
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  if (typeof label !== 'string' || label.length === 0 || label.length > 80) return null;
  if (kind !== 'bank' && kind !== 'wallet' && kind !== 'bnpl') return null;
  if (typeof package_pattern !== 'string' || !USER_PATTERN.test(package_pattern)) return null;
  return { id, label, kind, package_pattern, enabled: 0, user_added: 1, bound_package: null };
}