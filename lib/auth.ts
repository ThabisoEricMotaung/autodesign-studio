// lib/auth.ts
//
// Placeholder auth layer. Each function has a TODO for real provider swapout.
// Supabase : npm i @supabase/supabase-js, swap each function body.
// Firebase : npm i firebase, use signInWithEmailAndPassword etc.
// Clerk    : replace these with useSignIn / useSignUp hooks.
// Auth.js  : use signIn() / signOut() from next-auth/react.
//
// Passwords are NEVER stored. Only safe profile metadata is persisted.

export interface UserProfile {
  name:      string;
  email:     string;
  createdAt: string;   // ISO 8601
  isDemo:    boolean;  // false once a real provider is wired up
}

export class AuthError extends Error {
  constructor(message: string) { super(message); this.name = "AuthError"; }
}

const PROFILE_KEY = "ads_user";
const WELCOME_KEY = "ads_welcome";

export function getProfile(): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) return JSON.parse(raw) as UserProfile;
    // Migrate legacy keys from the previous demo login format
    if (localStorage.getItem("isLoggedIn") === "true") {
      const email = localStorage.getItem("userEmail") ?? "user@example.com";
      const name  = localStorage.getItem("userName")  ?? email.split("@")[0];
      const profile: UserProfile = { name, email, createdAt: new Date().toISOString(), isDemo: true };
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      return profile;
    }
    return null;
  } catch { return null; }
}

export function isAuthenticated(): boolean { return getProfile() !== null; }

/** Returns true once after sign-up, then clears the flag. */
export function consumeWelcomeFlag(): boolean {
  if (typeof window === "undefined") return false;
  const flag = localStorage.getItem(WELCOME_KEY) === "1";
  if (flag) localStorage.removeItem(WELCOME_KEY);
  return flag;
}

// TODO: await supabase.auth.signInWithPassword({ email, password })
export async function signIn(email: string, _password: string): Promise<UserProfile> {
  const existing = getProfile();
  const profile: UserProfile = existing ?? { name: email.split("@")[0], email, createdAt: new Date().toISOString(), isDemo: true };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  return profile;
}

// TODO: await supabase.auth.signUp({ email, password, options: { data: { name } } })
export async function signUp(name: string, email: string, _password: string): Promise<UserProfile> {
  const profile: UserProfile = { name, email, createdAt: new Date().toISOString(), isDemo: true };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  localStorage.setItem(WELCOME_KEY, "1");
  return profile;
}

// TODO: await supabase.auth.resetPasswordForEmail(email)
export async function requestPasswordReset(_email: string): Promise<void> {}

// TODO: await supabase.auth.signOut()
export function signOut(): void {
  localStorage.removeItem(PROFILE_KEY);
  localStorage.removeItem(WELCOME_KEY);
  localStorage.removeItem("isLoggedIn");
  localStorage.removeItem("userEmail");
  localStorage.removeItem("userName");
}
