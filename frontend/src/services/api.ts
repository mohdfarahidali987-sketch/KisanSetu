import axios, { type InternalAxiosRequestConfig } from "axios";

const baseURL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

export const api = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json",
  },
});

type TimedRequestConfig = InternalAxiosRequestConfig & {
  requestStartedAt?: number;
};

const recordRequestDuration = (config?: InternalAxiosRequestConfig) => {
  if (!import.meta.env.DEV || !config) return;
  const timedConfig = config as TimedRequestConfig;
  if (timedConfig.requestStartedAt === undefined) return;

  const durationMs = Math.round(performance.now() - timedConfig.requestStartedAt);
  const method = (timedConfig.method ?? "GET").toUpperCase();
  const path = (timedConfig.url ?? "").split("?")[0];
  console.debug(`[api] ${method} ${path} ${durationMs}ms`);
};

api.interceptors.request.use((config) => {
  if (import.meta.env.DEV) {
    (config as TimedRequestConfig).requestStartedAt = performance.now();
  }
  const token = localStorage.getItem("token");
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    recordRequestDuration(response.config);
    return response;
  },
  (error: unknown) => {
    if (axios.isAxiosError(error)) recordRequestDuration(error.config);
    return Promise.reject(error);
  }
);
