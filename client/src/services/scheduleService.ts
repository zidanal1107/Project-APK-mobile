import { api } from "./apiClient";
import type { ScheduleItem } from "../types/schedule";

type ApiResponse<T> = {
  success: boolean;
  data: T;
  message?: string;
};

export type SchedulePayload = Omit<
  ScheduleItem,
  "id" | "jamDibuat" | "pendingSync" | "pendingDelete"
>;

export async function listSchedules(): Promise<ScheduleItem[]> {
  const response = await api.get<ApiResponse<ScheduleItem[]>>("/schedules");

  return response.data.data;
}

export async function createSchedule(
  payload: SchedulePayload,
): Promise<ScheduleItem> {
  const response = await api.post<ApiResponse<ScheduleItem>>(
    "/schedules",
    payload,
  );

  return response.data.data;
}

export async function updateSchedule(
  id: string,
  payload: SchedulePayload,
): Promise<ScheduleItem> {
  const response = await api.put<ApiResponse<ScheduleItem>>(
    `/schedules/${id}`,
    payload,
  );

  return response.data.data;
}

export async function deleteSchedule(id: string): Promise<void> {
  await api.delete(`/schedules/${id}`);
}
