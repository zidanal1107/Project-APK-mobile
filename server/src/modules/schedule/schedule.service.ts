import type { ResultSetHeader, RowDataPacket } from "mysql2";

import { db } from "../../database/connection.js";
import type { ScheduleInput } from "./schedule.schema.js";

interface ScheduleRow extends RowDataPacket {
  id: number;
  name: string;
  start: string;
  end: string;
  class: string;
  dosen: string;
  ruangan: string;
  hari: string;
  jam_dibuat: string;
  type: "akademik" | "non-akademik";
}

export interface ScheduleDto {
  id: string;
  name: string;
  start: string;
  end: string;
  class: string;
  dosen: string;
  ruangan: string;
  hari: string;
  jamDibuat: string;
  type: "akademik" | "non-akademik";
}

function toTime(value: string): string {
  return value.length >= 5 ? value.slice(0, 5) : value;
}

function toJamDibuat(value: string): string {
  return value.length >= 16 ? value.slice(11, 16) : value;
}

export function toScheduleDto(row: ScheduleRow): ScheduleDto {
  return {
    id: String(row.id),
    name: row.name,
    start: toTime(row.start),
    end: toTime(row.end),
    class: row.class,
    dosen: row.dosen,
    ruangan: row.ruangan,
    hari: row.hari,
    jamDibuat: toJamDibuat(row.jam_dibuat),
    type: row.type,
  };
}

async function findSchedule(
  userId: number,
  id: number,
): Promise<ScheduleDto | null> {
  const [rows] = await db.execute<ScheduleRow[]>(
    `SELECT id, name, start, end, class, dosen, ruangan, hari,
            jam_dibuat, type
     FROM schedules WHERE id = ? AND user_id = ? LIMIT 1`,
    [id, userId],
  );

  const row = rows[0];

  return row ? toScheduleDto(row) : null;
}

export async function listSchedules(
  userId: number,
): Promise<ScheduleDto[]> {
  const [rows] = await db.execute<ScheduleRow[]>(
    `SELECT id, name, start, end, class, dosen, ruangan, hari,
            jam_dibuat, type
     FROM schedules WHERE user_id = ? ORDER BY id DESC`,
    [userId],
  );

  return rows.map(toScheduleDto);
}

export async function createSchedule(
  userId: number,
  data: ScheduleInput,
): Promise<ScheduleDto> {
  const [result] = await db.execute<ResultSetHeader>(
    `INSERT INTO schedules
      (user_id, name, start, end, class, dosen, ruangan, hari, type)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      data.name,
      data.start,
      data.end,
      data.class,
      data.dosen,
      data.ruangan,
      data.hari,
      data.type,
    ],
  );

  const created = await findSchedule(userId, result.insertId);

  if (!created) {
    throw new Error("CREATE_FAILED");
  }

  return created;
}

export async function updateSchedule(
  userId: number,
  id: number,
  data: ScheduleInput,
): Promise<ScheduleDto> {
  const [result] = await db.execute<ResultSetHeader>(
    `UPDATE schedules SET name = ?, start = ?, end = ?, class = ?,
       dosen = ?, ruangan = ?, hari = ?, type = ?
     WHERE id = ? AND user_id = ?`,
    [
      data.name,
      data.start,
      data.end,
      data.class,
      data.dosen,
      data.ruangan,
      data.hari,
      data.type,
      id,
      userId,
    ],
  );

  if (result.affectedRows === 0) {
    throw new Error("NOT_FOUND");
  }

  const updated = await findSchedule(userId, id);

  if (!updated) {
    throw new Error("NOT_FOUND");
  }

  return updated;
}

export async function deleteSchedule(
  userId: number,
  id: number,
): Promise<void> {
  const [result] = await db.execute<ResultSetHeader>(
    "DELETE FROM schedules WHERE id = ? AND user_id = ?",
    [id, userId],
  );

  if (result.affectedRows === 0) {
    throw new Error("NOT_FOUND");
  }
}
