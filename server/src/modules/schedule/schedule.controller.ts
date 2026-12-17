import type { Request, Response } from "express";

import { scheduleSchema } from "./schedule.schema.js";
import {
  createSchedule,
  deleteSchedule,
  listSchedules,
  updateSchedule,
} from "./schedule.service.js";

function parseId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const id = Number(raw);

  return Number.isInteger(id) && id > 0 ? id : null;
}

function currentUserId(res: Response): number {
  return res.locals.userId as number;
}

function serverError(res: Response, error: unknown, label: string): void {
  console.error(`${label} error:`, error);

  res.status(500).json({
    success: false,
    message: "Terjadi kesalahan pada server.",
  });
}

export async function getSchedules(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const schedules = await listSchedules(currentUserId(res));

    res.status(200).json({ success: true, data: schedules });
  } catch (error) {
    serverError(res, error, "List schedules");
  }
}

export async function postSchedule(
  req: Request,
  res: Response,
): Promise<void> {
  const validation = scheduleSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Data jadwal tidak valid.",
      errors: validation.error.issues.map((issue) => issue.message),
    });
    return;
  }

  try {
    const created = await createSchedule(
      currentUserId(res),
      validation.data,
    );

    res.status(201).json({ success: true, data: created });
  } catch (error) {
    serverError(res, error, "Create schedule");
  }
}

export async function putSchedule(
  req: Request,
  res: Response,
): Promise<void> {
  const id = parseId(req.params.id);

  if (id === null) {
    res.status(400).json({
      success: false,
      message: "ID jadwal tidak valid.",
    });
    return;
  }

  const validation = scheduleSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Data jadwal tidak valid.",
      errors: validation.error.issues.map((issue) => issue.message),
    });
    return;
  }

  try {
    const updated = await updateSchedule(
      currentUserId(res),
      id,
      validation.data,
    );

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      res.status(404).json({
        success: false,
        message: "Jadwal tidak ditemukan.",
      });
      return;
    }

    serverError(res, error, "Update schedule");
  }
}

export async function removeSchedule(
  req: Request,
  res: Response,
): Promise<void> {
  const id = parseId(req.params.id);

  if (id === null) {
    res.status(400).json({
      success: false,
      message: "ID jadwal tidak valid.",
    });
    return;
  }

  try {
    await deleteSchedule(currentUserId(res), id);

    res.status(200).json({
      success: true,
      message: "Jadwal dihapus.",
    });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      res.status(404).json({
        success: false,
        message: "Jadwal tidak ditemukan.",
      });
      return;
    }

    serverError(res, error, "Delete schedule");
  }
}
