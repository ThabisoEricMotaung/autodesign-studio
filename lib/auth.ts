'use client';

import { createClient } from '@/lib/supabase/browser';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  isDemo: false;
}

export class AuthError extends Error {
  constructor(message: string) { super(message); this.name = 'AuthError'; }
}

const toProfile = (user: { id: string; email?: string; created_at: string; user_metadata?: Record<string, unknown> }): UserProfile => ({
  id: user.id,
  name: typeof user.user_metadata?.display_name === 'string'
    ? user.user_metadata.display_name
    : (user.email?.split('@')[0] || 'User'),
  email: user.email || '',
  createdAt: user.created_at,
  isDemo: false,
});

export async function getProfile(): Promise<UserProfile | null> {
  const { data: { user }, error } = await createClient().auth.getUser();
  if (error || !user) return null;
  return toProfile(user);
}

export async function isAuthenticated(): Promise<boolean> {
  return (await getProfile()) !== null;
}

export function consumeWelcomeFlag(): boolean { return false; }

export async function signIn(email: string, password: string): Promise<UserProfile> {
  const { data, error } = await createClient().auth.signInWithPassword({ email, password });
  if (error || !data.user) throw new AuthError(error?.message || 'Sign in failed.');
  return toProfile(data.user);
}

export async function signUp(name: string, email: string, password: string): Promise<{ profile: UserProfile; confirmationRequired: boolean }> {
  const redirectTo = `${window.location.origin}/auth/callback?next=/dashboard`;
  const { data, error } = await createClient().auth.signUp({
    email,
    password,
    options: { data: { display_name: name }, emailRedirectTo: redirectTo },
  });
  if (error || !data.user) throw new AuthError(error?.message || 'Account creation failed.');
  return { profile: toProfile(data.user), confirmationRequired: !data.session };
}

export async function requestPasswordReset(email: string): Promise<void> {
  const redirectTo = `${window.location.origin}/auth/update-password`;
  const { error } = await createClient().auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw new AuthError(error.message);
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await createClient().auth.updateUser({ password });
  if (error) throw new AuthError(error.message);
}

export async function signOut(): Promise<void> {
  const { error } = await createClient().auth.signOut();
  if (error) throw new AuthError(error.message);
}
