import type { Request, Response, NextFunction } from "express";

import { getPaymentStatusByUserId } from "./auth.service.js";

export async function requireActivePayment(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = res.locals.userId as number;
    const status = await getPaymentStatusByUserId(userId);

    if (!status.isPaid) {
      const message = status.paidUntil
        ? "Masa aktif paket AI sudah berakhir. Aktifkan kembali untuk memakai asisten AI."
        : "Fitur asisten AI belum aktif. Silakan aktivasi paket 1 bulan atau 1 tahun.";

      res.status(403).json({
        success: false,
        code: "PAYMENT_REQUIRED",
        message,
        data: status,
      });
      return;
    }

    next();
  } catch (error) {
    console.error("Payment check failed:", error);

    res.status(500).json({
      success: false,
      message: "Gagal memeriksa status langganan.",
    });
  }
}
