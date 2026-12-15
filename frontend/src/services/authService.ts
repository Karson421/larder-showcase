import { buildApiUrl } from '../config/api';

export interface GoogleLoginResult {
  userId: string;
  token: string;
  googleIdentifier?: string | null;
  email: string;
  name?: string | null;
  picture?: string | null;
  isNewUser: boolean;
}

interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  errors?: string[] | null;
  data?: T;
}

interface GoogleLoginPayload {
  idToken: string;
}

export async function loginWithGoogle(idToken: string): Promise<GoogleLoginResult> {
  const body: GoogleLoginPayload = { idToken };
  const response = await fetch(buildApiUrl('/api/auth/google'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let message = 'Failed to sign in with Google.';
    try {
      const error = await response.json();
      if (typeof error?.error === 'string') {
        message = error.error;
      }
    } catch {
      // Ignore JSON parse errors and use default message
    }
    throw new Error(message);
  }

  const payload = (await response.json()) as ApiResponse<GoogleLoginResult> | GoogleLoginResult;
  if (payload && typeof payload === 'object' && 'data' in payload) {
    if (payload.success === false) {
      throw new Error(payload.message ?? 'Failed to sign in with Google.');
    }
    if (!payload.data) {
      throw new Error(payload.message ?? 'Failed to sign in with Google.');
    }
    return payload.data;
  }
  return payload as GoogleLoginResult;
}
