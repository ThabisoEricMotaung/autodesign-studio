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

const getErrorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);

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

export default function Generator({ onGenerationComplete, onImportComplete, onGenerationStart, selectedTemplate, onTemplateChange, brandKit }: {
  onGenerationComplete?: (result: GenerationResult) => void;
  onImportComplete?: (result: GenerationResult) => void;
  onGenerationStart?: () => void;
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
  const templateOptions = TEMPLATE_OPTIONS_BY_TYPE[type] ?? TEMPLATE_OPTIONS_BY_TYPE.flyer;
  const activeTemplate = selectedTemplate || templateOptions[0].value;

  useEffect(() => {
    if (!templateOptions.some((option) => option.value === activeTemplate)) {
      onTemplateChange?.(templateOptions[0].value);
    }
  }, [activeTemplate, onTemplateChange, templateOptions]);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;

    onGenerationStart?.();
    setLoading(true);
    setError('');
    setResult(null);

    try {
      let enhancedPrompt = prompt;
      
      // Include brand kit information in the prompt if available
      if (brandKit?.businessName?.trim()) {
        enhancedPrompt = [
          `Create this design for the brand "${brandKit.businessName.trim()}".`,
          `Use the brand name in the flyer copy where it feels natural.`,
          `Brand colors: primary ${brandKit.primaryColor}, secondary ${brandKit.secondaryColor}, accent ${brandKit.accentColor}.`,
          `Preferred font style: ${brandKit.fontStyle}.`,
          `Design request: ${prompt}`,
        ].join('\n');
      }

      const response = await fetch('/api/generate', {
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
      });

      const data = await response.json();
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
        setError(`Generation failed: ${message}`);
        return;
      }

      if (data.error) {
        console.error('Generation API returned error:', {
          error: data.error,
          responseStatus: response.status,
          responseData: data,
        });
        setError(`Generation failed: ${data.error}`);
        return;
      }

      const imagePipeline = createGeneratedImageBlobUrl(data);
      const finalImageSrc = imagePipeline.src;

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
        const imageMessage = imagePipeline.error || data.imageError || 'Generation response did not include image data.';
        console.error('Generated image missing', {
          imageMessage,
          responseStatus: response.status,
          responseData: data,
          blobCreationError: imagePipeline.error,
        });
        setError(imageMessage);
        return;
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

      const { b64_json: _b64Json, url: _imageUrl, ...stateData } = data;
      const resultWithPrompt = { ...stateData, imageUrl: finalImageSrc, generatedImage: finalImageSrc, finalImageSrc, sourcePrompt: prompt };
      setResult(resultWithPrompt);
      onGenerationComplete?.(resultWithPrompt);
    } catch (err) {
      const message = getErrorMessage(err);
      console.error('Generation exception:', {
        message,
        exception: err,
      });
      setError(message);
    } finally {
      setLoading(false);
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
    <div className="max-w-4xl mx-auto p-6">
      <div className="rounded-[2rem] border border-white/10 bg-slate-950/60 p-6 shadow-[0_30px_80px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-cyan-300/80">Create AI Design</p>
            <h2 className="mt-3 text-2xl font-semibold text-white">Instant design generation</h2>
          </div>
          <div className="hidden rounded-full bg-white/10 px-4 py-2 text-sm text-slate-200 sm:block">
            {type.charAt(0).toUpperCase() + type.slice(1)} mode
          </div>
        </div>

        <div className="space-y-5 mb-6">
          <div>
            <label className="block text-sm font-medium text-slate-200 mb-2">Mode</label>
            <DarkDropdown
              value={mode}
              options={MODE_OPTIONS}
              onChange={setMode}
              ariaLabel="Creation Mode"
            />
          </div>

          {mode === 'generate' ? (
            <>
          <div>
            <label className="block text-sm font-medium text-slate-200 mb-2">Design Type</label>
            <DarkDropdown
              value={type}
              options={DESIGN_TYPE_OPTIONS}
              onChange={setType}
              ariaLabel="Design Type"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-200 mb-2">
              {DESIGN_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? 'Design'} Template
            </label>
            <FlyerTemplateDropdown
              value={activeTemplate}
              onChange={onTemplateChange}
              options={templateOptions}
              modeLabel={DESIGN_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? 'Design'}
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <div className="relative flex items-center gap-2">
                <label className="block text-sm font-medium text-slate-200">Prompt</label>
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
                    <p className="mt-3 text-slate-300">Natural language: "Create a bold poster for a Saturday jazz night with warm lighting, premium feel, and a clear book now CTA."</p>
                    <p className="mt-2 text-slate-300">Keywords: "youth soccer registration, energetic, blue and yellow, smiling players, early bird offer."</p>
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
              placeholder="Describe your design idea..."
              className="h-32 w-full rounded-[1.5rem] border border-white/15 bg-white/10 px-4 py-4 text-white placeholder:text-slate-400 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20 resize-none"
            />
          </div>

          <button
            onClick={handleGenerate}
            disabled={loading || !prompt.trim()}
            className="w-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-6 py-3 text-base font-semibold text-white shadow-[0_22px_60px_rgba(56,189,248,0.22)] transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Generating...' : 'Generate Design'}
          </button>
            </>
          ) : (
            <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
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
