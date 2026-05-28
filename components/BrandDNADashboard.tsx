'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { CheckCircle2, Fingerprint, Lock, ScanLine, Sparkles, Upload, X } from 'lucide-react';
import type { BrandKit } from './FlyerEditor';
import {
  BRAND_PERSONALITY_MODES,
  DEFAULT_STYLE_LOCKS,
  brandDNAProfileToBrandKit,
  clearBrandDNA,
  loadBrandDNA,
  saveBrandDNA,
  type BrandDNAAsset,
  type BrandDNAProfile,
  type BrandPersonalityMode,
  type BrandStyleLocks,
} from '@/lib/brandDNA';

type Props = {
  userEmail: string;
  workspaceId?: string;
  activeBrandKit: BrandKit;
  onApplyBrandKit: (brandKit: BrandKit) => void;
};

type ImageAnalysis = {
  asset: BrandDNAAsset;
  brightness: number;
  saturation: number;
  contrast: number;
  density: number;
};

const MAX_ASSET_COUNT = 8;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const componentToHex = (value: number) => value.toString(16).padStart(2, '0');
const rgbToHex = (r: number, g: number, b: number) => `#${componentToHex(r)}${componentToHex(g)}${componentToHex(b)}`;

const hexToRgb = (hex: string) => {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
};

const getColorDistance = (a: string, b: string) => {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return Math.sqrt((ca.r - cb.r) ** 2 + (ca.g - cb.g) ** 2 + (ca.b - cb.b) ** 2);
};

const uniquePalette = (colors: string[]) => {
  const result: string[] = [];
  colors.forEach((color) => {
    if (!result.some((existing) => getColorDistance(existing, color) < 38)) result.push(color);
  });
  return result.slice(0, 6);
};

const readFileAsDataURL = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new Error('Could not read brand asset.'));
  reader.readAsDataURL(file);
});

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('Could not analyze this image.'));
  image.src = src;
});

const analyzeImageFile = async (file: File): Promise<ImageAnalysis> => {
  const previewUrl = await readFileAsDataURL(file);
  const image = await loadImage(previewUrl);
  const canvas = document.createElement('canvas');
  const maxSide = 180;
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas scanner is unavailable.');
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const bins = new Map<string, { count: number; r: number; g: number; b: number }>();
  let brightnessTotal = 0;
  let saturationTotal = 0;
  let contrastTotal = 0;
  let previousLuma = 0;
  let edgeCount = 0;
  let sampleCount = 0;

  for (let index = 0; index < pixels.length; index += 16) {
    const alpha = pixels[index + 3];
    if (alpha < 90) continue;
    const r = pixels[index];
    const g = pixels[index + 1];
    const b = pixels[index + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const saturation = max === 0 ? 0 : (max - min) / max;
    const key = `${Math.round(r / 32) * 32}-${Math.round(g / 32) * 32}-${Math.round(b / 32) * 32}`;
    const current = bins.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
    current.count += 1;
    current.r += r;
    current.g += g;
    current.b += b;
    bins.set(key, current);
    brightnessTotal += luma;
    saturationTotal += saturation;
    contrastTotal += Math.abs(luma - previousLuma);
    if (Math.abs(luma - previousLuma) > 42) edgeCount += 1;
    previousLuma = luma;
    sampleCount += 1;
  }

  const palette = [...bins.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 9)
    .map((entry) => rgbToHex(Math.round(entry.r / entry.count), Math.round(entry.g / entry.count), Math.round(entry.b / entry.count)));

  return {
    asset: {
      id: `dna_asset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      type: file.type,
      previewUrl,
      width: image.width,
      height: image.height,
      palette: uniquePalette(palette),
    },
    brightness: sampleCount ? brightnessTotal / sampleCount : 128,
    saturation: sampleCount ? saturationTotal / sampleCount : 0.35,
    contrast: sampleCount ? contrastTotal / sampleCount : 24,
    density: sampleCount ? edgeCount / sampleCount : 0.25,
  };
};

const inferPersonality = (brightness: number, saturation: number, density: number, contrast: number): BrandPersonalityMode => {
  if (brightness < 92 && contrast > 35) return 'Luxury';
  if (saturation < 0.18 && density < 0.22) return 'Minimal';
  if (density > 0.42 && saturation > 0.44) return 'Fitness';
  if (saturation > 0.52 && brightness > 118) return 'Youthful';
  if (contrast > 45 && saturation > 0.35) return 'Tech';
  if (brightness > 150 && saturation < 0.28) return 'Elegant';
  if (density > 0.36) return 'Kasi Vibe';
  return 'Corporate';
};

const inferTypography = (personality: BrandPersonalityMode, density: number): BrandKit['fontStyle'] => {
  if (personality === 'Luxury' || personality === 'Elegant') return 'elegant';
  if (personality === 'Youthful' || personality === 'Kasi Vibe') return 'playful';
  if (personality === 'Fitness' || density > 0.42) return 'bold';
  if (personality === 'Corporate' || personality === 'Tech') return 'modern';
  return 'classic';
};

const buildSuggestions = (profile: BrandDNAProfile, activeBrandKit: BrandKit) => {
  const suggestions: string[] = [];
  if (activeBrandKit.primaryColor && profile.palette[0] && getColorDistance(activeBrandKit.primaryColor, profile.palette[0]) > 95) {
    suggestions.push('This design is using a brighter palette than your saved brand tone.');
  }
  if (activeBrandKit.fontStyle && activeBrandKit.fontStyle !== profile.typographyStyle) {
    suggestions.push('Typography differs from your saved Brand DNA.');
  }
  if (profile.spacing === 'Airy') suggestions.push('Your brand reads best with generous whitespace and calmer layouts.');
  if (profile.spacing === 'Compact') suggestions.push('Your brand can handle denser campaign layouts without losing energy.');
  if (!suggestions.length) suggestions.push('Current brand kit is aligned with your scanned visual identity.');
  return suggestions.slice(0, 3);
};

const createProfileFromAnalysis = (
  analyses: ImageAnalysis[],
  userEmail: string,
  workspaceId: string | undefined,
  activeBrandKit: BrandKit,
  existing?: BrandDNAProfile | null,
): BrandDNAProfile => {
  const brightness = analyses.reduce((sum, item) => sum + item.brightness, 0) / analyses.length;
  const saturation = analyses.reduce((sum, item) => sum + item.saturation, 0) / analyses.length;
  const density = analyses.reduce((sum, item) => sum + item.density, 0) / analyses.length;
  const contrast = analyses.reduce((sum, item) => sum + item.contrast, 0) / analyses.length;
  const personality = existing?.personality ?? inferPersonality(brightness, saturation, density, contrast);
  const typographyStyle = inferTypography(personality, density);
  const palette = uniquePalette(analyses.flatMap((analysis) => analysis.asset.palette));
  const visualTone = brightness < 96 ? 'Dark premium' : saturation > 0.48 ? 'Vibrant expressive' : saturation < 0.18 ? 'Quiet editorial' : 'Balanced premium';
  const spacing = density < 0.22 ? 'Airy' : density > 0.38 ? 'Compact' : 'Balanced';
  const ctaStyle = personality === 'Minimal' ? 'Minimal text' : personality === 'Corporate' || personality === 'Tech' ? 'Sharp button' : personality === 'Fitness' ? 'Bold block' : 'Soft pill';
  const confidence = clamp(Math.round(58 + analyses.length * 9 + Math.min(18, contrast / 3) - (palette.length < 3 ? 12 : 0)), 54, 96);
  const profile: BrandDNAProfile = {
    id: existing?.id ?? `brand_dna_${Date.now()}`,
    userEmail,
    workspaceId,
    palette: palette.length ? palette : [activeBrandKit.primaryColor, activeBrandKit.secondaryColor, activeBrandKit.accentColor],
    typographyStyle,
    spacing,
    ctaStyle,
    visualTone,
    compositionStyle: density > 0.38 ? 'Layered editorial' : brightness > 150 ? 'Open whitespace' : 'Centered campaign hero',
    personality,
    confidence,
    locks: existing?.locks ?? DEFAULT_STYLE_LOCKS,
    assets: [...analyses.map((analysis) => analysis.asset), ...(existing?.assets ?? [])].slice(0, MAX_ASSET_COUNT),
    suggestions: [],
    updatedAt: new Date().toISOString(),
  };
  return { ...profile, suggestions: buildSuggestions(profile, activeBrandKit) };
};

export default function BrandDNADashboard({ userEmail, workspaceId, activeBrandKit, onApplyBrandKit }: Props) {
  const [profile, setProfile] = useState<BrandDNAProfile | null>(null);
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setProfile(loadBrandDNA(userEmail, workspaceId));
  }, [userEmail, workspaceId]);

  const activeSuggestions = useMemo(() => (
    profile ? buildSuggestions(profile, activeBrandKit) : []
  ), [activeBrandKit, profile]);

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).filter((file) => file.type.startsWith('image/')).slice(0, 6);
    if (!files.length) return;
    setScanning(true);
    setMessage('');
    try {
      const analyses = await Promise.all(files.map(analyzeImageFile));
      const nextProfile = createProfileFromAnalysis(analyses, userEmail, workspaceId, activeBrandKit, profile);
      saveBrandDNA(nextProfile);
      setProfile(nextProfile);
      setMessage('Brand DNA scanned and saved.');
    } catch (error) {
      console.error('Brand DNA scan failed', error);
      setMessage(error instanceof Error ? error.message : 'Brand DNA scan failed.');
    } finally {
      setScanning(false);
      event.target.value = '';
    }
  };

  const updateProfile = (updater: (current: BrandDNAProfile) => BrandDNAProfile) => {
    if (!profile) return;
    const updated = saveBrandDNA({ ...updater(profile), updatedAt: new Date().toISOString() });
    setProfile(updated);
  };

  const applyDNA = () => {
    if (!profile) return;
    onApplyBrandKit(brandDNAProfileToBrandKit(profile, activeBrandKit));
    setMessage('Brand DNA applied to the current working brand kit.');
  };

  const resetDNA = () => {
    clearBrandDNA(userEmail, workspaceId);
    setProfile(null);
    setMessage('Brand DNA cleared.');
  };

  return (
    <section className="brand-dna-panel">
      <div className="brand-dna-hero">
        <div>
          <p className="brand-dna-kicker">Brand DNA</p>
          <h3>Identity system</h3>
          <p>Scan logos, screenshots, previous designs, or brand images to keep every generated asset visually consistent.</p>
        </div>
        <div className="brand-dna-score" aria-label={`Style confidence ${profile?.confidence ?? 0}%`}>
          <span>{profile?.confidence ?? 0}%</span>
          <small>Style confidence</small>
        </div>
      </div>

      <div className="brand-dna-actions">
        <button type="button" onClick={() => fileInputRef.current?.click()} disabled={scanning}>
          <Upload className="h-4 w-4" />
          {scanning ? 'Scanning...' : 'Upload brand assets'}
        </button>
        <button type="button" onClick={applyDNA} disabled={!profile}>
          <CheckCircle2 className="h-4 w-4" />
          Apply DNA
        </button>
        {profile && (
          <button type="button" onClick={resetDNA} className="brand-dna-ghost">
            <X className="h-4 w-4" />
            Clear
          </button>
        )}
        <input ref={fileInputRef} type="file" accept="image/*" multiple className="sr-only" onChange={handleFiles} />
      </div>

      {profile ? (
        <div className="brand-dna-grid">
          <article className="brand-dna-card brand-dna-palette-card">
            <div className="brand-dna-card-title">
              <Fingerprint className="h-4 w-4" />
              <span>Palette signature</span>
            </div>
            <div className="brand-dna-palette">
              {profile.palette.map((color) => (
                <span key={color} style={{ backgroundColor: color }} title={color} />
              ))}
            </div>
            <p>{profile.visualTone} | {profile.compositionStyle}</p>
          </article>

          <article className="brand-dna-card">
            <div className="brand-dna-card-title">
              <Sparkles className="h-4 w-4" />
              <span>Typography preview</span>
            </div>
            <div className={`brand-dna-type brand-dna-type-${profile.typographyStyle}`}>
              <strong>Aa</strong>
              <span>{profile.typographyStyle}</span>
            </div>
            <p>CTA style: {profile.ctaStyle}. Spacing rhythm: {profile.spacing}.</p>
          </article>

          <article className="brand-dna-card">
            <div className="brand-dna-card-title">
              <ScanLine className="h-4 w-4" />
              <span>Personality mode</span>
            </div>
            <div className="brand-dna-modes">
              {BRAND_PERSONALITY_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={profile.personality === mode ? 'is-active' : ''}
                  onClick={() => updateProfile((current) => ({ ...current, personality: mode, suggestions: buildSuggestions({ ...current, personality: mode }, activeBrandKit) }))}
                >
                  {mode}
                </button>
              ))}
            </div>
          </article>

          <article className="brand-dna-card">
            <div className="brand-dna-card-title">
              <Lock className="h-4 w-4" />
              <span>Style Lock</span>
            </div>
            <div className="brand-dna-locks">
              {(Object.keys(profile.locks) as Array<keyof BrandStyleLocks>).map((key) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={profile.locks[key]}
                    onChange={() => updateProfile((current) => ({
                      ...current,
                      locks: { ...current.locks, [key]: !current.locks[key] },
                    }))}
                  />
                  <span>{key.replace(/([A-Z])/g, ' $1')}</span>
                </label>
              ))}
            </div>
          </article>

          <article className="brand-dna-card brand-dna-wide">
            <div className="brand-dna-card-title">
              <Sparkles className="h-4 w-4" />
              <span>Consistency coaching</span>
            </div>
            <div className="brand-dna-suggestions">
              {activeSuggestions.map((suggestion) => <p key={suggestion}>{suggestion}</p>)}
            </div>
          </article>

          <article className="brand-dna-card brand-dna-wide">
            <div className="brand-dna-card-title">
              <ScanLine className="h-4 w-4" />
              <span>Scanned assets</span>
            </div>
            <div className="brand-dna-assets">
              {profile.assets.map((asset) => (
                <div key={asset.id}>
                  <img src={asset.previewUrl} alt={asset.name} />
                  <span>{asset.name}</span>
                </div>
              ))}
            </div>
          </article>
        </div>
      ) : (
        <div className="brand-dna-empty">
          <ScanLine className="h-8 w-8" />
          <strong>No Brand DNA yet</strong>
          <span>Upload logos, old flyers, screenshots, or campaign images to scan your visual identity.</span>
        </div>
      )}

      {message && <div className="brand-dna-message" role="status" aria-live="polite">{message}</div>}
    </section>
  );
}
