import type { AxiosRequestConfig, AxiosResponse } from "axios";
import { api } from "./api";

interface CacheEntry {
  expiresAt: number;
  value: unknown;
}

const cache = new Map<string, CacheEntry>();
const pending = new Map<string, Promise<unknown>>();
const versions = new Map<string, number>();

const cacheKey = (url: string, config?: AxiosRequestConfig) => {
  const identity = localStorage.getItem("token") ?? "anonymous";
  const params = JSON.stringify(config?.params ?? {});
  return `${identity}:${url}:${params}`;
};

export const getCachedApi = <T>(
  url: string,
  config?: AxiosRequestConfig,
  staleTimeMs = 30_000
): Promise<AxiosResponse<T>> => {
  const key = cacheKey(url, config);
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve(cached.value as AxiosResponse<T>);
  }

  const existingRequest = pending.get(key);
  if (existingRequest) {
    return existingRequest as Promise<AxiosResponse<T>>;
  }

  const version = versions.get(key) ?? 0;
  let request: Promise<AxiosResponse<T>>;
  request = api.get<T>(url, config).then((response) => {
    if (
      localStorage.getItem("token") &&
      (versions.get(key) ?? 0) === version
    ) {
      cache.set(key, { expiresAt: Date.now() + staleTimeMs, value: response });
    }
    return response;
  }).finally(() => {
    if (pending.get(key) === request) pending.delete(key);
  });

  pending.set(key, request);
  return request;
};

export const invalidateApiCache = (urlPrefix?: string) => {
  const keys = new Set([...cache.keys(), ...pending.keys()]);
  for (const key of keys) {
    if (!urlPrefix || key.includes(`:${urlPrefix}:`)) {
      versions.set(key, (versions.get(key) ?? 0) + 1);
      cache.delete(key);
      pending.delete(key);
    }
  }
};
