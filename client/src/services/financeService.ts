import { api } from "./apiClient";
import type { FinanceItem } from "../types/finance";

type ApiResponse<T> = {
  success: boolean;
  data: T;
  message?: string;
};

export type FinancePayload = Omit<
  FinanceItem,
  "id" | "pendingSync" | "pendingDelete"
>;

export async function listFinances(): Promise<FinanceItem[]> {
  const response = await api.get<ApiResponse<FinanceItem[]>>("/finances");

  return response.data.data;
}

export async function createFinance(
  payload: FinancePayload,
): Promise<FinanceItem> {
  const response = await api.post<ApiResponse<FinanceItem>>(
    "/finances",
    payload,
  );

  return response.data.data;
}

export async function updateFinance(
  id: string,
  payload: FinancePayload,
): Promise<FinanceItem> {
  const response = await api.put<ApiResponse<FinanceItem>>(
    `/finances/${id}`,
    payload,
  );

  return response.data.data;
}

export async function deleteFinance(id: string): Promise<void> {
  await api.delete(`/finances/${id}`);
}
