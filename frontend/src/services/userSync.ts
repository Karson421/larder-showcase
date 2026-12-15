import { buildApiUrl } from '../config/api';
import { setSession } from './session';

export interface ClerkIdentity {
  clerkUserId: string;
  email?: string | null;
  name?: string | null;
  token?: string | null;
}

export interface ProfilePayload {
  name: string;
  email: string;
  heightCm?: number;
  weightKg?: number;
  dailyCalorieTarget?: number;
  dietPreference?: string;
  allergies?: string[];
  googleIdentifier?: string;
  token?: string | null;
}

export interface SyncUserResult {
  userId?: string; // backend Guid string
  email?: string;
  name?: string;
  created?: boolean;
  isNewUser?: boolean;
}

export interface SyncClerkUserOptions {
  createIfMissing?: boolean;
}

const GUID_REGEX = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;

function isGuid(value?: string | null): boolean {
  if (!value) return false;
  return GUID_REGEX.test(value);
}

async function getByClerkId(clerkUserId: string, token?: string | null): Promise<SyncUserResult | null> {
  const url = buildApiUrl(`/api/users/by-google/${encodeURIComponent(clerkUserId)}`);
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (res.status === 404) return null;
  if (res.status === 401 || res.status === 403) return null; // treat unauthorized as not found/accessible
  if (!res.ok) return null; // handle other errors silently

  const data = await res.json().catch(() => ({}));
  const user = (data?.data ?? data) as { id?: string; email?: string; name?: string };
  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    created: false,
    isNewUser: false,
  };
}

async function createUser(payload: ClerkIdentity): Promise<SyncUserResult> {
  const url = buildApiUrl('/api/users');
  const body = {
    email: payload.email || 'demo@example.com',
    name: payload.name ?? undefined,
    googleIdentifier: payload.clerkUserId, // reuse existing column to store Clerk ID
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(payload.token ? { Authorization: `Bearer ${payload.token}` } : {}),
    },
    body: JSON.stringify(body),
  });

  if (res.status === 401 || res.status === 403) {
    // backend protected; fall back to clerk id only so app can proceed
    return {
      userId: payload.clerkUserId,
      email: payload.email ?? undefined,
      name: payload.name ?? undefined,
      created: false,
    };
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Create user failed: ${text || `HTTP ${res.status}`}`);
  }

  const data = await res.json().catch(() => ({}));
  const user = (data?.data ?? data) as { id?: string; email?: string; name?: string };
  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    created: true,
    isNewUser: true,
  };
}

async function createUserFromProfile(payload: ProfilePayload): Promise<SyncUserResult> {
  const url = buildApiUrl('/api/users');
  const body = {
    email: payload.email || 'demo@example.com',
    name: payload.name ?? undefined,
    googleIdentifier: payload.googleIdentifier ?? undefined,
    heightCm: payload.heightCm ?? null,
    weightKg: payload.weightKg ?? null,
    dailyCalorieTarget: payload.dailyCalorieTarget ?? null,
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(payload.token ? { Authorization: `Bearer ${payload.token}` } : {}),
    },
    body: JSON.stringify(body),
  });

  if (res.status === 401 || res.status === 403) {
    return {
      userId: payload.googleIdentifier ?? undefined,
      email: payload.email ?? undefined,
      name: payload.name ?? undefined,
      created: false,
      isNewUser: true,
    };
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Create user failed: ${text || `HTTP ${res.status}`}`);
  }

  const data = await res.json().catch(() => ({}));
  const user = (data?.data ?? data) as { id?: string; email?: string; name?: string };
  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    created: true,
    isNewUser: true,
  };
}

async function updateUserDietaryPreferences(
  userId: string,
  names: string[],
  token?: string | null,
): Promise<void> {
  const url = buildApiUrl(`/api/users/${encodeURIComponent(userId)}/dietary-preferences`);
  const uniqueNames = Array.from(new Set(names.filter(Boolean)));

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ names: uniqueNames }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Update dietary preferences failed: ${text || `HTTP ${res.status}`}`);
  }
}

async function updateUserAllergies(
  userId: string,
  names: string[],
  token?: string | null,
): Promise<void> {
  const url = buildApiUrl(`/api/users/${encodeURIComponent(userId)}/allergies`);
  const uniqueNames = Array.from(new Set(names.filter(Boolean)));

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ names: uniqueNames }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Update allergies failed: ${text || `HTTP ${res.status}`}`);
  }
}

/**
 * Ensure backend user exists for this Clerk account, returning backend user id.
 */
export async function syncClerkUser(
  identity: ClerkIdentity,
  options: SyncClerkUserOptions = {}
): Promise<SyncUserResult> {
  console.log('[userSync] syncClerkUser start, clerkUserId:', identity.clerkUserId);
  const createIfMissing = options.createIfMissing !== false;
  
  const existing = await getByClerkId(identity.clerkUserId, identity.token);
  if (existing?.userId && !existing.userId.startsWith('user_')) {
    return existing;
  }

  if (!createIfMissing) {
    console.log('[userSync] no existing user, skipping create (createIfMissing=false)');
    return {
      userId: undefined,
      email: identity.email ?? undefined,
      name: identity.name ?? undefined,
      created: false,
      isNewUser: true,
    };
  }

  console.log('[userSync] no existing user, creating new user...');
  const created = await createUser(identity);
  console.log('[userSync] createUser result:', created);

  // Verify we got a valid backend UUID
  if (created.userId && created.userId.startsWith('user_')) {
    console.warn('[userSync] WARNING: createUser returned Clerk ID instead of backend UUID');
  }

  return created;
}

export async function saveUserProfile(userId: string, payload: ProfilePayload) {
  let resolvedUserId = userId;
  let createdFromProfile = false;
  if (!isGuid(resolvedUserId) && payload.googleIdentifier) {
    const existing = await syncClerkUser(
      {
      clerkUserId: payload.googleIdentifier,
      email: payload.email,
      name: payload.name,
      token: payload.token ?? undefined,
      },
      { createIfMissing: false }
    );
    if (isGuid(existing.userId)) {
      resolvedUserId = existing.userId!;
    } else {
      const created = await createUserFromProfile(payload);
      if (isGuid(created.userId)) {
        resolvedUserId = created.userId!;
        createdFromProfile = true;
      }
    }

    if (isGuid(resolvedUserId)) {
      setSession(resolvedUserId, payload.token ?? undefined, payload.googleIdentifier);
    }
  }

  if (!isGuid(resolvedUserId)) {
    throw new Error('Save profile failed: backend userId not resolved');
  }

  if (!createdFromProfile) {
    const url = buildApiUrl(`/api/users/${encodeURIComponent(resolvedUserId)}`);
    const body = {
      id: resolvedUserId,
      email: payload.email || 'demo@example.com',
      name: payload.name,
      googleIdentifier: payload.googleIdentifier,
      heightCm: payload.heightCm ?? null,
      weightKg: payload.weightKg ?? null,
      dailyCalorieTarget: payload.dailyCalorieTarget ?? null,
      updatedAt: new Date().toISOString(),
    };

    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(payload.token ? { Authorization: `Bearer ${payload.token}` } : {}),
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Save profile failed: ${text || `HTTP ${res.status}`}`);
    }
  }

  const dietNames = payload.dietPreference ? [payload.dietPreference] : [];
  await updateUserDietaryPreferences(resolvedUserId, dietNames, payload.token ?? undefined);
  await updateUserAllergies(resolvedUserId, payload.allergies ?? [], payload.token ?? undefined);
}
