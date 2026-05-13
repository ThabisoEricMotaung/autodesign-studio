import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

type RegenerationSection = 'headline' | 'details' | 'cta' | 'image';
type DesignType = 'flyer' | 'poster' | 'social';
type BrandKitInput = {
  businessName?: unknown;
  primaryColor?: unknown;
  secondaryColor?: unknown;
  accentColor?: unknown;
  fontStyle?: unknown;
};

type CurrentDesignInput = {
  header?: unknown;
  headline?: unknown;
  details?: unknown;
  cta?: unknown;
  imagePrompt?: unknown;
  sourcePrompt?: unknown;
};

const regenerationSections = new Set<RegenerationSection>(['headline', 'details', 'cta', 'image']);
const designTypes = new Set<DesignType>(['flyer', 'poster', 'social']);
const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const MAX_PROMPT_LENGTH = 1200;
const MAX_TEXT_LENGTH = 500;
const MAX_IMAGE_PROMPT_LENGTH = 900;
const MAX_REQUEST_BYTES = 20 * 1024;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 12;
const IMAGE_MODEL = 'gpt-image-1';
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const jsonError = (message: string, status: number) => NextResponse.json({ error: message }, { status });

const getOpenAIKeyDiagnostics = () => {
  const key = process.env.OPENAI_API_KEY;
  return {
    exists: Boolean(key),
    length: key?.length ?? 0,
    startsWithSk: Boolean(key?.startsWith('sk-')),
    nodeEnv: process.env.NODE_ENV || '',
    vercelEnv: process.env.VERCEL_ENV || '',
    hasVercelUrl: Boolean(process.env.VERCEL_URL),
  };
};

const getOpenAIErrorDetails = (error: unknown) => {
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
      param: record.param,
      requestId: record.request_id || record.requestID,
      data: record.data,
      response: record.response,
      responseStatus: response?.status,
      responseData: response?.data,
      error: record.error,
    };
  }
  return { message: String(error) };
};

const getImageErrorMessage = (error: unknown) => {
  const details = getOpenAIErrorDetails(error);
  return typeof details.message === 'string' && details.message
    ? details.message
    : 'OpenAI image generation returned no usable image data.';
};

const sanitizeText = (value: unknown, maxLength = MAX_TEXT_LENGTH) => {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
};

const sanitizeBrandKit = (brandKit?: BrandKitInput) => {
  if (!brandKit || typeof brandKit !== 'object') return undefined;

  const primaryColor = sanitizeText(brandKit.primaryColor, 16);
  const secondaryColor = sanitizeText(brandKit.secondaryColor, 16);
  const accentColor = sanitizeText(brandKit.accentColor, 16);

  return {
    businessName: sanitizeText(brandKit.businessName, 80),
    primaryColor: HEX_COLOR_PATTERN.test(primaryColor) ? primaryColor : '#0ea5e9',
    secondaryColor: HEX_COLOR_PATTERN.test(secondaryColor) ? secondaryColor : '#6366f1',
    accentColor: HEX_COLOR_PATTERN.test(accentColor) ? accentColor : '#8b5cf6',
    fontStyle: sanitizeText(brandKit.fontStyle, 32),
  };
};

const sanitizeCurrentDesign = (currentDesign?: CurrentDesignInput) => {
  if (!currentDesign || typeof currentDesign !== 'object') return undefined;
  return {
    header: sanitizeText(currentDesign.header, 120),
    headline: sanitizeText(currentDesign.headline, 160),
    details: sanitizeText(currentDesign.details, 500),
    cta: sanitizeText(currentDesign.cta, 80),
    imagePrompt: sanitizeText(currentDesign.imagePrompt, MAX_IMAGE_PROMPT_LENGTH),
    sourcePrompt: sanitizeText(currentDesign.sourcePrompt, MAX_PROMPT_LENGTH),
  };
};

const validateSameOrigin = (request: NextRequest) => {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  return origin === request.nextUrl.origin;
};

const getClientKey = (request: NextRequest) => {
  const forwardedFor = request.headers.get('x-forwarded-for');
  return forwardedFor?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
};

const isRateLimited = (request: NextRequest) => {
  const now = Date.now();
  const clientKey = getClientKey(request);
  const current = rateLimitStore.get(clientKey);

  if (!current || current.resetAt <= now) {
    rateLimitStore.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  if (current.count >= RATE_LIMIT_MAX_REQUESTS) return true;
  current.count += 1;
  return false;
};

const generateImageUrl = async (imagePrompt: string) => {
  console.log('OpenAI image generation request', JSON.stringify({
    model: IMAGE_MODEL,
    promptLength: imagePrompt.length,
    key: getOpenAIKeyDiagnostics(),
  }));

  const imageResponse = await openai.images.generate({
    model: IMAGE_MODEL,
    prompt: imagePrompt,
    n: 1,
    size: "1024x1024",
    output_format: "png",
  });

  console.log('Actual OpenAI image response', imageResponse);
  const firstImage = imageResponse.data?.[0];
  console.log('OpenAI image response full shape', JSON.stringify({
    topLevelKeys: Object.keys(imageResponse as object),
    dataLength: imageResponse.data?.length ?? 0,
    dataIsArray: Array.isArray(imageResponse.data),
    data: imageResponse.data?.map((item) => ({
      keys: Object.keys(item as object),
      url: item.url || null,
      b64_json: item.b64_json ? {
        exists: true,
        length: item.b64_json.length,
      } : null,
      revised_prompt: item.revised_prompt || null,
    })),
    firstImage: firstImage ? {
      keys: Object.keys(firstImage as object),
      url: firstImage.url || null,
      b64_json: firstImage.b64_json ? {
        exists: true,
        length: firstImage.b64_json.length,
      } : null,
      revised_prompt: firstImage.revised_prompt || null,
    } : null,
    firstImageUrl: firstImage?.url || null,
    firstImageB64Json: firstImage?.b64_json ? {
      exists: true,
      length: firstImage.b64_json.length,
    } : null,
    firstImageKeys: firstImage ? Object.keys(firstImage as object) : [],
    returnedAsB64Json: Boolean(firstImage?.b64_json),
    returnedAsUrl: Boolean(firstImage?.url),
    b64JsonLength: firstImage?.b64_json?.length ?? 0,
    urlPreview: firstImage?.url ? firstImage.url.slice(0, 120) : '',
  }));

  if (firstImage) {
    const imageData = firstImage;
    const finalImageSrc = imageData.b64_json ? `data:image/png;base64,${imageData.b64_json}` : imageData.url || undefined;
    console.log('OpenAI final image source resolved', {
      usedUrl: Boolean(!imageData.b64_json && imageData.url),
      usedB64Json: Boolean(imageData.b64_json),
      resolved: Boolean(finalImageSrc),
      finalImageSrcType: typeof finalImageSrc,
      finalImageSrcFirst100: finalImageSrc ? finalImageSrc.slice(0, 100) : '',
      finalImageSrcLength: finalImageSrc?.length ?? 0,
      startsWithPngDataUrl: Boolean(finalImageSrc?.startsWith('data:image/png;base64,')),
      hasLineBreaks: Boolean(finalImageSrc && /[\r\n]/.test(finalImageSrc)),
    });
    if (finalImageSrc) {
      return finalImageSrc;
    }
  }

  console.error('No image data returned from OpenAI image generation');
  return undefined;
};

export async function POST(request: NextRequest) {
  try {
    // Check if OpenAI API key is configured
    console.log('OpenAI runtime config', JSON.stringify({
      key: getOpenAIKeyDiagnostics(),
      imageModel: IMAGE_MODEL,
    }));

    if (!process.env.OPENAI_API_KEY) {
      console.error('OpenAI API key is missing.', JSON.stringify(getOpenAIKeyDiagnostics()));
      return jsonError('AI generation is temporarily unavailable.', 500);
    }

    if (!validateSameOrigin(request)) {
      return jsonError('Request origin is not allowed.', 403);
    }

    if (isRateLimited(request)) {
      return jsonError('Too many generation requests. Please try again shortly.', 429);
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

    const rawPrompt = body?.prompt;
    const rawType = body?.type;
    const rawSection = body?.section;
    const prompt = sanitizeText(rawPrompt, MAX_PROMPT_LENGTH);
    const type = sanitizeText(rawType, 24) as DesignType;
    const section = rawSection ? sanitizeText(rawSection, 24) as RegenerationSection : undefined;
    const brandKit = sanitizeBrandKit(body?.brandKit);
    const currentDesign = sanitizeCurrentDesign(body?.currentDesign);
    const template = sanitizeText(body?.template, 40);
    const suppliedImagePrompt = sanitizeText(body?.imagePrompt, MAX_IMAGE_PROMPT_LENGTH);

    if (!prompt || !type) {
      return jsonError('Prompt and type are required.', 400);
    }

    if (!designTypes.has(type)) {
      return jsonError('Invalid design type.', 400);
    }

    if (section) {
      if (!regenerationSections.has(section)) {
        return jsonError('Invalid regeneration section.', 400);
      }

      if (!currentDesign) {
        return jsonError('Current design is required for section regeneration.', 400);
      }

      const brandContext = brandKit?.businessName
        ? `Brand kit: business name "${brandKit.businessName}", primary color ${brandKit.primaryColor}, secondary color ${brandKit.secondaryColor}, accent color ${brandKit.accentColor}, preferred font style ${brandKit.fontStyle}.`
        : 'No brand kit name was provided.';

      const currentDesignContext = JSON.stringify({
        header: currentDesign.header || '',
        headline: currentDesign.headline || '',
        details: currentDesign.details || '',
        cta: currentDesign.cta || '',
        imagePrompt: currentDesign.imagePrompt || suppliedImagePrompt || '',
        sourcePrompt: currentDesign.sourcePrompt || '',
        template,
      });

      const responseKey = section === 'image' ? 'imagePrompt' : section;
      const sectionPrompt = section === 'image'
        ? `Create a fresh, production-ready image prompt for this flyer. Use the selected template "${template || 'default'}", the current flyer copy, the original user prompt, and the current image prompt as context. Preserve the existing copy and brand direction. Return only valid JSON with this structure: { "imagePrompt": "string" }. ${brandContext}`
        : `Regenerate only the flyer ${section}. Use the selected template "${template || 'default'}", the original user prompt, current flyer copy, and brand kit as context. Preserve every other section exactly. Return only valid JSON with this structure: { "${responseKey}": "string" }. ${brandContext}`;

      const textResponse = await openai.chat.completions.create({
        model: 'gpt-4',
        messages: [
          { role: 'system', content: sectionPrompt },
          { role: 'user', content: `User request: ${prompt}\nCurrent flyer JSON: ${currentDesignContext}` },
        ],
        max_tokens: section === 'image' ? 220 : 160,
      });

      const rawContent = textResponse.choices[0]?.message?.content || '{}';
      let parsedData;
      try {
        parsedData = JSON.parse(rawContent);
      } catch {
        console.error('Failed to parse AI regeneration response as JSON.');
        return jsonError('Failed to regenerate valid content.', 500);
      }

      const regeneratedValue = sanitizeText(parsedData[responseKey], responseKey === 'imagePrompt' ? MAX_IMAGE_PROMPT_LENGTH : MAX_TEXT_LENGTH);
      if (!regeneratedValue) {
        console.error(`Missing or invalid regeneration field: ${responseKey}`);
        return jsonError('Regenerated content is missing the requested field.', 500);
      }

      if (section === 'image') {
        try {
          const imageUrl = await generateImageUrl(regeneratedValue);
          if (!imageUrl) {
            console.error('Image regeneration completed without image data.');
            return jsonError('Failed to regenerate image.', 500);
          }
          return NextResponse.json({ imagePrompt: regeneratedValue, imageUrl, generatedImage: imageUrl, finalImageSrc: imageUrl });
        } catch (imageError) {
          const details = getOpenAIErrorDetails(imageError);
          const message = getImageErrorMessage(imageError);
          console.error('Image regeneration failed with details:', {
            message,
            actualExceptionMessage: message,
            responseStatus: details.responseStatus || details.status,
            responseData: details.responseData || details.data || details.error,
            details,
          });
          return jsonError(`Failed to regenerate image: ${message}`, 500);
        }
      }

      return NextResponse.json({ [responseKey]: regeneratedValue });
    }

    let systemPrompt = '';
    const userPrompt = prompt;

    switch (type) {
      case 'flyer':
        systemPrompt = `Create a JSON object for a professional flyer with the following structure: { "header": "string", "headline": "string", "details": "string", "cta": "string", "imagePrompt": "string" }. Make it engaging and suitable for a flyer. Return only valid JSON.`;
        break;
      case 'poster':
        systemPrompt = `Create a JSON object for an eye-catching poster with the following structure: { "header": "string", "headline": "string", "details": "string", "cta": "string", "imagePrompt": "string" }. Focus on bold and impactful content. Return only valid JSON.`;
        break;
      case 'social':
        systemPrompt = `Create a JSON object for engaging social media content with the following structure: { "header": "string", "headline": "string", "details": "string", "cta": "string", "imagePrompt": "string" }. Optimize for social platforms. Return only valid JSON.`;
        break;
      default:
        return jsonError('Invalid design type.', 400);
    }

    if (brandKit?.businessName) {
      systemPrompt += ` Use the brand name "${brandKit.businessName}" in the flyer header or supporting copy. Reflect this brand kit in the writing and imagePrompt: primary color ${brandKit.primaryColor}, secondary color ${brandKit.secondaryColor}, accent color ${brandKit.accentColor}, preferred font style ${brandKit.fontStyle}.`;
    }

    // Generate structured JSON
    const textResponse = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 500,
    });

    const rawContent = textResponse.choices[0]?.message?.content || '{}';

    let parsedData;
    try {
      parsedData = JSON.parse(rawContent);
    } catch {
      console.error('Failed to parse AI response as JSON.');
      return jsonError('Failed to generate valid content structure.', 500);
    }

    const sanitizedData = {
      header: sanitizeText(parsedData.header, 120),
      headline: sanitizeText(parsedData.headline, 160),
      details: sanitizeText(parsedData.details, 500),
      cta: sanitizeText(parsedData.cta, 80),
      imagePrompt: sanitizeText(parsedData.imagePrompt, MAX_IMAGE_PROMPT_LENGTH),
    };

    for (const [field, value] of Object.entries(sanitizedData)) {
      if (!value) {
        console.error(`Missing or invalid generated field: ${field}`);
        return jsonError('Generated content is missing required fields.', 500);
      }
    }

    // Generate image using the imagePrompt
    try {
      const imageUrl = await generateImageUrl(sanitizedData.imagePrompt);
      const finalImageSrc = imageUrl;
      if (!imageUrl) {
        const message = 'OpenAI image generation returned no URL or base64 image data.';
        console.error('Generated image missing', {
          message,
          sanitizedData,
        });
        return NextResponse.json({ ...sanitizedData, imageError: message });
      }
      console.log('Generate API response shape', {
        returnedAsImageUrl: Boolean(imageUrl),
        returnedAsGeneratedImage: Boolean(finalImageSrc),
        returnedAsFinalImageSrc: Boolean(finalImageSrc),
        finalImageSrcType: typeof finalImageSrc,
        finalImageSrcFirst100: finalImageSrc ? finalImageSrc.slice(0, 100) : '',
        finalImageSrcLength: finalImageSrc?.length ?? 0,
        startsWithPngDataUrl: Boolean(finalImageSrc?.startsWith('data:image/png;base64,')),
        hasLineBreaks: Boolean(finalImageSrc && /[\r\n]/.test(finalImageSrc)),
      });
      return NextResponse.json({ ...sanitizedData, imageUrl: finalImageSrc, generatedImage: finalImageSrc, finalImageSrc });
    } catch (imageError) {
      const details = getOpenAIErrorDetails(imageError);
      const message = getImageErrorMessage(imageError);
      console.error('OpenAI image exception details:', {
        message,
        actualExceptionMessage: message,
        responseStatus: details.responseStatus || details.status,
        responseData: details.responseData || details.data || details.error,
        details,
      });
      console.error('Generated image missing', {
        sanitizedData,
        responseStatus: details.responseStatus || details.status,
        responseData: details.responseData || details.data || details.error,
      });
      return NextResponse.json({ ...sanitizedData, imageError: message });
    }

    return NextResponse.json(sanitizedData);
  } catch (error) {
    console.error('AI generation failed:', error instanceof Error ? error.message : String(error));
    return jsonError('Failed to generate content. Please try again.', 500);
  }
}
