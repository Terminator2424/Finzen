/**
 * Migración 011 — lista de deseos e ingresos fijos (solo locales, como savings_goals).
 *  - income_sources: ingresos que se repiten (sueldo el día 15 y 30, arriendo recibido...). Alimentan el flujo de caja.
 *  - wishlist: cosas que quieres comprar, con prioridad 1 (alta) a 3 (baja).
 */
export const MIGRATION_011_WISHLIST_INCOME = /* sql */ `
CREATE TABLE income_sources (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  amount       INTEGER NOT NULL CHECK (amount > 0),
  day_of_month INTEGER NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
  is_active    INTEGER NOT NULL DEFAULT 1,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  deleted_at   INTEGER
);
CREATE TABLE wishlist (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  price       INTEGER NOT NULL CHECK (price > 0),
  priority    INTEGER NOT NULL DEFAULT 2 CHECK (priority BETWEEN 1 AND 3),
  bought_at   INTEGER,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  deleted_at  INTEGER
);
`;