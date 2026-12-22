// Contract between the /download page and the download API. Pure types
// and constants: safe to import from browser code.

export const DOWNLOAD_CLAIM_PATH = '/api/downloads';
export const DOWNLOAD_RESEND_PATH = '/api/downloads/resend';
export const DOWNLOAD_FILE_PATH = '/api/downloads/file';

export interface DownloadTokenRequest {
  /** Raw token from the download link's URL fragment. */
  token: string;
}

export type DownloadClaimResponse =
  /** `url` is a single-use ticket valid for a couple of minutes. */
  | { ok: true; url: string; label: string; remaining: number }
  | { ok: false; error: 'invalid' | 'expired' | 'used_up' | 'unavailable' | 'rate_limited' | 'server' };

export type DownloadResendResponse =
  /** `email` is masked, e.g. a***@example.com. */
  | { ok: true; email: string }
  | { ok: false; error: 'invalid' | 'unavailable' | 'too_soon' | 'limit' | 'rate_limited' | 'server' };
