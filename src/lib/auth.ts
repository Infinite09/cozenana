// Supabase Auth 账号密码登录（前端门禁用）
const SB_URL = 'https://ioykcfvaqqyjbenfcgus.supabase.co';
const SB_KEY = 'sb_publishable_4G-uvIeHoq79xMX-3NYIhQ_f3xj1KZJ';
const SESSION_KEY = 'qingsuan_session';

export interface Session {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // ms 时间戳
  email: string;
}

export function getSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null') as Session | null;
    return s && s.accessToken ? s : null;
  } catch {
    return null;
  }
}

function saveSession(s: Session | null): void {
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // 隐私模式忽略
  }
}

export async function signIn(email: string, password: string): Promise<Session> {
  const res = await fetch(SB_URL + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { msg?: string; error_description?: string } | null;
    throw new Error(err?.msg || err?.error_description || '登录失败，请检查账号密码');
  }
  const data = (await res.json()) as { access_token: string; refresh_token: string; expires_in: number; user?: { email?: string } };
  const session: Session = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
    email: data.user?.email || email,
  };
  saveSession(session);
  return session;
}

export async function refreshSession(s: Session): Promise<Session | null> {
  try {
    const res = await fetch(SB_URL + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refreshToken }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access_token: string; refresh_token: string; expires_in: number; user?: { email?: string } };
    const ns: Session = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
      email: data.user?.email || s.email,
    };
    saveSession(ns);
    return ns;
  } catch {
    return null;
  }
}

export function signOut(): void {
  saveSession(null);
}
