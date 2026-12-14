/**
 * Integer-paise monetary helpers to avoid floating-point arithmetic errors.
 */
export function toPaise(rupees: number | string): number {
  const num = typeof rupees === 'string' ? parseFloat(rupees) : rupees;
  if (Number.isNaN(num)) return 0;
  return Math.round(num * 100);
}

export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

export function addMoney(a: number, b: number): number {
  return fromPaise(toPaise(a) + toPaise(b));
}

export function subtractMoney(a: number, b: number): number {
  return fromPaise(toPaise(a) - toPaise(b));
}

export function sumMoney(values: number[]): number {
  const totalPaise = values.reduce((acc, v) => acc + toPaise(v), 0);
  return fromPaise(totalPaise);
}

export function formatINR(amount: number): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `₹${formatted}`;
}
