import axios, { type AxiosError } from 'axios';

let memoryToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setApiToken(token: string | null): void {
  memoryToken = token;
}

export function setUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

const rawApiBase = import.meta.env.VITE_API_BASE_URL?.trim();
const apiBaseUrl = rawApiBase
  ? rawApiBase.replace(/\/+$/, '').endsWith('/api')
    ? rawApiBase.replace(/\/+$/, '')
    : `${rawApiBase.replace(/\/+$/, '')}/api`
  : '/api';

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  if (memoryToken) {
    config.headers.Authorization = `Bearer ${memoryToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const url = error.config?.url ?? '';
    const isAuthCredentialEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/admin/login') ||
      url.includes('/auth/admin/claim');

    if (error.response?.status === 401 && !isAuthCredentialEndpoint && memoryToken) {
      unauthorizedHandler?.();
    }
    return Promise.reject(error);
  },
);

function extractStringError(value: unknown): string | null {
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj.message === 'string' && obj.message.trim().length > 0) {
      return obj.message.trim();
    }
    if (typeof obj.error === 'string' && obj.error.trim().length > 0) {
      return obj.error.trim();
    }
    if (obj.error && typeof obj.error === 'object') {
      const nested = extractStringError(obj.error);
      if (nested) return nested;
    }
  }
  return null;
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<unknown>;
    const status = axiosErr.response?.status;
    const extracted = extractStringError(axiosErr.response?.data);

    if (extracted) {
      if (status === 404 && /NOT_FOUND|page could not be found/i.test(extracted)) {
        return 'Backend API endpoint not found (404). Make sure the backend server and database are deployed and connected.';
      }
      return extracted;
    }

    if (status === 404 || status === 405) {
      return `Backend API is unreachable (${status}). Deploy your Express server with a cloud database or set VITE_API_BASE_URL.`;
    }

    if (typeof axiosErr.message === 'string' && axiosErr.message.trim().length > 0) {
      return axiosErr.message;
    }
    return fallback;
  }

  if (error instanceof Error && typeof error.message === 'string' && error.message.trim().length > 0) {
    return error.message;
  }

  return extractStringError(error) ?? fallback;
}