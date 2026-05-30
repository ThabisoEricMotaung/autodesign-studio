// lib/projects.ts
//
// Placeholder storage layer for saved projects. Each function body
// has a TODO showing where to swap in a real database call.
//
// Supabase:  supabase.from('projects').select().eq('user_email', email)
// Firebase:  getDocs(query(collection(db, 'projects'), where('userEmail', '==', email)))
// Postgres:  db.query('SELECT * FROM projects WHERE user_email = $1', [email])
//
// Passwords are never stored. Only safe design metadata is persisted.

export interface GeneratorContext {
  eventType?: string;
  mood?: string;
  visualStyle?: string;
  colorTheme?: string;
  prompt?: string;
  location?: string;
  targetAudience?: string;
  designType?: string;
  /** Prefilled brief description (e.g. from a template) */
  briefDescription?: string;
  /** Prefilled headline suggestion */
  headline?: string;
  /** Prefilled CTA */
  cta?: string;
}

const STORAGE_PREFIX = 'ads_projects';
export const MAX_PROJECTS = 20;

/** Returns the localStorage key for a user's projects, optionally scoped to a workspace. */
export function projectsStorageKey(userEmail: string, workspaceId?: string): string {
  const base = `${STORAGE_PREFIX}_${userEmail.trim().toLowerCase()}`;
  return workspaceId ? `${base}_ws_${workspaceId}` : base;
}

/** Load all saved projects for a user, optionally scoped to a workspace.
 *  TODO: replace body with a database fetch. */
export function loadProjects<T>(userEmail: string, workspaceId?: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(projectsStorageKey(userEmail, workspaceId));
    if (!raw) return [];
    return (JSON.parse(raw) as T[]).slice(0, MAX_PROJECTS);
  } catch {
    return [];
  }
}

/** Persist the full projects list for a user, optionally scoped to a workspace.
 *  TODO: replace body with a database upsert. */
export function persistProjects<T>(userEmail: string, projects: T[], workspaceId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      projectsStorageKey(userEmail, workspaceId),
      JSON.stringify((projects as T[]).slice(0, MAX_PROJECTS)),
    );
  } catch (err) {
    console.error('Failed to save projects:', err);
  }
}
