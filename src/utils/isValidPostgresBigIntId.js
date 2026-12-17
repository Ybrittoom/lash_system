const MAX_POSTGRES_BIGINT = 9223372036854775807n;

/**
 * Valida se um valor é uma string representando um inteiro positivo
 * dentro do limite máximo de BIGINT do PostgreSQL (2^63 - 1).
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidPostgresBigIntId(value) {
  return (
    typeof value === "string" &&
    /^[1-9]\d*$/.test(value) &&
    BigInt(value) <= MAX_POSTGRES_BIGINT
  );
}