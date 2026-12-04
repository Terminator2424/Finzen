/** Tope de digitos de un monto (13 -> hasta 9.999.999.999.999): evita desbordes y numeros imprecisos. */
const MAX_DIGITS = 13;

/** Pone puntos de miles a una cadena de digitos: "1250000" -> "1.250.000" (sin regex, sin backtracking). */
function dots(digits: string): string {
  let out = '';
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += '.';
    out += digits[i];
  }
  return out;
}

/** Formatea pesos: 1250000 -> "$1.250.000" (a mano: no depende de Intl en Hermes). */
export function formatCOP(n: number): string {
  const sign = n < 0 ? '-' : '';
  return `${sign}$${dots(Math.abs(Math.round(n)).toString())}`;
}

/** Deja solo digitos y devuelve el numero (0 si esta vacio). */
export function parseDigits(s: string): number {
  const d = s.replace(/\D/g, '').slice(0, MAX_DIGITS);
  return d ? Number(d) : 0;
}

/** Texto de un input monetario mientras se escribe: "1250000" -> "1.250.000". */
export function groupDigits(s: string): string {
  return dots(s.replace(/\D/g, '').slice(0, MAX_DIGITS));
}