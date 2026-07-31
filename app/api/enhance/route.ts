import { NextRequest, NextResponse } from 'next/server';
import type OpenAI from 'openai';
import {
  classifyOpenAIError,
  getErrorMessage,
  getOpenAIErrorDetails,
  openAIJsonError,
  validateOpenAIConfig,
} from '@/lib/openaiServer';
import { requireUser } from '@/lib/supabase/server';
import { brandFactsPromptContext, evaluateBrandGuardrails, type GenerationEvidence } from '@/lib/brandGuardrails';
import { blockedGenerationResponse, loadBrandFacts } from '@/lib/brandFactsServer';

type EnhanceAction = 'improve-text' | 'headline' | 'cta' | 'background' | 'variations';
type TextVariation = {
  headline: string;
  details: string;
  cta: string;
};

const actions = new Set<EnhanceAction>(['improve-text', 'headline', 'cta', 'background', 'variations']);
const MAX_REQUEST_BYTES = 40 * 1024;
const MAX_TEXT_LENGTH = 600;
const MAX_PROMPT_LENGTH = 8000;
const IMAGE_MODEL = 'gpt-image-1';

const jsonError = (message: string, status: number) => NextResponse.json({ error: message }, { status });

const sanitizeText = (value: unknown, maxLength = MAX_TEXT_LENGTH) => {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
};

const validateSameOrigin = (request: NextRequest) => {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  return origin === request.nextUrl.origin;
};

const generateImageUrl = async (openai: OpenAI, imagePrompt: string) => {
  console.info('/api/enhance OpenAI image generation request', {
    model: IMAGE_MODEL,
    promptLength: imagePrompt.length,
  });

  const imageResponse = await openai.images.generate({
    model: IMAGE_MODEL,
    prompt: imagePrompt,
    n: 1,
    size: '1024x1024',
    output_format: 'png',
  });

  const imageData = imageResponse.data?.[0];
  if (imageData?.b64_json) return `data:image/png;base64,${imageData.b64_json}`;
  return imageData?.url;
};

export async function POST(request: NextRequest) {
  try {
    const { supabase, user } = await requireUser();
    if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    if (!validateSameOrigin(request)) {
      return jsonError('Request origin is not allowed.', 403);
    }

    const contentLength = Number(request.headers.get('content-length') || 0);
    if (contentLength > MAX_REQUEST_BYTES) {
      return jsonError('Request body is too large.', 413);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonError('Invalid JSON request body.', 400);
    }

    const action = sanitizeText(body?.action, 40) as EnhanceAction;
    if (!actions.has(action)) return jsonError('Invalid enhancement action.', 400);

    const context = {
      headline: sanitizeText(body?.currentDesign?.headline, 160),
      details: sanitizeText(body?.currentDesign?.details, 500),
      cta: sanitizeText(body?.currentDesign?.cta, 80),
      sourcePrompt: sanitizeText(body?.currentDesign?.sourcePrompt, MAX_PROMPT_LENGTH),
      hasImportedImage: Boolean(body?.currentDesign?.hasImportedImage),
      brandName: sanitizeText(body?.brandKit?.businessName, 80),
      primaryColor: sanitizeText(body?.brandKit?.primaryColor, 16),
      secondaryColor: sanitizeText(body?.brandKit?.secondaryColor, 16),
      accentColor: sanitizeText(body?.brandKit?.accentColor, 16),
    };
    const brandFacts = await loadBrandFacts(supabase, body?.brandKit?.id);
    const evidence = body?.evidence && typeof body.evidence === 'object'
      ? body.evidence as GenerationEvidence
      : undefined;
    const guardrailWarnings = evaluateBrandGuardrails(
      [context.headline, context.details, context.cta, context.sourcePrompt].join('\n'),
      brandFacts,
      evidence,
    );
    if (brandFacts && guardrailWarnings.length > 0) {
      return NextResponse.json(blockedGenerationResponse(brandFacts.version, guardrailWarnings), { status: 422 });
    }
    const openAIConfig = validateOpenAIConfig('/api/enhance');
    if (!openAIConfig.ok) return openAIConfig.response;
    const { client: openai } = openAIConfig;

    const actionInstructions: Record<EnhanceAction, string> = {
      'improve-text': 'Improve all editable text while preserving the intent. Return JSON: { "headline": "string", "details": "string", "cta": "string" }.',
      headline: 'Suggest one stronger headline. Return JSON: { "headline": "string" }.',
      cta: 'Suggest one concise, action-oriented CTA. Return JSON: { "cta": "string" }.',
      background: 'Write one production-ready image prompt for a matching background layer that complements the imported design without replacing it. Return JSON: { "imagePrompt": "string" }.',
      variations: 'Create three distinct copy variations. Return JSON: { "variations": [{ "headline": "string", "details": "string", "cta": "string" }] }.',
    };

    const systemPrompt = [
      'You are helping enhance an imported flyer/poster design inside an editor.',
      'Use the available text, brand colors, and the fact that an imported image exists as design context.',
      'Do not say you edited the uploaded image. Suggestions must be safe to preview before applying.',
      actionInstructions[action],
      brandFactsPromptContext(brandFacts),
    ].join(' ');

    const textResponse = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: JSON.stringify(context) },
      ],
      max_tokens: action === 'variations' ? 500 : 260,
    });

    const rawContent = textResponse.choices[0]?.message?.content || '{}';
    let parsedData;
    try {
      parsedData = JSON.parse(rawContent);
    } catch {
      return jsonError('Failed to create valid enhancement suggestions.', 500);
    }

    if (action === 'background') {
      const imagePrompt = sanitizeText(parsedData.imagePrompt, 900);
      if (!imagePrompt) return jsonError('Background prompt was empty.', 500);
      const imageUrl = await generateImageUrl(openai, imagePrompt);
      if (!imageUrl) return jsonError('Failed to generate background image.', 500);
      return NextResponse.json({ action, imagePrompt, imageUrl });
    }

    if (action === 'variations') {
      const variations: TextVariation[] = Array.isArray(parsedData.variations)
        ? parsedData.variations.slice(0, 3).map((variation: Record<string, unknown>) => ({
          headline: sanitizeText(variation.headline, 160),
          details: sanitizeText(variation.details, 500),
          cta: sanitizeText(variation.cta, 80),
        })).filter((variation: TextVariation) => variation.headline || variation.details || variation.cta)
        : [];
      if (variations.length === 0) return jsonError('No usable variations were generated.', 500);
      return NextResponse.json({ action, variations });
    }

    return NextResponse.json({
      action,
      headline: sanitizeText(parsedData.headline, 160),
      details: sanitizeText(parsedData.details, 500),
      cta: sanitizeText(parsedData.cta, 80),
    });
  } catch (error) {
    const classified = classifyOpenAIError(error);
    console.error('/api/enhance OpenAI request failed', {
      message: getErrorMessage(error),
      classified,
      details: getOpenAIErrorDetails(error),
    });
    return openAIJsonError(classified.message, classified.status, classified.code, classified.serverConfigurationIssue);
  }
}
