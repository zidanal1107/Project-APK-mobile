import {
  GRADE_LETTERS,
  GRADE_WEIGHT,
  type GradeItem,
  type GradeLetter,
} from "../types/grade";

function bobot(item: GradeItem): number {
  return GRADE_WEIGHT[item.grade] ?? 0;
}

export function totalSks(items: GradeItem[]): number {
  return items.reduce((total, item) => total + item.sks, 0);
}

export function sksSemester(items: GradeItem[], semester: string): number {
  return totalSks(items.filter((item) => item.semester === semester));
}

export function hitungIPS(items: GradeItem[], semester: string): number {
  const list = items.filter((item) => item.semester === semester);
  const sks = totalSks(list);

  if (sks === 0) return 0;

  return list.reduce((total, item) => total + item.sks * bobot(item), 0) / sks;
}

export function hitungIPK(items: GradeItem[]): number {
  const sks = totalSks(items);

  if (sks === 0) return 0;

  return items.reduce((total, item) => total + item.sks * bobot(item), 0) / sks;
}

export function formatNilai(value: number): string {
  return value.toFixed(2);
}

function gradeTerdekat(nilai: number): GradeLetter {
  return GRADE_LETTERS.reduce((best, current) =>
    Math.abs(GRADE_WEIGHT[current] - nilai) <
    Math.abs(GRADE_WEIGHT[best] - nilai)
      ? current
      : best,
  );
}

export interface HasilSimulasi {
  butuhBobot: number;
  gradeSaran: GradeLetter;
  bisaDicapai: boolean;
  ipkAkhir: number;
}

// Berapa rata-rata nilai yang dibutuhkan pada rencana SKS berikutnya
// supaya target IPK tercapai.
export function simulasiTarget(
  items: GradeItem[],
  target: number,
  rencanaSks: number,
): HasilSimulasi | null {
  if (!Number.isFinite(target) || !Number.isFinite(rencanaSks) || rencanaSks <= 0) {
    return null;
  }

  const sksSekarang = totalSks(items);
  const poinSekarang = items.reduce(
    (total, item) => total + item.sks * bobot(item),
    0,
  );

  const butuhBobot =
    (target * (sksSekarang + rencanaSks) - poinSekarang) / rencanaSks;

  const bisaDicapai = butuhBobot <= 4;
  const bobotDipakai = Math.max(0, Math.min(4, butuhBobot));

  return {
    butuhBobot: bobotDipakai,
    gradeSaran: gradeTerdekat(bobotDipakai),
    bisaDicapai,
    ipkAkhir:
      (poinSekarang + bobotDipakai * rencanaSks) /
      (sksSekarang + rencanaSks),
  };
}
