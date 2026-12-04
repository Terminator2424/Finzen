import type { IconName } from '../components/ui';
import type { AccountKind } from '../services/repo';

/** Icono de linea para una categoria. */
export function categoryIcon(id: string | null | undefined, type: 'expense' | 'income' = 'expense'): IconName {
  const k = id ?? '';
  if (k.startsWith('cat_comida')) return 'restaurant-outline';
  if (k === 'cat_transporte') return 'bus-outline';
  if (k === 'cat_vivienda') return 'home-outline';
  if (k === 'cat_servicios') return 'flash-outline';
  if (k === 'cat_entretenimiento') return 'film-outline';
  if (k === 'cat_salud') return 'medkit-outline';
  if (k === 'cat_educacion') return 'school-outline';
  if (k === 'cat_compras') return 'bag-outline';
  if (k === 'cat_deudas') return 'card-outline';
  if (k === 'cat_transferencia' || k === 'cat_transferencia_in') return 'swap-horizontal-outline';
  if (k === 'cat_cobro') return 'cash-outline';
  if (k.startsWith('cat_ingreso')) return 'arrow-down-circle-outline';
  return type === 'income' ? 'arrow-down-circle-outline' : 'ellipsis-horizontal-circle-outline';
}

export const ACCOUNT_ICON: Record<AccountKind, IconName> = {
  savings: 'wallet-outline',
  checking: 'business-outline',
  cash: 'cash-outline',
  wallet: 'phone-portrait-outline',
  investment: 'trending-up-outline',
};