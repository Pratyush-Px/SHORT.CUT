export interface UrlRecord {
  shortCode: string;
  shortUrl: string;
  originalUrl: string;
  createdAt: string;
  expiresAt: string | null;
  deleteToken?: string; // Stored locally if created by this browser
}

export interface CreateUrlRequest {
  url: string;
  customAlias?: string;
  expiresInDays?: number;
}

export interface CreateUrlResponse {
  shortCode: string;
  shortUrl: string;
  originalUrl: string;
  createdAt: string;
  expiresAt: string | null;
  deleteToken?: string;
}

export interface UrlStats {
  shortCode: string;
  originalUrl: string;
  clickCount: number;
  createdAt: string;
  expiresAt: string | null;
}

export interface ApiError {
  error: string;
}
