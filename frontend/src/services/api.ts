import axios, { AxiosError } from 'axios';
import type { ApiEnvelope } from '../types/hrms';

let inMemoryToken: string | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorizedCallback = handler;
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  if (inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401 && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    return Promise.reject(error);
  }
);

export function extractApiError(err: unknown, fallback = 'Request failed. Please verify inputs and try again.'): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) {
      return 'Backend server unreachable. Ensure the Java Spring Boot API and MySQL 8 database are running on port 8080.';
    }
    const payload = err.response.data as ApiEnvelope<Record<string, string>> | undefined;
    if (payload?.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
      const fieldMessages = Object.entries(payload.data)
        .map(([k, v]) => `${k}: ${v}`)
        .join('; ');
      if (fieldMessages) return fieldMessages;
    }
    if (payload?.message) return payload.message;
    if (err.response.status === 403) return 'Access denied: your role does not permit this operation.';
  }
  return fallback;
}

export async function downloadAuthenticatedBlob(path: string, filename: string) {
  const response = await apiClient.get(path, { responseType: 'blob' });
  const blobUrl = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(blobUrl);
}
