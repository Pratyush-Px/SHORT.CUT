import type { CreateUrlRequest, CreateUrlResponse, UrlStats, ApiError } from '../types';

/**
 * Thrown whenever the server responds with a non-2xx status.
 * Carries the actual HTTP status code so callers can branch on it.
 * Distinguished from a true network failure (TypeError from fetch) by instanceof.
 */
export class HttpError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    // Maintains proper prototype chain in transpiled ES5 targets
    Object.setPrototypeOf(this, HttpError.prototype);
  }
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorMessage = `HTTP error! status: ${response.status}`;
    try {
      const errorData: ApiError = await response.json();
      if (errorData && errorData.error) {
        errorMessage = errorData.error;
      }
    } catch {
      // Fallback for non-JSON responses
      if (response.status === 429) {
        errorMessage = 'Too many requests. Please wait a minute before shortening more URLs.';
      } else if (response.status === 404) {
        errorMessage = 'The requested short URL was not found.';
      }
    }
    
    throw new HttpError(errorMessage, response.status);
  }
  
  if (response.status === 204) {
    return undefined as unknown as T;
  }
  
  return response.json() as Promise<T>;
}

export async function createShortUrl(data: CreateUrlRequest): Promise<CreateUrlResponse> {
  // Omit customAlias and expiresInDays if not provided or empty
  const body: Record<string, any> = { url: data.url };
  if (data.customAlias && data.customAlias.trim()) {
    body.customAlias = data.customAlias.trim();
  }
  if (data.expiresInDays !== undefined && data.expiresInDays !== null) {
    body.expiresInDays = data.expiresInDays;
  }

  const response = await fetch(`${API_BASE_URL}/api/urls`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  
  return handleResponse<CreateUrlResponse>(response);
}

export async function getUrlStats(shortCode: string): Promise<UrlStats> {
  const response = await fetch(`${API_BASE_URL}/api/urls/${shortCode}/stats`);
  return handleResponse<UrlStats>(response);
}

export async function deleteShortUrl(shortCode: string, deleteToken: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/urls/${shortCode}`, {
    method: 'DELETE',
    headers: {
      'x-delete-token': deleteToken,
    },
  });
  
  return handleResponse<void>(response);
}
