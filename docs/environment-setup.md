# Environment Setup

AutoDesign Studio requires server-side OpenAI credentials for generation routes.

## Required Variables

```bash
OPENAI_API_KEY=sk-...
```

Use `OPENAI_API_KEY` only on the server. Do not prefix OpenAI keys with `NEXT_PUBLIC_`; client-side variables are exposed to browsers.

## Local Development

Create a local environment file at the project root:

```bash
.env.local
```

Add the key:

```bash
OPENAI_API_KEY=sk-your-key-here
```

Restart `npm run dev` after changing `.env.local` so Next.js reloads the environment.

Never commit `.env.local` or any file containing real API keys.

## Vercel Environments

In Vercel:

1. Open the project.
2. Go to **Settings > Environment Variables**.
3. Add `OPENAI_API_KEY`.
4. Enable it for **Production**, **Preview**, and **Development** as needed.
5. Save the variable.

Redeploy after changing Vercel environment variables. Existing deployments do not automatically receive updated environment values.

## Diagnostics

Server routes log whether `OPENAI_API_KEY` exists and its length only. The full key is never logged or returned to the client.
