// Exact integer-cent arithmetic helpers to avoid IEEE-754 floating-point rounding errors.

export const toCents = (value) => Math.round(Number(value) * 100);

export const fromCents = (cents) => Number((cents / 100).toFixed(2));

export const formatMoney = (cents) => (cents / 100).toFixed(2);
