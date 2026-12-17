const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Pakai tanggal lokal, bukan toISOString() yang bisa bergeser karena UTC.
export function toISODate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function isISODate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }

  const parts = value.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// Data lama berformat "17 Des" tetap ditampilkan apa adanya.
export function formatDisplayDate(value: string): string {
  if (!isISODate(value)) {
    return value;
  }

  const parts = value.split("-");
  const month = Number(parts[1]);
  const day = parts[2];

  return `${day} ${MONTH_NAMES[month - 1]}`;
}
