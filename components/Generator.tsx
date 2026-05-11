'use client';

import { useState } from 'react';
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
}

export type FlyerTemplate = 'default' | 'luxury' | 'nightclub' | 'restaurant' | 'corporate' | 'street';

const DESIGN_TYPE_OPTIONS = [
  { value: 'flyer', label: 'Flyer' },
  { value: 'poster', label: 'Poster' },
  { value: 'social', label: 'Social Media' },
];

const FLYER_TEMPLATE_OPTIONS = [
  { value: 'default', label: 'Default' },
  { value: 'luxury', label: 'Luxury' },
  { value: 'nightclub', label: 'Nightclub' },
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'corporate', label: 'Corporate' },
  { value: 'street', label: 'Street/Kasi' },
];

export default function Generator({ onGenerationComplete, onGenerationStart, selectedTemplate, onTemplateChange, brandKit }: {
  onGenerationComplete?: (result: GenerationResult) => void;
  onGenerationStart?: () => void;
  selectedTemplate?: FlyerTemplate;
  onTemplateChange?: (template: FlyerTemplate) => void;
  brandKit?: BrandKit;
}) {
  const [prompt, setPrompt] = useState('');
  const [type, setType] = useState('flyer');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [error, setError] = useState('');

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
      if (!response.ok) {
        const message = data?.error || 'Generation failed';
        console.error('Generation API failed:', message, data);
        setError(`Generation failed: ${message}`);
        return;
      }

      if (data.error) {
        console.error('Generation API returned error:', data.error, data);
        setError(`Generation failed: ${data.error}`);
        return;
      }

      const resultWithPrompt = { ...data, sourcePrompt: prompt };
      setResult(resultWithPrompt);
      onGenerationComplete?.(resultWithPrompt);
    } catch (err) {
      console.error('Generation exception:', err);
      setError('Failed to generate content. Please check your OpenAI API key and try again.');
    } finally {
      setLoading(false);
    }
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
            <label className="block text-sm font-medium text-slate-200 mb-2">Design Type</label>
            <DarkDropdown
              value={type}
              options={DESIGN_TYPE_OPTIONS}
              onChange={setType}
              ariaLabel="Design Type"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-200 mb-2">Flyer Template</label>
            <DarkDropdown
              value={selectedTemplate || 'default'}
              options={FLYER_TEMPLATE_OPTIONS}
              onChange={(nextTemplate) => onTemplateChange?.(nextTemplate as FlyerTemplate)}
              ariaLabel="Flyer Template"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-200 mb-2">Prompt</label>
            <textarea
              value={prompt}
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
        </div>

        {error && (
          <div className="rounded-3xl border border-red-500/10 bg-red-500/10 p-4 text-red-200">
            <p>{error}</p>
          </div>
        )}

        {result && (
          <div className="space-y-5">
            <h3 className="text-lg font-semibold text-white">Generated Design</h3>
            <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-4 space-y-3">
              <div>
                <strong className="text-white">Header:</strong> {result.header}
              </div>
              <div>
                <strong className="text-white">Headline:</strong> {result.headline}
              </div>
              <div>
                <strong className="text-white">Details:</strong> {result.details}
              </div>
              <div>
                <strong className="text-white">CTA:</strong> {result.cta}
              </div>
              <div>
                <strong className="text-white">Image Prompt:</strong> {result.imagePrompt}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
