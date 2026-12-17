import { z } from "zod";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isCalendarDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) {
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

export const financeSchema = z.object({
  title: z.string().trim().min(1, "Keterangan wajib diisi").max(150),
  amount: z
    .number()
    .positive("Nominal harus lebih dari 0")
    .max(9999999999999.99, "Nominal terlalu besar"),
  type: z.enum(["pemasukan", "pengeluaran"]),
  kategori: z.string().trim().min(1, "Kategori wajib diisi").max(100),
  date: z
    .string()
    .refine(
      isCalendarDate,
      "Format tanggal harus YYYY-MM-DD yang valid",
    ),
});

export type FinanceInput = z.infer<typeof financeSchema>;
