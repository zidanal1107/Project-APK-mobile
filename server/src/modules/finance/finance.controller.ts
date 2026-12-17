import type { Request, Response } from "express";

import { financeSchema } from "./finance.schema.js";
import {
  createFinance,
  deleteFinance,
  listFinances,
  updateFinance,
} from "./finance.service.js";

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

export async function getFinances(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const finances = await listFinances(currentUserId(res));

    res.status(200).json({ success: true, data: finances });
  } catch (error) {
    serverError(res, error, "List finances");
  }
}

export async function postFinance(
  req: Request,
  res: Response,
): Promise<void> {
  const validation = financeSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Data transaksi tidak valid.",
      errors: validation.error.issues.map((issue) => issue.message),
    });
    return;
  }

  try {
    const created = await createFinance(
      currentUserId(res),
      validation.data,
    );

    res.status(201).json({ success: true, data: created });
  } catch (error) {
    serverError(res, error, "Create finance");
  }
}

export async function putFinance(
  req: Request,
  res: Response,
): Promise<void> {
  const id = parseId(req.params.id);

  if (id === null) {
    res.status(400).json({
      success: false,
      message: "ID transaksi tidak valid.",
    });
    return;
  }

  const validation = financeSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Data transaksi tidak valid.",
      errors: validation.error.issues.map((issue) => issue.message),
    });
    return;
  }

  try {
    const updated = await updateFinance(
      currentUserId(res),
      id,
      validation.data,
    );

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      res.status(404).json({
        success: false,
        message: "Transaksi tidak ditemukan.",
      });
      return;
    }

    serverError(res, error, "Update finance");
  }
}

export async function removeFinance(
  req: Request,
  res: Response,
): Promise<void> {
  const id = parseId(req.params.id);

  if (id === null) {
    res.status(400).json({
      success: false,
      message: "ID transaksi tidak valid.",
    });
    return;
  }

  try {
    await deleteFinance(currentUserId(res), id);

    res.status(200).json({
      success: true,
      message: "Transaksi dihapus.",
    });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      res.status(404).json({
        success: false,
        message: "Transaksi tidak ditemukan.",
      });
      return;
    }

    serverError(res, error, "Delete finance");
  }
}
