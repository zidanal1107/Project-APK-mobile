import { z } from "zod";

const HARI = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
] as const;

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const scheduleSchema = z
  .object({
    name: z.string().trim().min(1, "Nama wajib diisi").max(150),
    hari: z.enum(HARI),
    start: z
      .string()
      .regex(TIME_PATTERN, "Format jam mulai harus HH:mm"),
    end: z
      .string()
      .regex(TIME_PATTERN, "Format jam selesai harus HH:mm"),
    class: z.string().max(100).default(""),
    dosen: z.string().max(150).default(""),
    ruangan: z
      .string()
      .trim()
      .min(1, "Ruangan wajib diisi")
      .max(100),
    type: z.enum(["akademik", "non-akademik"]),
  })
  .refine((value) => value.start < value.end, {
    message: "Jam selesai harus setelah jam mulai",
    path: ["end"],
  });

export type ScheduleInput = z.infer<typeof scheduleSchema>;
