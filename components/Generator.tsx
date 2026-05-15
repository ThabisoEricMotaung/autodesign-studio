'use client';

import { useEffect, useRef, useState } from 'react';
import type { BrandKit } from './FlyerEditor';
import DarkDropdown from './DarkDropdown';

interface GenerationResult {
  header: string;
  headline: string;
  details: string;
  cta: string;
  imagePrompt: string;
  sourcePrompt?: string;
  imageUrl?: string;
  generatedImage?: string;
  finalImageSrc?: string;
  imageError?: string;
  importedImageUrl?: string;
  supportImageUrl?: string;
}

type ImagePipelineResult = {
  src?: string;
  error?: string;
};

export type FlyerTemplate = 'default' | 'luxury' | 'nightclub' | 'restaurant' | 'corporate' | 'street';

const MAX_PROMPT_LENGTH = 1200;
const MAX_IMPORT_FILE_SIZE = 8 * 1024 * 1024;
const GENERATION_TIMEOUT_MS = 90000;
const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';
const SAFE_IMPORT_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

const MODE_OPTIONS = [
  { value: 'generate', label: 'Generate from Prompt' },
  { value: 'import', label: 'Import & Enhance' },
];

const DESIGN_TYPE_OPTIONS = [
  { value: 'flyer', label: 'Flyer' },
  { value: 'poster', label: 'Poster' },
  { value: 'social', label: 'Social Media' },
];

const EVENT_TYPE_OPTIONS = [
  { value: 'Rooftop Party', label: 'Rooftop Party' },
  { value: 'Luxury Networking', label: 'Luxury Networking' },
  { value: 'Jazz Night', label: 'Jazz Night' },
  { value: 'Fashion Event', label: 'Fashion Event' },
  { value: 'Club Launch', label: 'Club Launch' },
  { value: 'Restaurant Promo', label: 'Restaurant Promo' },
];

const MOOD_OPTIONS = [
  { value: 'Luxury', label: 'Luxury' },
  { value: 'Energetic', label: 'Energetic' },
  { value: 'Elegant', label: 'Elegant' },
  { value: 'Sunset', label: 'Sunset' },
  { value: 'Futuristic', label: 'Futuristic' },
  { value: 'Romantic', label: 'Romantic' },
];

const VISUAL_STYLE_OPTIONS = [
  { value: 'Cinematic', label: 'Cinematic' },
  { value: 'Editorial', label: 'Editorial' },
  { value: 'Minimalist', label: 'Minimalist' },
  { value: 'Luxury Photography', label: 'Luxury Photography' },
  { value: 'Neon Nightlife', label: 'Neon Nightlife' },
  { value: 'Corporate Premium', label: 'Corporate Premium' },
];

const AUDIENCE_OPTIONS = [
  { value: 'Young professionals', label: 'Young professionals' },
  { value: 'VIP guests', label: 'VIP guests' },
  { value: 'Local food lovers', label: 'Local food lovers' },
  { value: 'Creative community', label: 'Creative community' },
  { value: 'Corporate teams', label: 'Corporate teams' },
  { value: 'Nightlife crowd', label: 'Nightlife crowd' },
];

const COLOR_THEME_OPTIONS = [
  { value: 'Deep navy, warm gold, soft ivory', label: 'Navy + Gold' },
  { value: 'Warm purple, muted orange, black', label: 'Purple + Orange' },
  { value: 'Charcoal, champagne, emerald', label: 'Champagne Green' },
  { value: 'Midnight blue, neon cyan, magenta', label: 'Neon Night' },
  { value: 'Cream, terracotta, espresso', label: 'Editorial Warm' },
  { value: 'Black, silver, electric blue', label: 'Premium Tech' },
];

const PROMPT_EXAMPLES = [
  {
    eventType: 'Jazz Night',
    mood: 'Elegant',
    location: 'downtown lounge',
    audience: 'Creative community',
    visualStyle: 'Cinematic',
    headline: 'Midnight Jazz Sessions',
    cta: 'Reserve Now',
    colorTheme: 'Deep navy, warm gold, soft ivory',
  },
  {
    eventType: 'Rooftop Party',
    mood: 'Sunset',
    location: 'city rooftop',
    audience: 'Young professionals',
    visualStyle: 'Luxury Photography',
    headline: 'Golden Hour Social',
    cta: 'Book Your Spot',
    colorTheme: 'Warm purple, muted orange, black',
  },
  {
    eventType: 'Restaurant Promo',
    mood: 'Romantic',
    location: 'boutique restaurant',
    audience: 'Local food lovers',
    visualStyle: 'Editorial',
    headline: 'Dinner Under The Lights',
    cta: 'Book A Table',
    colorTheme: 'Cream, terracotta, espresso',
  },
] as const;

const getErrorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);

const readJsonResponse = async (response: Response) => {
  try {
    return await response.json();
  } catch (error) {
    const message = `Failed to parse generation API response: ${getErrorMessage(error)}`;
    console.error(message, {
      status: response.status,
      ok: response.ok,
      error,
    });
    throw new Error(message);
  }
};

const fetchWithTimeout = async (url: string, options: RequestInit, timeoutMs: number) => {
  const externalSignal = options.signal;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => {
    controller.abort(new DOMException(`Generation request timed out after ${Math.round(timeoutMs / 1000)} seconds.`, 'TimeoutError'));
  }, timeoutMs);

  const abortFromExternalSignal = () => {
    controller.abort(externalSignal instanceof AbortSignal ? externalSignal.reason : undefined);
  };

  if (externalSignal instanceof AbortSignal) {
    if (externalSignal.aborted) {
      abortFromExternalSignal();
    } else {
      externalSignal.addEventListener('abort', abortFromExternalSignal, { once: true });
    }
  }

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) {
      const reason = controller.signal.reason;
      const message = reason instanceof Error && reason.message
        ? reason.message
        : 'Generation request was cancelled or timed out.';
      throw new Error(message);
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
    if (externalSignal instanceof AbortSignal) {
      externalSignal.removeEventListener('abort', abortFromExternalSignal);
    }
  }
};

const createBlobUrlFromBase64 = (base64: string): ImagePipelineResult => {
  console.log('base64 received');
  console.log('base64 length', base64.length);

  let cleanBase64 = '';
  try {
    cleanBase64 = base64.replace(/[\r\n\s]/g, '');
    console.log('base64 normalized length', cleanBase64.length);
  } catch (error) {
    const message = `Base64 normalization failed: ${getErrorMessage(error)}`;
    console.error(message, { error });
    return { error: message };
  }

  let binaryString = '';
  try {
    binaryString = window.atob(cleanBase64);
    console.log('atob decoded length', binaryString.length);
  } catch (error) {
    const message = `Base64 conversion failed in atob(): ${getErrorMessage(error)}`;
    console.error(message, {
      error,
      base64Length: base64.length,
      normalizedLength: cleanBase64.length,
      first100: cleanBase64.slice(0, 100),
    });
    return { error: message };
  }

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(binaryString.length);
    for (let index = 0; index < binaryString.length; index += 1) {
      bytes[index] = binaryString.charCodeAt(index);
    }
    console.log('Uint8Array conversion complete', { byteLength: bytes.byteLength });
  } catch (error) {
    const message = `Uint8Array conversion failed: ${getErrorMessage(error)}`;
    console.error(message, { error, binaryLength: binaryString.length });
    return { error: message };
  }

  let blob: Blob;
  try {
    const imageBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    blob = new Blob([imageBuffer], { type: 'image/png' });
    console.log('blob created');
    console.log('blob size', blob.size);
  } catch (error) {
    const message = `Blob creation failed: ${getErrorMessage(error)}`;
    console.error(message, { error, byteLength: bytes.byteLength });
    return { error: message };
  }

  try {
    const blobUrl = URL.createObjectURL(blob);
    console.log('blob url created', blobUrl);
    console.log('blob url generated', blobUrl);
    return { src: blobUrl };
  } catch (error) {
    const message = `Blob URL creation failed: ${getErrorMessage(error)}`;
    console.error(message, { error, blobSize: blob.size });
    return { error: message };
  }
};

const createGeneratedImageBlobUrl = (data: Partial<GenerationResult> & { b64_json?: unknown; url?: unknown }): ImagePipelineResult => {
  if (typeof data.b64_json === 'string' && data.b64_json) {
    return createBlobUrlFromBase64(data.b64_json);
  }

  const rawSource = typeof data.finalImageSrc === 'string' && data.finalImageSrc
    ? data.finalImageSrc
    : typeof data.imageUrl === 'string' && data.imageUrl
      ? data.imageUrl
      : typeof data.generatedImage === 'string' && data.generatedImage
        ? data.generatedImage
        : undefined;

  if (rawSource?.startsWith(PNG_DATA_URL_PREFIX)) {
    return createBlobUrlFromBase64(rawSource.slice(PNG_DATA_URL_PREFIX.length));
  }

  return { src: rawSource };
};

const TEMPLATE_OPTIONS_BY_TYPE: Record<string, Array<{ value: FlyerTemplate; label: string }>> = {
  flyer: [
    { value: 'default', label: 'Clean Flyer' },
    { value: 'luxury', label: 'Luxury Flyer' },
    { value: 'restaurant', label: 'Restaurant Flyer' },
  ],
  poster: [
    { value: 'nightclub', label: 'Event Poster' },
    { value: 'corporate', label: 'Corporate Poster' },
    { value: 'street', label: 'Street Poster' },
  ],
  social: [
    { value: 'default', label: 'Social Promo' },
    { value: 'luxury', label: 'Premium Social' },
    { value: 'corporate', label: 'Business Social' },
  ],
};

function FlyerTemplateDropdown({
  value,
  onChange,
  options,
  modeLabel,
}: {
  value: FlyerTemplate;
  onChange?: (template: FlyerTemplate) => void;
  options: Array<{ value: FlyerTemplate; label: string }>;
  modeLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    window.addEventListener('pointerdown', closeOnOutsideClick);
    return () => window.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [open]);

  const chooseTemplate = (template: FlyerTemplate) => {
    onChange?.(template);
    setOpen(false);
  };

  return (
    <div ref={dropdownRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${modeLabel} Template`}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-3 rounded-3xl border border-white/15 bg-slate-950/75 px-4 py-3 text-left text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] outline-none transition hover:bg-slate-900/80 focus:border-cyan-300/60 focus:bg-slate-950/90 focus:ring-2 focus:ring-cyan-300/25"
      >
        <span>{selectedOption.label}</span>
        <span className={`text-xs text-cyan-200 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true">v</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={`${modeLabel} Template options`}
          className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-50 overflow-hidden rounded-3xl border border-white/15 bg-slate-950/95 p-1.5 text-white shadow-[0_24px_70px_rgba(15,23,42,0.55)] backdrop-blur-3xl"
        >
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => chooseTemplate(option.value as FlyerTemplate)}
                className={`w-full rounded-2xl px-3 py-2.5 text-left text-sm transition ${
                  selected
                    ? 'bg-gradient-to-r from-cyan-400/30 to-violet-500/30 text-white ring-1 ring-cyan-300/30'
                    : 'text-slate-200 hover:bg-gradient-to-r hover:from-cyan-400/20 hover:to-violet-500/20 hover:text-white'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function Generator({ onGenerationComplete, onImportComplete, onGenerationStart, onGenerationEnd, selectedTemplate, onTemplateChange, brandKit }: {
  onGenerationComplete?: (result: GenerationResult) => void;
  onImportComplete?: (result: GenerationResult) => void;
  onGenerationStart?: () => void;
  onGenerationEnd?: () => void;
  selectedTemplate?: FlyerTemplate;
  onTemplateChange?: (template: FlyerTemplate) => void;
  brandKit?: BrandKit;
}) {
  const [prompt, setPrompt] = useState('');
  const [type, setType] = useState('flyer');
  const [mode, setMode] = useState('generate');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [error, setError] = useState('');
  const [promptHelpOpen, setPromptHelpOpen] = useState(false);
  const [eventType, setEventType] = useState(EVENT_TYPE_OPTIONS[0].value);
  const [mood, setMood] = useState(MOOD_OPTIONS[0].value);
  const [location, setLocation] = useState('');
  const [targetAudience, setTargetAudience] = useState(AUDIENCE_OPTIONS[0].value);
  const [visualStyle, setVisualStyle] = useState(VISUAL_STYLE_OPTIONS[0].value);
  const [headline, setHeadline] = useState('');
  const [cta, setCta] = useState('');
  const [colorTheme, setColorTheme] = useState(COLOR_THEME_OPTIONS[0].value);
  const activeGenerationIdRef = useRef(0);
  const activeGenerationControllerRef = useRef<AbortController | null>(null);
  const templateOptions = TEMPLATE_OPTIONS_BY_TYPE[type] ?? TEMPLATE_OPTIONS_BY_TYPE.flyer;
  const activeTemplate = selectedTemplate || templateOptions[0].value;

  useEffect(() => {
    if (!templateOptions.some((option) => option.value === activeTemplate)) {
      onTemplateChange?.(templateOptions[0].value);
    }
  }, [activeTemplate, onTemplateChange, templateOptions]);

  const buildSmartPrompt = () => [
    `Create a ${type} for a ${eventType}.`,
    `Mood: ${mood}.`,
    location.trim() ? `Location or venue: ${location.trim()}.` : '',
    `Target audience: ${targetAudience}.`,
    `Visual style: ${visualStyle}.`,
    headline.trim() ? `Use or improve this headline: "${headline.trim()}".` : '',
    cta.trim() ? `Use this CTA: "${cta.trim()}".` : '',
    `Color theme: ${colorTheme}.`,
    'Make it polished, premium, beginner-friendly, and ready for real-world promotion.',
  ].filter(Boolean).join('\n');

  const activePrompt = prompt.trim() || buildSmartPrompt();

  const applyPromptExample = (example: typeof PROMPT_EXAMPLES[number]) => {
    setEventType(example.eventType);
    setMood(example.mood);
    setLocation(example.location);
    setTargetAudience(example.audience);
    setVisualStyle(example.visualStyle);
    setHeadline(example.headline);
    setCta(example.cta);
    setColorTheme(example.colorTheme);
    setPrompt([
      `Create a ${type} for ${example.headline}, a ${example.eventType.toLowerCase()} at a ${example.location}.`,
      `Make it feel ${example.mood.toLowerCase()} with ${example.visualStyle.toLowerCase()} visuals for ${example.audience.toLowerCase()}.`,
      `Use a ${example.colorTheme.toLowerCase()} palette and a clear "${example.cta}" CTA.`,
    ].join(' '));
  };

  const generateExamplePrompt = () => applyPromptExample(PROMPT_EXAMPLES[0]);

  const surpriseMe = () => {
    const example = PROMPT_EXAMPLES[Math.floor(Math.random() * PROMPT_EXAMPLES.length)];
    applyPromptExample(example);
  };

  const autoEnhancePrompt = () => {
    setPrompt(buildSmartPrompt());
  };

  const handleGenerate = async () => {
    if (!activePrompt.trim()) return;

    activeGenerationControllerRef.current?.abort(new DOMException('A new generation attempt started.', 'AbortError'));
    const generationId = activeGenerationIdRef.current + 1;
    activeGenerationIdRef.current = generationId;
    const controller = new AbortController();
    activeGenerationControllerRef.current = controller;

    onGenerationStart?.();
    setLoading(true);
    setError('');
    setResult(null);

    try {
      let enhancedPrompt = activePrompt;
      
      // Include brand kit information in the prompt if available
      if (brandKit?.businessName?.trim()) {
        enhancedPrompt = [
          `Create this design for the brand "${brandKit.businessName.trim()}".`,
          `Use the brand name in the flyer copy where it feels natural.`,
          `Brand colors: primary ${brandKit.primaryColor}, secondary ${brandKit.secondaryColor}, accent ${brandKit.accentColor}.`,
          `Preferred font style: ${brandKit.fontStyle}.`,
          `Design request: ${activePrompt}`,
        ].join('\n');
      }

      const response = await fetchWithTimeout('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          prompt: enhancedPrompt, 
          type,
          template: activeTemplate,
          brandKit: brandKit ? {
            businessName: brandKit.businessName,
            primaryColor: brandKit.primaryColor,
            secondaryColor: brandKit.secondaryColor,
            accentColor: brandKit.accentColor,
            fontStyle: brandKit.fontStyle,
          } : undefined
        }),
        signal: controller.signal,
      }, GENERATION_TIMEOUT_MS);

      const data = await readJsonResponse(response);
      console.log('Generation API HTTP response', {
        status: response.status,
        ok: response.ok,
        data,
      });

      if (!response.ok) {
        const message = data?.error || 'Generation failed';
        console.error('Generation API failed:', {
          message,
          responseStatus: response.status,
          responseData: data,
        });
        if (activeGenerationIdRef.current === generationId) setError(`Generation failed: ${message}`);
        return;
      }

      if (data.error) {
        console.error('Generation API returned error:', {
          error: data.error,
          responseStatus: response.status,
          responseData: data,
        });
        if (activeGenerationIdRef.current === generationId) setError(`Generation failed: ${data.error}`);
        return;
      }

      const imagePipeline = createGeneratedImageBlobUrl(data);
      const finalImageSrc = imagePipeline.src;
      const imageWarning = imagePipeline.error || data.imageError || (!finalImageSrc ? 'Image generation failed, but the flyer text was created.' : '');

      console.log('Generate browser response shape', {
        keys: Object.keys(data || {}),
        returnedAsB64Json: Boolean(data?.b64_json),
        returnedAsUrl: Boolean(data?.url),
        returnedAsImageUrl: Boolean(data?.imageUrl),
        returnedAsGeneratedImage: Boolean(data?.generatedImage),
        returnedAsFinalImageSrc: Boolean(data?.finalImageSrc),
        finalImageSrcType: typeof finalImageSrc,
        finalImageSrcFirst100: finalImageSrc ? finalImageSrc.slice(0, 100) : '',
        finalImageSrcLength: finalImageSrc?.length ?? 0,
        startsWithBlobUrl: Boolean(finalImageSrc?.startsWith('blob:')),
        hasLineBreaks: Boolean(finalImageSrc && /[\r\n]/.test(finalImageSrc)),
      });

      if (!finalImageSrc) {
        const imageMessage = imageWarning || 'Generation response did not include image data.';
        console.error('Generated image missing', {
          imageMessage,
          responseStatus: response.status,
          responseData: data,
          blobCreationError: imagePipeline.error,
        });
        if (activeGenerationIdRef.current === generationId) setError(imageMessage);
      }

      if (imagePipeline.error) {
        console.error('Image processing reported an error despite image source resolution', {
          imageProcessingError: imagePipeline.error,
          responseStatus: response.status,
          responseData: data,
        });
      }
      if (data.imageError) {
        console.error('Image API returned imageError but Blob processing succeeded', {
          imageError: data.imageError,
          responseStatus: response.status,
          responseData: data,
        });
      }

      const stateData = { ...data };
      delete stateData.b64_json;
      delete stateData.url;
      const resultWithPrompt = {
        ...stateData,
        imageUrl: finalImageSrc,
        generatedImage: finalImageSrc,
        finalImageSrc,
        imageError: imageWarning || stateData.imageError,
        sourcePrompt: activePrompt,
      };
      if (activeGenerationIdRef.current === generationId) {
        setResult(resultWithPrompt);
        onGenerationComplete?.(resultWithPrompt);
      }
    } catch (err) {
      const message = getErrorMessage(err);
      console.error('Generation exception:', {
        message,
        exception: err,
      });
      if (activeGenerationIdRef.current === generationId) setError(message);
    } finally {
      if (activeGenerationIdRef.current === generationId) {
        setLoading(false);
        activeGenerationControllerRef.current = null;
        onGenerationEnd?.();
      }
    }
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError('');
    setResult(null);

    if (!SAFE_IMPORT_IMAGE_TYPES.has(file.type)) {
      setError('Unsupported file type. Upload a PNG, JPG, JPEG, or WebP image.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_IMPORT_FILE_SIZE) {
      setError('File is too large. Upload an image under 8 MB.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (readerEvent) => {
      const importedImageUrl = readerEvent.target?.result as string;
      if (!SAFE_IMPORT_IMAGE_TYPES.has(importedImageUrl.match(/^data:([^;]+);/)?.[1] || '')) {
        setError('The imported image could not be validated. Please try another file.');
        event.target.value = '';
        return;
      }

      onImportComplete?.({
        header: '',
        headline: '',
        details: '',
        cta: '',
        imagePrompt: '',
        sourcePrompt: `Imported image: ${file.name}`,
        importedImageUrl,
      });
      event.target.value = '';
    };
    reader.onerror = () => {
      setError('Import failed. Please try another image.');
      event.target.value = '';
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="mx-auto max-w-[1600px] p-3 sm:p-4 lg:p-5">
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(251,146,60,0.13),transparent_34%),linear-gradient(135deg,rgba(15,23,42,0.78),rgba(30,27,75,0.56))] p-4 shadow-[0_22px_70px_rgba(15,23,42,0.32)] backdrop-blur-3xl sm:p-5">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200/15 bg-amber-200/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-amber-100">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-300/15 text-[0.65rem]">AI</span>
              Smart Prompt Builder
            </div>
            <h2 className="mt-3 text-2xl font-semibold text-white">Start with simple choices</h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-300">Describe your event in simple words. AI will enhance the design automatically.</p>
          </div>
          <div className="hidden rounded-full bg-white/10 px-4 py-2 text-sm text-slate-200 sm:block">
            {type.charAt(0).toUpperCase() + type.slice(1)} mode
          </div>
        </div>

        <div className="mb-5 grid gap-4 lg:grid-cols-[0.78fr_1.22fr]">
          <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-cyan-300/10 text-xs font-bold text-cyan-100">01</span>
              <div>
                <h3 className="text-sm font-semibold text-white">Setup</h3>
                <p className="text-xs text-slate-400">Choose the canvas and base template.</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-200">Mode</label>
            <DarkDropdown
              value={mode}
              options={MODE_OPTIONS}
              onChange={setMode}
              ariaLabel="Creation Mode"
            />
          </div>

          {mode === 'generate' && (
            <>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-200">Design Type</label>
            <DarkDropdown
              value={type}
              options={DESIGN_TYPE_OPTIONS}
              onChange={setType}
              ariaLabel="Design Type"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-200">
              {DESIGN_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? 'Design'} Template
            </label>
            <FlyerTemplateDropdown
              value={activeTemplate}
              onChange={onTemplateChange}
              options={templateOptions}
              modeLabel={DESIGN_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? 'Design'}
            />
          </div>
            </>
          )}
            </div>
          </div>

          {mode === 'generate' ? (
          <div className="rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_bottom_right,rgba(168,85,247,0.16),transparent_34%),rgba(15,23,42,0.44)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <div className="mb-3 flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-violet-300/10 text-xs font-bold text-violet-100">02</span>
                <div>
                  <h3 className="text-sm font-semibold text-white">Guided Brief</h3>
                  <p className="text-xs text-slate-400">Fill what you know. The rest can stay as defaults.</p>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={generateExamplePrompt} className="rounded-full border border-amber-200/20 bg-amber-200/10 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-200/15">Example</button>
                <button type="button" onClick={surpriseMe} className="rounded-full border border-violet-200/20 bg-violet-200/10 px-3 py-1.5 text-xs font-semibold text-violet-100 transition hover:bg-violet-200/15">Surprise Me</button>
                <button type="button" onClick={autoEnhancePrompt} className="rounded-full border border-cyan-200/20 bg-cyan-200/10 px-3 py-1.5 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-200/15">Auto Enhance</button>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Event Type</label>
                <DarkDropdown value={eventType} options={EVENT_TYPE_OPTIONS} onChange={setEventType} ariaLabel="Event Type" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Mood</label>
                <DarkDropdown value={mood} options={MOOD_OPTIONS} onChange={setMood} ariaLabel="Mood" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Visual Style</label>
                <DarkDropdown value={visualStyle} options={VISUAL_STYLE_OPTIONS} onChange={setVisualStyle} ariaLabel="Visual Style" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Color Theme</label>
                <DarkDropdown value={colorTheme} options={COLOR_THEME_OPTIONS} onChange={setColorTheme} ariaLabel="Color Theme" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Location</label>
                <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Venue, city, rooftop..." className="w-full rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Target Audience</label>
                <DarkDropdown value={targetAudience} options={AUDIENCE_OPTIONS} onChange={setTargetAudience} ariaLabel="Target Audience" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Headline</label>
                <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Optional headline" className="w-full rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">CTA</label>
                <input value={cta} onChange={(e) => setCta(e.target.value)} placeholder="Reserve Now" className="w-full rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20" />
              </div>
            </div>

          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <div className="relative flex items-center gap-2">
                <label className="block text-sm font-medium text-slate-200">Final Prompt</label>
                <button
                  type="button"
                  aria-label="Prompt writing help"
                  aria-expanded={promptHelpOpen}
                  onClick={() => setPromptHelpOpen((current) => !current)}
                  onMouseEnter={() => setPromptHelpOpen(true)}
                  className="flex h-5 w-5 items-center justify-center rounded-full border border-cyan-300/40 bg-cyan-300/10 text-xs font-bold text-cyan-200 transition hover:bg-cyan-300/20"
                >
                  i
                </button>
                {promptHelpOpen && (
                  <div
                    onMouseLeave={() => setPromptHelpOpen(false)}
                    className="absolute left-0 top-7 z-40 w-[min(22rem,calc(100vw-3rem))] rounded-2xl border border-white/15 bg-slate-950/95 p-4 text-sm text-slate-200 shadow-[0_22px_60px_rgba(15,23,42,0.45)]"
                  >
                    <p className="font-semibold text-white">Write what the design should communicate, who it is for, and the mood.</p>
                    <p className="mt-3 text-slate-300">Natural language: &quot;Create a bold poster for a Saturday jazz night with warm lighting, premium feel, and a clear book now CTA.&quot;</p>
                    <p className="mt-2 text-slate-300">Keywords: &quot;youth soccer registration, energetic, blue and yellow, smiling players, early bird offer.&quot;</p>
                  </div>
                )}
              </div>
              <span className={`text-xs ${prompt.length > MAX_PROMPT_LENGTH * 0.9 ? 'text-amber-200' : 'text-slate-400'}`}>
                {prompt.length}/{MAX_PROMPT_LENGTH}
              </span>
            </div>
            <textarea
              value={prompt}
              maxLength={MAX_PROMPT_LENGTH}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={buildSmartPrompt()}
              className="h-28 w-full resize-none rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20"
            />
          </div>

          <button
            onClick={handleGenerate}
            disabled={loading || !activePrompt.trim()}
            className="mt-4 w-full rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-violet-500 px-6 py-3 text-base font-semibold text-white shadow-[0_22px_60px_rgba(251,146,60,0.22)] transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Generating...' : 'Generate Design'}
          </button>
          </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 lg:col-span-2">
              <label className="block text-sm font-medium text-slate-200 mb-2">Upload Existing Design</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleImport}
                className="w-full text-sm text-slate-300 file:mr-4 file:rounded-2xl file:border-0 file:bg-cyan-400/20 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-cyan-300 hover:file:bg-cyan-400/30"
              />
              <p className="mt-3 text-sm text-slate-400">
                Upload a PNG, JPG, JPEG, or WebP under 8 MB. The image opens in the editor as a movable, resizable layer.
              </p>
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-3xl border border-red-500/10 bg-red-500/10 p-4 text-red-200">
            <p>{error}</p>
          </div>
        )}

        {result && (
          <div className="rounded-3xl border border-cyan-300/15 bg-cyan-300/10 p-4 text-sm text-cyan-100">
            Generated copy and image direction are loaded in the editor below.
          </div>
        )}
      </div>
    </div>
  );
}
