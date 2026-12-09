export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest(path, options = {}) {
  const response = await fetch(`/api/${path.replace(/^\/+/, '')}`, {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new ApiError(payload.error || 'The request could not be completed.', response.status, payload.code);
    if (error.code === 'CONTEXT_REQUIRED' && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mulanacious:profile-lock-required'));
    }
    throw error;
  }
  return payload;
}
