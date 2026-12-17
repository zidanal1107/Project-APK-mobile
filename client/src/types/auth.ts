export type PaymentPlan = "1_bulan" | "1_tahun";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  isPaid: boolean;
  paymentPlan: PaymentPlan | null;
  paidUntil: string | null;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data: {
    user: AuthUser;
    token: string;
  };
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}