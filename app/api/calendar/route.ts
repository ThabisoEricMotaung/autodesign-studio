import { NextRequest, NextResponse } from 'next/server';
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

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 4;
const MAX_DESC_LENGTH = 600;

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

type BrandKitInput = {
  id?: string;
  businessName?: string;
  primaryColor?: string;
  accentColor?: string;
  fontStyle?: string;
  tone?: string;
  visualStyle?: string;
  industry?: string;
};

type CalendarRequestBody = {
  businessDescription?: unknown;
  industry?: unknown;
  campaignGoal?: unknown;
  campaignType?: unknown;
  duration?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  brandKit?: unknown;
  evidence?: unknown;
};

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

function inclusiveDaysBetween(startDate: string, endDate: string): number {
  const start = new Date(startDate + 'T00:00:00').getTime();
  const end = new Date(endDate + 'T00:00:00').getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  return Math.round((end - start) / 86400000) + 1;
}

export async function POST(request: NextRequest) {
  const { supabase, user } = await requireUser();
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const now = Date.now();
  const rateRecord = rateLimitStore.get(ip);
  if (rateRecord && now < rateRecord.resetAt) {
    if (rateRecord.count >= RATE_LIMIT_MAX_REQUESTS) {
      return NextResponse.json({ error: 'Rate limit exceeded. Please wait a moment.' }, { status: 429 });
    }
    rateRecord.count += 1;
  } else {
    rateLimitStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  }

  let body: CalendarRequestBody;
  try {
    body = (await request.json()) as CalendarRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const businessDescription =
    typeof body.businessDescription === 'string' ? body.businessDescription.trim() : '';
  const industry = typeof body.industry === 'string' ? body.industry.trim() : 'general';
  const campaignGoal = typeof body.campaignGoal === 'string' ? body.campaignGoal.trim() : 'brand-awareness';
  const campaignType = typeof body.campaignType === 'string' ? body.campaignType.trim() : 'recurring';
  const durationRaw = typeof body.duration === 'number'
    ? body.duration
    : typeof body.duration === 'string'
      ? parseInt(body.duration, 10)
      : 14;
  const startDateRaw = typeof body.startDate === 'string' ? body.startDate : new Date().toISOString().split('T')[0];
  const endDateRaw = typeof body.endDate === 'string' ? body.endDate : '';
  const bk = (body.brandKit && typeof body.brandKit === 'object' ? body.brandKit : {}) as BrandKitInput;
  const brandFacts = await loadBrandFacts(supabase, bk.id);
  const evidence = body.evidence && typeof body.evidence === 'object'
    ? body.evidence as GenerationEvidence
    : undefined;
  const guardrailWarnings = evaluateBrandGuardrails(
    [businessDescription, industry, campaignGoal].join('\n'),
    brandFacts,
    evidence,
  );
  if (brandFacts && guardrailWarnings.length > 0) {
    return NextResponse.json(blockedGenerationResponse(brandFacts.version, guardrailWarnings), { status: 422 });
  }
  const openAIConfig = validateOpenAIConfig('/api/calendar');
  if (!openAIConfig.ok) return openAIConfig.response;

  if (!businessDescription || businessDescription.length < 10) {
    return NextResponse.json(
      { error: 'Please describe your business or campaign (min 10 characters)' },
      { status: 400 },
    );
  }

  const startDate = startDateRaw.match(/^\d{4}-\d{2}-\d{2}$/) ? startDateRaw : new Date().toISOString().split('T')[0];
  const requestedDuration = Number.isFinite(durationRaw) ? Math.round(durationRaw) : 14;
  const fallbackEndDate = addDays(startDate, Math.max(1, requestedDuration) - 1);
  const endDate = endDateRaw.match(/^\d{4}-\d{2}-\d{2}$/) ? endDateRaw : fallbackEndDate;
  const duration = inclusiveDaysBetween(startDate, endDate);

  if (duration < 1) {
    return NextResponse.json({ error: 'End date must be on or after start date' }, { status: 400 });
  }

  if (duration > 90) {
    return NextResponse.json({ error: 'Calendar range cannot exceed 90 days' }, { status: 400 });
  }

  const totalPosts = duration <= 7 ? 10 : duration <= 14 ? 16 : duration <= 30 ? 26 : Math.min(40, Math.ceil(duration * 0.8));

  const brandContext = bk.businessName || bk.industry || bk.tone
    ? `\nBrand Kit: name="${bk.businessName || ''}", industry="${bk.industry || industry}", tone="${bk.tone || 'professional'}", visualStyle="${bk.visualStyle || 'modern'}", primaryColor="${bk.primaryColor || '#0891b2'}", accentColor="${bk.accentColor || '#00d9ff'}"`
    : '';

  const systemPrompt = `You are an expert social media marketing strategist specialising in South African and emerging market businesses. You generate highly creative, strategically sequenced content calendars. Respond ONLY with valid JSON — no markdown, no explanation.${brandContext}${brandFactsPromptContext(brandFacts)}`;

  const userPrompt = `Generate a ${duration}-day content calendar (${startDate} to ${endDate}).

Business: ${businessDescription.slice(0, MAX_DESC_LENGTH)}
Industry: ${industry}
Campaign Goal: ${campaignGoal}
Campaign Type: ${campaignType}

Generate exactly ${totalPosts} items, strategically distributed across the date range. Use a phased structure:
- Phase 1 "Awareness" (~30% of posts): introduce the brand/campaign
- Phase 2 "Engagement" (~40% of posts): build connection, share value
- Phase 3 "Conversion" (~30% of posts): drive action, promote offers

Rules:
- platform must be one of: instagram, facebook, whatsapp, twitter, linkedin, multi
- contentType must be one of: post, story, flyer, promotion, engagement, announcement, countdown
- format must be one of: square, story, banner, flyer
- Include at least 2 story formats and 2 flyer formats
- Distribute posts across different days -- no more than 2 posts on the same date
- Captions must be engaging, include emojis naturally (2-4 per caption), feel authentic for South African/African markets
- Hashtags: 5-7 per post, mix popular + niche + local tags
- imagePrompt: cinematic, photorealistic, detailed prompt for AI image generation
- promotionalAngle: 1-sentence marketing hook
- headline: max 8 words, punchy

Return this exact JSON structure:
{
  "campaignName": "string",
  "theme": {
    "primaryMessage": "string (core campaign message, 1 sentence)",
    "visualStyle": "string",
    "tone": "string"
  },
  "phases": ["Phase 1: Awareness", "Phase 2: Engagement", "Phase 3: Conversion"],
  "items": [
    {
      "id": "item_1",
      "date": "YYYY-MM-DD",
      "dayOfWeek": "Monday",
      "platform": "instagram",
      "contentType": "post",
      "headline": "string",
      "caption": "string",
      "hashtags": ["#tag1"],
      "cta": "string (3-5 words)",
      "visualTheme": "string (brief visual direction)",
      "imagePrompt": "string (detailed AI image prompt)",
      "format": "square",
      "promotionalAngle": "string",
      "phase": "Awareness"
    }
  ]
}`;

  try {
    const { client: openai } = openAIConfig;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.82,
      max_tokens: 5000,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) {
      return NextResponse.json({ error: 'No content generated. Please try again.' }, { status: 500 });
    }

    let calendar: Record<string, unknown>;
    try {
      calendar = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Failed to parse AI response. Please try again.' }, { status: 500 });
    }

    if (!Array.isArray(calendar.items)) {
      return NextResponse.json({ error: 'Invalid calendar structure returned by AI.' }, { status: 500 });
    }

    const items = (calendar.items as Record<string, unknown>[]).map((item, i) => ({
      id: typeof item.id === 'string' ? item.id : `item_${i + 1}`,
      date: typeof item.date === 'string' && item.date.match(/^\d{4}-\d{2}-\d{2}$/) ? item.date : startDate,
      dayOfWeek: typeof item.dayOfWeek === 'string' ? item.dayOfWeek : 'Monday',
      platform: typeof item.platform === 'string' ? item.platform : 'instagram',
      contentType: typeof item.contentType === 'string' ? item.contentType : 'post',
      headline: typeof item.headline === 'string' ? item.headline : 'Campaign Post',
      caption: typeof item.caption === 'string' ? item.caption : '',
      hashtags: Array.isArray(item.hashtags) ? item.hashtags.filter((h): h is string => typeof h === 'string') : [],
      cta: typeof item.cta === 'string' ? item.cta : 'Learn More',
      visualTheme: typeof item.visualTheme === 'string' ? item.visualTheme : '',
      imagePrompt: typeof item.imagePrompt === 'string' ? item.imagePrompt : '',
      format: typeof item.format === 'string' ? item.format : 'square',
      promotionalAngle: typeof item.promotionalAngle === 'string' ? item.promotionalAngle : '',
      phase: typeof item.phase === 'string' ? item.phase : 'General',
      status: 'planned',
    }));

    const themeRaw = calendar.theme && typeof calendar.theme === 'object' ? calendar.theme as Record<string, unknown> : {};
    const themeStr = typeof calendar.theme === 'string'
      ? calendar.theme
      : (typeof themeRaw.primaryMessage === 'string' ? themeRaw.primaryMessage : 'AI-generated campaign');

    // Build phase objects from the AI's string array or use defaults
    const phaseNames = Array.isArray(calendar.phases)
      ? calendar.phases.filter((p): p is string => typeof p === 'string').map((s) => s.replace(/^Phase \d+:\s*/i, '').trim())
      : ['Awareness', 'Engagement', 'Conversion'];
    const phaseWeights = [0.3, 0.4, 0.3];
    const totalDays = duration;
    let dayOffset = 0;
    const phases = phaseNames.map((name, i) => {
      const pct = phaseWeights[i] ?? 1 / phaseNames.length;
      const phaseDays = Math.round(totalDays * pct);
      const phaseStart = addDays(startDate, dayOffset);
      const phaseEnd = addDays(startDate, dayOffset + phaseDays - 1);
      dayOffset += phaseDays;
      return {
        name,
        start: phaseStart,
        end: phaseEnd,
        focus: name === 'Awareness' ? 'Introduce your brand and build recognition'
          : name === 'Engagement' ? 'Build community and share value'
          : 'Drive action and convert interest to sales',
        percentage: Math.round(pct * 100),
      };
    });

    return NextResponse.json({
      campaignName: typeof calendar.campaignName === 'string' ? calendar.campaignName : 'Marketing Campaign',
      theme: themeStr,
      phases,
      startDate,
      endDate,
      industry,
      goal: campaignGoal,
      duration,
      items,
    });
  } catch (error) {
    const classified = classifyOpenAIError(error);
    console.error('[calendar] Generation error:', {
      message: getErrorMessage(error),
      classified,
      details: getOpenAIErrorDetails(error),
    });
    return openAIJsonError(classified.message, classified.status, classified.code, classified.serverConfigurationIssue);
  }
}
