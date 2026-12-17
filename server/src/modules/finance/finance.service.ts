import type { ResultSetHeader, RowDataPacket } from "mysql2";

import { db } from "../../database/connection.js";
import type { FinanceInput } from "./finance.schema.js";

interface FinanceRow extends RowDataPacket {
  id: number;
  title: string;
  amount: string | number;
  type: "pemasukan" | "pengeluaran";
  kategori: string;
  date: string;
}

export interface FinanceDto {
  id: string;
  title: string;
  amount: number;
  type: "pemasukan" | "pengeluaran";
  kategori: string;
  date: string;
}

export function toFinanceDto(row: FinanceRow): FinanceDto {
  return {
    id: String(row.id),
    title: row.title,
    amount: Number(row.amount),
    type: row.type,
    kategori: row.kategori,
    date: row.date.slice(0, 10),
  };
}

async function findFinance(
  userId: number,
  id: number,
): Promise<FinanceDto | null> {
  const [rows] = await db.execute<FinanceRow[]>(
    `SELECT id, title, amount, type, kategori, date
     FROM finances WHERE id = ? AND user_id = ? LIMIT 1`,
    [id, userId],
  );

  const row = rows[0];

  return row ? toFinanceDto(row) : null;
}

export async function listFinances(
  userId: number,
): Promise<FinanceDto[]> {
  const [rows] = await db.execute<FinanceRow[]>(
    `SELECT id, title, amount, type, kategori, date
     FROM finances WHERE user_id = ? ORDER BY id DESC`,
    [userId],
  );

  return rows.map(toFinanceDto);
}

export async function createFinance(
  userId: number,
  data: FinanceInput,
): Promise<FinanceDto> {
  const [result] = await db.execute<ResultSetHeader>(
    `INSERT INTO finances (user_id, title, amount, type, kategori, date)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      userId,
      data.title,
      data.amount,
      data.type,
      data.kategori,
      data.date,
    ],
  );

  const created = await findFinance(userId, result.insertId);

  if (!created) {
    throw new Error("CREATE_FAILED");
  }

  return created;
}

export async function updateFinance(
  userId: number,
  id: number,
  data: FinanceInput,
): Promise<FinanceDto> {
  const [result] = await db.execute<ResultSetHeader>(
    `UPDATE finances SET title = ?, amount = ?, type = ?, kategori = ?,
       date = ?
     WHERE id = ? AND user_id = ?`,
    [
      data.title,
      data.amount,
      data.type,
      data.kategori,
      data.date,
      id,
      userId,
    ],
  );

  if (result.affectedRows === 0) {
    throw new Error("NOT_FOUND");
  }

  const updated = await findFinance(userId, id);

  if (!updated) {
    throw new Error("NOT_FOUND");
  }

  return updated;
}

export async function deleteFinance(
  userId: number,
  id: number,
): Promise<void> {
  const [result] = await db.execute<ResultSetHeader>(
    "DELETE FROM finances WHERE id = ? AND user_id = ?",
    [id, userId],
  );

  if (result.affectedRows === 0) {
    throw new Error("NOT_FOUND");
  }
}
