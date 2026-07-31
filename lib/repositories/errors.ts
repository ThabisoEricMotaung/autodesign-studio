export class RepositoryError extends Error {
  constructor(message: string, public readonly code?: string) {
    super(message);
    this.name = 'RepositoryError';
  }
}

export const mapDatabaseError = (error: { message?: string; code?: string } | null, fallback: string) => {
  const message = error?.message || fallback;
  if (message.includes('WORKSPACE_LIMIT_REACHED')) return new RepositoryError('You have reached the 20 owned-workspace limit.', 'WORKSPACE_LIMIT_REACHED');
  if (message.includes('BRAND_KIT_LIMIT_REACHED')) return new RepositoryError('This workspace has reached its Brand Kit plan limit.', 'BRAND_KIT_LIMIT_REACHED');
  return new RepositoryError(message, error?.code);
};
