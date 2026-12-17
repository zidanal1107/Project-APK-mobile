import axios from "axios";

import { getToken } from "./authService";
import { API_BASE_URL } from "./apiConfig";

// Client untuk endpoint yang butuh login. Token diambil dari storage
// setiap request supaya selalu sinkron dengan sesi terakhir.
export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(async (config) => {
  const token = await getToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});
