export type GradeLetter =
  | "A"
  | "A-"
  | "B+"
  | "B"
  | "B-"
  | "C+"
  | "C"
  | "D"
  | "E";

export const GRADE_WEIGHT: Record<GradeLetter, number> = {
  A: 4,
  "A-": 3.7,
  "B+": 3.3,
  B: 3,
  "B-": 2.7,
  "C+": 2.3,
  C: 2,
  D: 1,
  E: 0,
};

export const GRADE_LETTERS = Object.keys(GRADE_WEIGHT) as GradeLetter[];

export interface GradeItem {
  id: string;
  semester: string;
  kode: string;
  nama: string;
  sks: number;
  grade: GradeLetter;
}
