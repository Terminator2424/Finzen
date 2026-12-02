/** Migración 010 — una meta de ahorro puede vivir en una cuenta real (aportar mueve plata entre cuentas). */
export const MIGRATION_010_GOAL_ACCOUNT = /* sql */ `
ALTER TABLE savings_goals ADD COLUMN account_id TEXT;
`;