export const DEFAULT_AI_SERVICE_URL = 'http://localhost:5000';
export const DEFAULT_AI_AGENT_TIMEOUT_MS = 15_000;
export const DEFAULT_AI_OCR_TIMEOUT_MS = 90_000;

/**
 * Chuẩn hóa URL gọi sang phân hệ AI Service (`/api/v1/ai/...`), tránh lặp hoặc thiếu tiền tố
 * dù `AI_SERVICE_URL` được khai báo là `http://localhost:5000`, `.../api/v1` hay `.../api/v1/ai`.
 */
export function resolveAiServiceEndpoint(
  baseUrl: string | undefined,
  pathFromAiRoot: string,
): string {
  const cleanBase = (baseUrl?.trim() || DEFAULT_AI_SERVICE_URL).replace(
    /\/+$/,
    '',
  );
  const cleanPath = pathFromAiRoot.startsWith('/')
    ? pathFromAiRoot
    : `/${pathFromAiRoot}`;

  if (cleanBase.endsWith(cleanPath)) {
    return cleanBase;
  }
  if (cleanBase.endsWith('/api/v1/ai')) {
    return `${cleanBase}${cleanPath}`;
  }
  if (cleanBase.endsWith('/api/v1')) {
    return `${cleanBase}/ai${cleanPath}`;
  }
  return `${cleanBase}/api/v1/ai${cleanPath}`;
}
