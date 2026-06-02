'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { toPng } from 'html-to-image';
import type { BrandKit } from './FlyerEditor';
import { getShare, setShareVisibility, shareUrl, upsertShare } from '@/lib/shareStorage';
import { Box, Clapperboard, Copy, Download, Film, ImagePlay, ImagePlus, Link2, Share2, Smartphone, X } from 'lucide-react';
import { SOCIAL_PLATFORMS } from '@/components/SocialPlatformIcons';
import SharePanelPortal from '@/components/SharePanelPortal';

type CampaignData = {
  header: string;
  headline: string;
  details: string;
  cta: string;
  imageUrl?: string;
  generatedImage?: string;
  finalImageSrc?: string;
  imagePrompt?: string;
  sourcePrompt?: string;
};

type CampaignFormat = {
  id: string;
  name: string;
  useCase: string;
  width: number;
  height: number;
  previewWidth: number;
  strategy: 'hero' | 'square' | 'vertical' | 'banner' | 'ticket' | 'header' | 'poster' | 'card';
};

type Props = {
  data: CampaignData;
  brandKit: BrandKit;
};

type CampaignAsset = CampaignFormat & {
  headline: string;
  details: string;
  cta: string;
  eyebrow: string;
};


type CampaignArtworkProps = {
  format: CampaignAsset;
  brandKit: BrandKit;
  brandFont: string;
  imageSrc?: string;
  preview?: boolean;
  previewWidth?: number;
  stablePreview?: boolean;
};

const CAMPAIGN_FORMATS: CampaignFormat[] = [
  { id: 'main-flyer', name: 'Main Flyer', useCase: 'Primary campaign visual', width: 1080, height: 1350, previewWidth: 210, strategy: 'hero' },
  { id: 'instagram-post', name: 'Instagram Post', useCase: '1:1 feed creative', width: 1080, height: 1080, previewWidth: 190, strategy: 'square' },
  { id: 'instagram-story', name: 'Instagram Story', useCase: '9:16 story frame', width: 1080, height: 1920, previewWidth: 150, strategy: 'vertical' },
  { id: 'whatsapp-promo', name: 'WhatsApp Promo', useCase: 'Shareable promo card', width: 1080, height: 1080, previewWidth: 190, strategy: 'card' },
  { id: 'facebook-banner', name: 'Facebook Banner', useCase: 'Wide cover banner', width: 1640, height: 624, previewWidth: 260, strategy: 'banner' },
  { id: 'event-ticket', name: 'Event Ticket', useCase: 'Entry pass layout', width: 1600, height: 700, previewWidth: 260, strategy: 'ticket' },
  { id: 'email-header', name: 'Email Header', useCase: 'Newsletter hero header', width: 1200, height: 420, previewWidth: 260, strategy: 'header' },
  { id: 'print-poster', name: 'Print Poster', useCase: 'High-res print poster', width: 1748, height: 2480, previewWidth: 155, strategy: 'poster' },
  { id: 'mobile-promo-card', name: 'Mobile Promo Card', useCase: 'In-app mobile ad', width: 1080, height: 1350, previewWidth: 190, strategy: 'card' },
];

const PREMIUM_FORMATS = [
  { name: 'Animated GIF', detail: 'Looping product or event teaser', Icon: ImagePlus, accent: 'rgba(34,211,238,0.18)', iconColor: '#67e8f9' },
  { name: 'Motion poster', detail: 'Subtle type and image movement', Icon: Film, accent: 'rgba(139,92,246,0.18)', iconColor: '#c4b5fd' },
  { name: 'Short reel', detail: 'Vertical video-ready campaign cut', Icon: Clapperboard, accent: 'rgba(236,72,153,0.16)', iconColor: '#f9a8d4' },
  { name: 'Story animation', detail: 'Animated story sequence', Icon: Smartphone, accent: 'rgba(251,191,36,0.16)', iconColor: '#fde68a' },
  { name: '3D promo', detail: 'Depth-led promo treatment', Icon: Box, accent: 'rgba(16,185,129,0.16)', iconColor: '#6ee7b7' },
  { name: 'Logo reveal', detail: 'Branded intro or outro moment', Icon: ImagePlay, accent: 'rgba(245,158,11,0.16)', iconColor: '#fcd34d' },
];


const FONT_STACKS: Record<string, string> = {
  modern: 'var(--font-geist-sans), Inter, Arial, Helvetica, sans-serif',
  classic: 'Georgia, "Times New Roman", serif',
  bold: 'Impact, Haettenschweiler, "Arial Black", sans-serif',
  elegant: '"Playfair Display", Georgia, serif',
  playful: '"Trebuchet MS", "Comic Sans MS", cursive',
};

const normalizeCampaignText = (value: string) => value.replace(/\s+/g, ' ').trim();

const toSlug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'campaign';

const dataUrlToBytes = (dataUrl: string) => {
  const [, base64 = ''] = dataUrl.split(',');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const makeCrcTable = () => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
};

const CRC_TABLE = makeCrcTable();

const crc32 = (bytes: Uint8Array) => {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};

const textBytes = (value: string) => new TextEncoder().encode(value);

const u16 = (value: number) => {
  const bytes = new Uint8Array(2);
  new DataView(bytes.buffer).setUint16(0, value, true);
  return bytes;
};

const u32 = (value: number) => {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value, true);
  return bytes;
};

const concatBytes = (parts: Uint8Array[]) => {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(length);
  let offset = 0;
  parts.forEach((part) => {
    output.set(part, offset);
    offset += part.length;
  });
  return output;
};

const createZip = (files: Array<{ name: string; bytes: Uint8Array }>) => {
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  files.forEach((file) => {
    const name = textBytes(file.name);
    const crc = crc32(file.bytes);
    const local = concatBytes([
      u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc),
      u32(file.bytes.length), u32(file.bytes.length), u16(name.length), u16(0), name, file.bytes,
    ]);
    const central = concatBytes([
      u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc),
      u32(file.bytes.length), u32(file.bytes.length), u16(name.length), u16(0), u16(0), u16(0), u16(0),
      u32(0), u32(offset), name,
    ]);
    locals.push(local);
    centrals.push(central);
    offset += local.length;
  });

  const centralDirectory = concatBytes(centrals);
  const end = concatBytes([
    u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length),
    u32(centralDirectory.length), u32(offset), u16(0),
  ]);

  return new Blob([concatBytes([...locals, centralDirectory, end])], { type: 'application/zip' });
};

function CampaignThumbnailImage({ src }: { src: string }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  return (
    <div className="campaign-preview-media" data-export-preview-state={status}>
      <img
        src={src}
        alt=""
        className="absolute inset-0 h-full w-full object-contain"
        onLoad={() => setStatus('ready')}
        onError={() => setStatus('error')}
      />
      {status === 'loading' && <div className="export-preview-skeleton" aria-label="Loading campaign preview" role="status" />}
      {status === 'error' && <p>Preview unavailable</p>}
    </div>
  );
}

function AutoFitCampaignText({
  children,
  className,
  maxLines,
  minimumSize,
  singleLine = false,
  style,
}: {
  children: ReactNode;
  className: string;
  maxLines: number;
  minimumSize: number;
  singleLine?: boolean;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;

    node.style.fontSize = '';
    let size = typeof style?.fontSize === 'number'
      ? style.fontSize
      : Number.parseFloat(window.getComputedStyle(node).fontSize);
    node.style.fontSize = `${size}px`;
    const fits = () => {
      const computed = window.getComputedStyle(node);
      const lineHeight = Number.parseFloat(computed.lineHeight) || size;
      const lines = Math.ceil(node.scrollHeight / lineHeight);
      return (singleLine || lines <= maxLines) && node.scrollWidth <= node.clientWidth + 1;
    };

    while (!fits() && size > minimumSize) {
      size = Math.max(minimumSize, size - 1);
      node.style.fontSize = `${size}px`;
    }
    node.dataset.textSafe = fits() ? 'true' : 'minimum';
  }, [children, maxLines, minimumSize, singleLine, style?.fontSize]);

  return (
    <span
      ref={ref}
      className={`${className} campaign-safe-text${singleLine ? ' campaign-safe-text-single-line' : ''}`}
      data-max-lines={maxLines}
      data-single-line={singleLine ? 'true' : undefined}
      style={style}
    >
      {children}
    </span>
  );
}

function CampaignArtwork({ format, brandKit, brandFont, imageSrc, preview = false, previewWidth, stablePreview = false }: CampaignArtworkProps) {
  const scale = preview ? (previewWidth ?? format.previewWidth) / format.width : 1;
  const isWide = format.width > format.height;

  if (stablePreview) {
    return (
      <div
        className="campaign-stable-artwork relative mx-auto w-full overflow-hidden rounded-2xl bg-slate-950 text-white shadow-[0_18px_55px_rgba(0,0,0,0.28)]"
        style={{
          aspectRatio: `${format.width} / ${format.height}`,
          fontFamily: brandFont,
          containerType: 'inline-size',
        }}
      >
        {imageSrc ? (
          <CampaignThumbnailImage key={imageSrc} src={imageSrc} />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(34,211,238,0.35),transparent_30%),radial-gradient(circle_at_75%_70%,rgba(245,158,11,0.28),transparent_28%)]" />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(2,6,23,0.86),rgba(2,6,23,0.18)_48%,rgba(2,6,23,0.82))]" />
        <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${brandKit.primaryColor}4d, transparent 38%, ${brandKit.accentColor}3d)` }} />
        <div className="absolute inset-0 flex flex-col justify-between gap-[3cqw] p-[clamp(0.65rem,6cqw,1.4rem)]">
          <div>
            <p className="text-[clamp(0.48rem,3.1cqw,0.75rem)] font-semibold uppercase tracking-[0.12em] text-white/75">{format.eyebrow}</p>
            <AutoFitCampaignText className="mt-[4cqw] max-w-[94%] text-[clamp(1rem,9.5cqw,2.4rem)] font-black uppercase leading-[0.9] text-white" maxLines={2} minimumSize={1}>
              {format.headline}
            </AutoFitCampaignText>
            <AutoFitCampaignText className="mt-[4cqw] max-w-[92%] text-[clamp(0.58rem,4cqw,0.92rem)] font-medium leading-[1.28] text-white/80" maxLines={3} minimumSize={1}>
              {format.details}
            </AutoFitCampaignText>
          </div>
          <div className="flex items-end justify-between gap-3">
            <AutoFitCampaignText className="max-w-[72%] rounded-full px-[clamp(0.65rem,4cqw,1rem)] py-[clamp(0.35rem,2cqw,0.5rem)] text-[clamp(0.54rem,3.4cqw,0.86rem)] font-black uppercase text-slate-950" maxLines={1} minimumSize={1} singleLine style={{ backgroundColor: brandKit.accentColor }}>
              {format.cta}
            </AutoFitCampaignText>
            <span className="text-[clamp(0.45rem,2.6cqw,0.72rem)] font-semibold uppercase tracking-[0.12em] text-white/55">
              {format.width}x{format.height}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const imagePanel = imageSrc ? (
    <div
      className="campaign-artwork-image absolute inset-0 bg-cover bg-center opacity-75"
      style={{ backgroundImage: `url("${imageSrc}")` }}
    />
  ) : (
    <div className="campaign-artwork-image absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(34,211,238,0.35),transparent_30%),radial-gradient(circle_at_75%_70%,rgba(245,158,11,0.28),transparent_28%)]" />
  );

  return (
    <div
      className="campaign-artwork relative origin-top-left overflow-hidden bg-slate-950 text-white shadow-[0_24px_80px_rgba(0,0,0,0.35)]"
      style={{
        width: format.width,
        height: format.height,
        aspectRatio: `${format.width} / ${format.height}`,
        transform: preview ? `scale(${scale})` : undefined,
        borderRadius: preview ? 18 / scale : 0,
        fontFamily: brandFont,
      }}
    >
      {imagePanel}
      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(2,6,23,0.92),rgba(2,6,23,0.34)_45%,rgba(2,6,23,0.88))]" />
      <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${brandKit.primaryColor}55, transparent 36%, ${brandKit.accentColor}44)` }} />
      <div
        className={`absolute flex ${isWide ? 'inset-x-[5%] inset-y-[12%] flex-row items-center justify-between gap-[5%]' : 'inset-x-[7%] inset-y-[6%] flex-col justify-between'}`}
      >
        <div className={isWide ? 'max-w-[58%]' : 'w-full'}>
          <div className="mb-[4%] flex items-center gap-4">
            <span className="h-3 w-16 rounded-full" style={{ backgroundColor: brandKit.accentColor }} />
            <p className="text-[28px] font-semibold uppercase tracking-[0.18em] text-white/82">{format.eyebrow}</p>
          </div>
          <AutoFitCampaignText
            className="max-w-[980px] text-balance font-black uppercase leading-[0.88] tracking-normal"
            maxLines={2}
            minimumSize={1}
            style={{ fontSize: isWide ? 90 : format.strategy === 'vertical' || format.strategy === 'poster' ? 118 : 96 }}
          >
            {format.headline}
          </AutoFitCampaignText>
          <AutoFitCampaignText
            className="mt-[5%] max-w-[860px] text-pretty font-medium leading-[1.32] text-white/82"
            maxLines={3}
            minimumSize={1}
            style={{ fontSize: isWide ? 34 : 38 }}
          >
            {format.details}
          </AutoFitCampaignText>
        </div>

        <div className={`${isWide ? 'min-w-[260px] max-w-[34%]' : 'w-full'} flex ${isWide ? 'items-end' : 'items-start'} justify-between gap-8`}>
          <AutoFitCampaignText className="max-w-full rounded-full px-10 py-6 text-[32px] font-black uppercase text-slate-950" maxLines={1} minimumSize={1} singleLine style={{ backgroundColor: brandKit.accentColor }}>
            {format.cta}
          </AutoFitCampaignText>
          <div className="text-right text-[24px] font-semibold uppercase tracking-[0.2em] text-white/60">
            {format.width}x{format.height}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CampaignGenerator({ data, brandKit }: Props) {
  const [enabled, setEnabled] = useState(false);
  const [activeFormat, setActiveFormat] = useState(CAMPAIGN_FORMATS[0].id);
  const [regeneratedFormats, setRegeneratedFormats] = useState<Record<string, number>>({});
  const [exporting, setExporting] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState('');
  const [shareFormatId, setShareFormatId] = useState<string | null>(null);
  const [sharePublicEnabled, setSharePublicEnabled] = useState(false);
  const [nativeShareAvailable, setNativeShareAvailable] = useState(false);
  const exportRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const imageSrc = data.finalImageSrc || data.imageUrl || data.generatedImage;
  const brandName = brandKit.businessName || data.header || 'AutoDesign Campaign';
  const fontFamily = FONT_STACKS[brandKit.fontStyle] ?? FONT_STACKS.modern;

  const campaign = useMemo(() => CAMPAIGN_FORMATS.map((format) => {
    const version = regeneratedFormats[format.id] ?? 0;
    const cta = normalizeCampaignText(data.cta || 'Book Now');
    const headline = version % 2 === 0
      ? normalizeCampaignText(data.headline || 'Campaign Launch')
      : normalizeCampaignText(`${data.headline || 'Campaign Launch'} ${cta}`);

    return {
      ...format,
      headline,
      details: normalizeCampaignText(data.details || data.sourcePrompt || data.imagePrompt || 'Premium campaign creative adapted for every channel.'),
      cta,
      eyebrow: format.strategy === 'ticket' ? 'ADMIT ONE' : brandName,
    };
  }), [brandName, data, regeneratedFormats]);

  useEffect(() => {
    if (!toastMessage) return;
    const timeout = window.setTimeout(() => setToastMessage(''), 6000);
    return () => window.clearTimeout(timeout);
  }, [toastMessage]);

  useEffect(() => {
    setNativeShareAvailable(Boolean(typeof navigator !== 'undefined' && navigator.share));
  }, []);

  const captureFormat = async (formatId: string) => {
    const node = exportRefs.current[formatId];
    const format = CAMPAIGN_FORMATS.find((item) => item.id === formatId);
    if (!node || !format) throw new Error('Campaign format is not ready for export.');

    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return toPng(node, {
      width: format.width,
      height: format.height,
      pixelRatio: 1,
      cacheBust: true,
      backgroundColor: '#020617',
    });
  };

  const downloadFormat = async (formatId: string) => {
    const format = campaign.find((item) => item.id === formatId);
    if (!format) return;
    setExporting(formatId);
    try {
      const dataUrl = await captureFormat(formatId);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${toSlug(brandName)}-${format.id}.png`;
      link.click();
    } catch (error) {
      console.error('Campaign format export failed', error);
      setToastMessage('Failed to export this campaign format. Please try again.');
    } finally {
      setExporting(null);
    }
  };

  const downloadPackage = async () => {
    setExporting('package');
    try {
      const files = [];
      for (const format of campaign) {
        const dataUrl = await captureFormat(format.id);
        files.push({ name: `${toSlug(brandName)}-${format.id}.png`, bytes: dataUrlToBytes(dataUrl) });
      }
      const zip = createZip(files);
      const url = URL.createObjectURL(zip);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${toSlug(brandName)}-campaign-set.zip`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error('Campaign package export failed', error);
      setToastMessage('Failed to export the campaign package. Please try again.');
    } finally {
      setExporting(null);
    }
  };

  const regenerateFormat = (formatId: string) => {
    setRegeneratedFormats((current) => ({ ...current, [formatId]: (current[formatId] ?? 0) + 1 }));
    setActiveFormat(formatId);
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setToastMessage(`${label} copied.`);
    } catch {
      setToastMessage(`Could not copy ${label.toLowerCase()}. You can select and copy it manually.`);
    }
  };

  const shareFormat = campaign.find((format) => format.id === shareFormatId) ?? null;
  const shareProjectId = `${toSlug(brandName)}-${shareFormat?.id ?? 'campaign'}`;
  const sharePath = `/share/${shareProjectId}`;
  const shareLink = shareUrl(shareProjectId);
  const shareCaption = shareFormat
    ? `${shareFormat.headline}\n\n${shareFormat.details}\n\n${shareFormat.cta}`.trim()
    : '';


  const syncCampaignShare = (visibility: 'private' | 'public' = sharePublicEnabled ? 'public' : 'private') => {
    if (!shareFormat) return null;
    return upsertShare({
      id: shareProjectId,
      visibility,
      title: shareFormat.name,
      caption: shareCaption,
      cta: shareFormat.cta,
      businessName: brandName,
      imageUrl: imageSrc,
      accentColor: brandKit.accentColor,
      sourceType: 'campaign',
    });
  };

  useEffect(() => {
    if (!shareFormat) return;
    const existing = getShare(shareProjectId);
    setSharePublicEnabled(existing?.visibility === 'public');
    if (!existing) syncCampaignShare('private');
  }, [shareFormatId]);

  return (
    <div className="rounded-2xl border border-cyan-300/15 bg-[linear-gradient(135deg,rgba(15,23,42,0.72),rgba(8,47,73,0.42))] p-3 shadow-[0_18px_45px_rgba(15,23,42,0.24)] backdrop-blur-3xl sm:p-4 xl:col-span-2">
      {toastMessage && (
        <div className="mb-4 rounded-2xl border border-red-300/20 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-100">
          {toastMessage}
        </div>
      )}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200/80">Campaign Generator</p>
          <h3 className="mt-1 text-lg font-semibold text-white">Multi-format campaign set</h3>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-300">
            Turn this creative direction into coordinated social, email, event, print, and mobile assets with shared color, type, imagery, CTA, and visual style.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-campaign-set-toggle
            onClick={() => setEnabled((current) => !current)}
            className="premium-flat-primary min-h-11 rounded-full px-5 py-2.5 text-sm font-semibold"
          >
            {enabled ? 'Hide campaign set' : 'Generate campaign set'}
          </button>
          {enabled && (
            <button
              type="button"
              onClick={downloadPackage}
              disabled={Boolean(exporting)}
              className="premium-flat-secondary min-h-11 rounded-full px-5 py-2.5 text-sm font-semibold"
            >
              {exporting === 'package' ? 'Packaging...' : 'Download package'}
            </button>
          )}
        </div>
      </div>

      {enabled && (
        <div className="campaign-stable-list mt-6 space-y-5">
          {campaign.map((format) => (
            <article key={format.id} className="campaign-stable-card" data-campaign-format={format.id}>
              <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h4 className="campaign-stable-title">{format.name}</h4>
                  <p className="campaign-stable-description">{format.useCase}</p>
                </div>
                <span className="campaign-stable-badge">{format.width}:{format.height}</span>
              </div>

              <div className="campaign-stable-preview-wrap">
                <CampaignArtwork
                  format={format}
                  brandKit={brandKit}
                  brandFont={fontFamily}
                  imageSrc={imageSrc}
                  stablePreview
                />
              </div>

              <div className="campaign-stable-actions">
                <button
                  type="button"
                  onClick={() => {
                    regenerateFormat(format.id);
                    setActiveFormat(format.id);
                  }}
                  className="campaign-stable-button"
                >
                  Try another version
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveFormat(format.id);
                    void downloadFormat(format.id);
                  }}
                  className="campaign-stable-button"
                >
                  {exporting === format.id ? 'Exporting...' : 'Download'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveFormat(format.id);
                    setShareFormatId(format.id);
                  }}
                  className="campaign-stable-button"
                >
                  Share
                </button>
              </div>
            </article>
          ))}

          <section className="premium-formats-section rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold text-white">Upcoming premium formats</h4>
                  <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-amber-100">Coming soon</span>
                </div>
                <p className="mt-1 text-xs leading-5 text-slate-400">Motion, 3D, and animated exports — arriving in the next upgrade.</p>
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {PREMIUM_FORMATS.map((format) => (
                <div
                  key={format.name}
                  className="premium-format-card rounded-xl border border-white/10 px-3 py-3"
                  style={{ background: `linear-gradient(145deg, ${format.accent}, rgba(2,6,23,0.45))` }}
                >
                  <format.Icon className="h-5 w-5" style={{ color: format.iconColor }} />
                  <p className="mt-2 text-sm font-semibold text-slate-100">{format.name}</p>
                  <p className="mt-0.5 text-xs leading-5 text-slate-400">{format.detail}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {shareFormat && (
        <SharePanelPortal
          open
          panelId="campaign-share-panel"
          labelledBy="campaign-share-title"
          onClose={() => setShareFormatId(null)}
          onLoadFailure={setToastMessage}
        >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="share-modal-badge">Share format</span>
                <h2 id="campaign-share-title" className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">{shareFormat.name}</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                  Download the design, copy the caption, or open a platform. Public share pages are prepared for {sharePath}.
                </p>
              </div>
              <button type="button" onClick={() => setShareFormatId(null)} className="share-modal-close" aria-label="Close share modal">
                <X className="h-4 w-4" />
              </button>
            </div>

            <section className="share-modal-section mt-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-950">Public link</p>
                  <p className="mt-1 text-xs text-slate-500">{sharePublicEnabled ? shareLink : 'Private until public link is enabled'}</p>
                </div>
                <label className="share-toggle-label">
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={sharePublicEnabled}
                    onChange={(event) => {
                      const enabled = event.currentTarget.checked;
                      setSharePublicEnabled(enabled);
                      if (getShare(shareProjectId)) {
                        setShareVisibility(shareProjectId, enabled ? 'public' : 'private');
                      } else {
                        syncCampaignShare(enabled ? 'public' : 'private');
                      }
                    }}
                  />
                  <span className="share-toggle-track" data-checked={sharePublicEnabled ? '' : undefined}>
                    <span className="share-toggle-thumb" />
                  </span>
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="share-action-chip disabled:cursor-not-allowed" disabled={!sharePublicEnabled} onClick={() => copyText(shareLink, 'Share link')}>
                  <Link2 className="h-3.5 w-3.5" />
                  Copy link
                </button>
                <button type="button" className="share-action-chip" onClick={() => void downloadFormat(shareFormat.id)}>
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
                <button type="button" className="share-action-chip" onClick={() => copyText(shareCaption, 'Caption')}>
                  <Copy className="h-3.5 w-3.5" />
                  Copy caption
                </button>
                {nativeShareAvailable && (
                  <button
                    type="button"
                    className="share-action-chip share-action-chip--accent disabled:cursor-not-allowed"
                    disabled={!sharePublicEnabled}
                    onClick={() => { void navigator.share({ title: shareFormat.name, text: shareCaption, url: shareLink }); }}
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share via device
                  </button>
                )}
              </div>
              <p className="mt-3 whitespace-pre-line rounded-2xl border border-slate-200/80 bg-white/60 p-3 text-sm leading-6 text-slate-600">{shareCaption}</p>
            </section>

            <section className="share-modal-section mt-4">
              <p className="mb-3 text-sm font-semibold text-slate-900">Share directly</p>
              <div className="share-platform-grid">
                {SOCIAL_PLATFORMS.filter((pl) => pl.kind === 'direct').map((platform) => {
                  const Icon = platform.Icon;
                  return (
                    <button
                      key={platform.id}
                      type="button"
                      disabled={!sharePublicEnabled}
                      onClick={() => window.open(platform.makeUrl!(shareLink, shareCaption), '_blank', 'noopener,noreferrer')}
                      className="share-platform-card disabled:cursor-not-allowed"
                      style={{ '--platform-color': platform.color } as CSSProperties}
                      title={sharePublicEnabled ? 'Share to ' + platform.name : 'Enable public link first'}
                    >
                      <span className="share-platform-card-icon"><Icon className="h-5 w-5" /></span>
                      <span className="share-platform-card-name">{platform.name}</span>
                      <span className="share-platform-card-action">{platform.actionLabel}</span>
                    </button>
                  );
                })}
              </div>
              {!sharePublicEnabled && (
                <p className="mt-2 text-xs text-slate-400">Enable the public link above to unlock social sharing.</p>
              )}
            </section>

            <section className="share-modal-section mt-4">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-900">App-based workflow</p>
                <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-amber-600">Manual step</span>
              </div>
              <p className="mb-3 text-xs leading-5 text-slate-500">Download the design, copy the caption, then open the app to post.</p>
              <div className="share-platform-grid">
                {SOCIAL_PLATFORMS.filter((pl) => pl.kind === 'workflow').map((platform) => {
                  const Icon = platform.Icon;
                  return (
                    <button
                      key={platform.id}
                      type="button"
                      onClick={() => {
                        void copyText(shareCaption, platform.name + ' caption');
                        if (platform.openUrl) window.open(platform.openUrl, '_blank', 'noopener,noreferrer');
                      }}
                      className="share-platform-card"
                      style={{ '--platform-color': platform.color } as CSSProperties}
                      title={'Copy caption and open ' + platform.name}
                    >
                      <span className="share-platform-card-icon"><Icon className="h-5 w-5" /></span>
                      <span className="share-platform-card-name">{platform.name}</span>
                      <span className="share-platform-card-action">{platform.actionLabel}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {toastMessage && (
              <div className="share-copy-toast" role="status" aria-live="polite">{toastMessage}</div>
            )}
        </SharePanelPortal>
      )}

      <div className="pointer-events-none fixed left-[-20000px] top-0" aria-hidden="true">
        {campaign.map((format) => (
          <div
            key={format.id}
            ref={(node) => {
              exportRefs.current[format.id] = node;
            }}
            style={{ width: format.width, height: format.height }}
          >
            <CampaignArtwork format={format} brandKit={brandKit} brandFont={fontFamily} imageSrc={imageSrc} />
          </div>
        ))}
      </div>
    </div>
  );
}
