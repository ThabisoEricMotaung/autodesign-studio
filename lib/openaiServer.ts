import { NextResponse } from 'next/server';
import OpenAI from 'openai';

export const OPENAI_API_KEY_ENV = 'OPENAI_API_KEY';
export const OPENAI_TEMPORARILY_UNAVAILABLE = 'Generation is temporarily unavailable. Please try again shortly.';

type OpenAIErrorDetails = {
  name?: unknown;
  message?: unknown;
  status?: unknown;
  code?: unknown;
  type?: unknown;
  requestId?: unknown;
  responseStatus?: unknown;
  responseData?: unknown;
  error?: unknown;
};

export const getErrorMessage = (error: unknown) => {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === 'object') {
    const record = error as Record<string, unknown>;
    if (typeof record.message === 'string' && record.message) return record.message;
    if (record.error && typeof record.error === 'object') {
      const nested = record.error as Record<string, unknown>;
      if (typeof nested.message === 'string' && nested.message) return nested.message;
    }
  }
  return String(error);
};

export const getOpenAIApiKey = () => process.env[OPENAI_API_KEY_ENV]?.trim() || '';

export const getOpenAIKeyDiagnostics = () => {
  const key = getOpenAIApiKey();
  return {
    envName: OPENAI_API_KEY_ENV,
    exists: Boolean(key),
    length: key?.length ?? 0,
    hasExpectedPrefix: Boolean(key?.startsWith('sk-')),
    nodeEnv: process.env.NODE_ENV || '',
    vercelEnv: process.env.VERCEL_ENV || '',
    hasVercelUrl: Boolean(process.env.VERCEL_URL),
  };
};

export const logOpenAIRuntimeConfig = (route: string) => {
  console.info(`[${route}] OpenAI runtime config ${JSON.stringify(getOpenAIKeyDiagnostics())}`);
};

export const getOpenAIErrorDetails = (error: unknown): OpenAIErrorDetails => {
  if (error && typeof error === 'object') {
    const record = error as Record<string, unknown>;
    const response = record.response && typeof record.response === 'object'
      ? record.response as Record<string, unknown>
      : undefined;
    return {
      name: record.name,
      message: record.message,
      status: record.status,
      code: record.code,
      type: record.type,
      requestId: record.request_id || record.requestID,
      responseStatus: response?.status,
      responseData: response?.data || record.data,
      error: record.error,
    };
  }
  return { message: String(error) };
};

export const classifyOpenAIError = (error: unknown) => {
  const details = getOpenAIErrorDetails(error);
  const status = Number(details.status || details.responseStatus || 0);
  const message = getErrorMessage(error);
  const code = typeof details.code === 'string' ? details.code : '';
  const type = typeof details.type === 'string' ? details.type : '';
  const lowerMessage = message.toLowerCase();

  if (status === 401 || code === 'invalid_api_key' || lowerMessage.includes('incorrect api key')) {
    return {
      code: 'OPENAI_INVALID_API_KEY',
      status: 503,
      message: OPENAI_TEMPORARILY_UNAVAILABLE,
      serverConfigurationIssue: true,
    };
  }

  if (status === 429 || code === 'rate_limit_exceeded' || lowerMessage.includes('rate limit')) {
    return {
      code: 'OPENAI_RATE_LIMITED',
      status: 429,
      message: 'OpenAI rate limit reached. Please try again shortly.',
      serverConfigurationIssue: false,
    };
  }

  if (error instanceof Error && error.name === 'GenerationTimeoutError') {
    return {
      code: 'OPENAI_TIMEOUT',
      status: 504,
      message: 'Generation took too long. Please try again.',
      serverConfigurationIssue: false,
    };
  }

  if (status >= 500) {
    return {
      code: 'OPENAI_UPSTREAM_ERROR',
      status: 502,
      message: 'OpenAI service issue detected. Please try again shortly.',
      serverConfigurationIssue: false,
    };
  }

  if (
    code === 'ECONNRESET'
    || code === 'ETIMEDOUT'
    || code === 'ENOTFOUND'
    || type === 'system'
    || lowerMessage.includes('network')
    || lowerMessage.includes('fetch failed')
  ) {
    return {
      code: 'OPENAI_NETWORK_ERROR',
      status: 502,
      message: 'Network issue while contacting OpenAI. Please try again.',
      serverConfigurationIssue: false,
    };
  }

  return {
    code: 'OPENAI_GENERATION_ERROR',
    status: status >= 400 ? status : 500,
    message: 'Generation failed. Please try again.',
    serverConfigurationIssue: false,
  };
};

export const openAIJsonError = (
  message: string,
  status: number,
  code: string,
  serverConfigurationIssue = false,
) => NextResponse.json({ error: message, code, serverConfigurationIssue }, { status });

export const validateOpenAIConfig = (route: string) => {
  logOpenAIRuntimeConfig(route);

  const apiKey = getOpenAIApiKey();
  if (!apiKey) {
    const diagnostics = getOpenAIKeyDiagnostics();
    const guidance = process.env.VERCEL_ENV === 'production'
      ? 'Add OPENAI_API_KEY in Vercel Project Settings > Environment Variables for Production, then redeploy.'
      : 'Add OPENAI_API_KEY to .env.local and restart npm run dev.';

    console.error(`[${route}] Missing ${OPENAI_API_KEY_ENV} on the server ${JSON.stringify({
      diagnostics,
      guidance,
    })}`);

    return {
      ok: false as const,
      response: openAIJsonError(OPENAI_TEMPORARILY_UNAVAILABLE, 503, 'OPENAI_API_KEY_MISSING', true),
    };
  }

  return {
    ok: true as const,
    apiKey,
    client: new OpenAI({ apiKey }),
  };
};
