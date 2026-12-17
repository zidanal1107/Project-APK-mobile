import { getToken } from "./authService";
import { API_BASE_URL } from "./apiConfig";

// Satu sumber URL API untuk semua service (auth, chat, jadwal, keuangan).
const CHAT_ENDPOINT = `${API_BASE_URL}/chat`;

// =====================================
// TYPES
// =====================================

export type ChatHistoryItem = {
  role: "user" | "model";
  text: string;
};

type ChatResponse = {
  success: boolean;
  data?: {
    message: string;
  };
  message?: string;
  code?: string;
};

// Dilempar saat server menolak akses AI karena langganan tidak aktif.
export class PaymentRequiredError extends Error {
  readonly code = "PAYMENT_REQUIRED";

  constructor(message: string) {
    super(message);
    this.name = "PaymentRequiredError";
  }
}

// =====================================
// SEND CHAT MESSAGE
// =====================================

export async function sendChatMessage(
  message: string,
  history: ChatHistoryItem[] = [],
): Promise<string> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    const token = await getToken();

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let response: Response;
    try {
      response = await fetch(CHAT_ENDPOINT, {
        method: "POST",
        headers,
        body: JSON.stringify({
          message,
          history,
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    const result: ChatResponse = await response.json();

    if (!response.ok) {
      if (
        response.status === 403 &&
        result.code === "PAYMENT_REQUIRED"
      ) {
        throw new PaymentRequiredError(
          result.message ||
            "Akses AI belum aktif. Aktifkan paket 1 bulan atau 1 tahun.",
        );
      }

      if (response.status === 401) {
        throw new Error(
          "Sesi login sudah berakhir. Silakan login kembali.",
        );
      }

      throw new Error(
        result.message ||
          `HTTP Error: ${response.status}`,
      );
    }

    if (!result.success || !result.data?.message) {
      throw new Error(
        result.message || "Respons AI tidak valid.",
      );
    }

    return result.data.message;
  } catch (error) {
    console.error("Chat Service Error:", error);

    if (error instanceof PaymentRequiredError) {
      throw error;
    }

    if (error instanceof Error) {
      if (error.name === "AbortError") {
        throw new Error(
          "Server AI terlalu lama merespons (timeout 30 detik).",
        );
      }

      if (
        error.message === "Network request failed" ||
        error.message === "Failed to fetch"
      ) {
        throw new Error(
          `Tidak dapat terhubung ke ${CHAT_ENDPOINT}. Pastikan server berjalan dan perangkat berada di jaringan yang sama.`,
        );
      }

      throw error;
    }

    throw new Error(
      "Tidak dapat terhubung ke server.",
    );
  }
}
