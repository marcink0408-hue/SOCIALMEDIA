function groupThousands(n: number): string {
  return Math.abs(n)
    .toLocaleString('pl-PL', { useGrouping: true, maximumFractionDigits: 0 })
    .replace(/\u202f/g, ' ')
    .replace(/\u00a0/g, ' ');
}

export function formatPln(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  const intPart = groupThousands(Math.floor(abs));
  const decPart = Number.isInteger(rounded) ? '' : `,${abs.toFixed(2).split('.')[1]}`;
  return `${sign}${intPart} zł${decPart}`;
}

export function formatPlnWhole(value: number): string {
  const abs = Math.abs(value);
  const intPart = groupThousands(Math.round(abs));
  const sign = value < 0 ? '-' : '';
  return `${sign}${intPart} zł`;
}

export function formatYears(count: number): string {
  if (count === 1) return 'rok';
  if (count >= 2 && count <= 4) return 'lata';
  return 'lat';
}

export function formatZloty(count: number): string {
  const n = Math.abs(Math.round(count)) % 100;
  if (n >= 5 && n <= 19) return 'złotych';
  const last = n % 10;
  if (last === 1) return 'złoty';
  if (last >= 2 && last <= 4) return 'złote';
  return 'złotych';
}

export function formatValue(value: number, unit: 'zł' | 'rok' | 'lat'): string {
  if (unit === 'zł') {
    return formatPlnWhole(value);
  }
  return formatYears(value);
}
