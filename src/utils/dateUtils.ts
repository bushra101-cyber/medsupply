const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidISODate(iso: unknown): iso is string {
  if (typeof iso !== 'string' || !ISO_DATE_RE.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    !Number.isNaN(dt.getTime()) &&
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const safeBase = isValidISODate(baseISO) ? baseISO : getTodayISO();
  const safeDays = Number.isFinite(days) ? Math.trunc(days) : 0;
  const [y, m, d] = safeBase.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + safeDays);
  return dt.toISOString().slice(0, 10);
}

export function diffDaysISO(fromISO: string, toISO: string): number | null {
  if (!isValidISODate(fromISO) || !isValidISODate(toISO)) return null;
  const [y1, m1, d1] = fromISO.split('-').map(Number);
  const [y2, m2, d2] = toISO.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / (1000 * 60 * 60 * 24));
}

export function formatShortDate(iso: string): string {
  if (!isValidISODate(iso)) return 'Invalid date';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatFullDate(iso: string): string {
  if (!isValidISODate(iso)) return 'Invalid date';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function pairKey(facilityId: string, medicineId: string): string {
  return `${facilityId}::${medicineId}`;
}
