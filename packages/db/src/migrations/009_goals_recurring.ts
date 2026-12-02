/**
 * Migración 009 — metas de ahorro y gastos fijos automáticos.
 *  - savings_goals: solo local (como receivables). "saved" es un apartado: no mueve saldos de cuentas.
 *  - recurring_expenses: auto_register=1 registra el gasto solo el día de cobro (una vez por mes,
 *    marcado en last_applied_month); account_id es la cuenta de la que sale (NULL = cuenta por defecto).
 */
export const MIGRATION_009_GOALS_RECURRING = /* sql */ `
CREATE TABLE savings_goals (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  target      INTEGER NOT NULL CHECK (target > 0),
  saved       INTEGER NOT NULL DEFAULT 0 CHECK (saved >= 0),
  due_date    TEXT,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  deleted_at  INTEGER
);
ALTER TABLE recurring_expenses ADD COLUMN auto_register INTEGER NOT NULL DEFAULT 0;
ALTER TABLE recurring_expenses ADD COLUMN last_applied_month TEXT;
ALTER TABLE recurring_expenses ADD COLUMN account_id TEXT;
`;