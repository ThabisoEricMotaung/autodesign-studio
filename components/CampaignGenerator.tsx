'use client';

import { useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import type { BrandKit } from './FlyerEditor';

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

const FONT_STACKS: Record<string, string> = {
  modern: 'var(--font-geist-sans), Inter, Arial, Helvetica, sans-serif',
  classic: 'Georgia, "Times New Roman", serif',
  bold: 'Impact, Haettenschweiler, "Arial Black", sans-serif',
  elegant: '"Playfair Display", Georgia, serif',
  playful: '"Trebuchet MS", "Comic Sans MS", cursive',
};

const clampWords = (value: string, maxWords: number) => {
  const words = value.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  return words.length > maxWords ? `${words.slice(0, maxWords).join(' ')}` : words.join(' ');
};

const conciseDetails = (value: string, maxChars: number) => {
  const clean = value.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const clipped = clean.slice(0, maxChars).replace(/\s+\S*$/, '');
  return `${clipped}...`;
};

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

function CampaignArtwork({ format, brandKit, brandFont, imageSrc, preview = false }: CampaignArtworkProps) {
  const scale = preview ? format.previewWidth / format.width : 1;
  const isWide = format.width > format.height;
  const imagePanel = imageSrc ? (
    <div
      className="absolute inset-0 bg-cover bg-center opacity-75"
      style={{ backgroundImage: `url("${imageSrc}")` }}
    />
  ) : (
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(34,211,238,0.35),transparent_30%),radial-gradient(circle_at_75%_70%,rgba(245,158,11,0.28),transparent_28%)]" />
  );

  return (
    <div
      className="relative origin-top-left overflow-hidden bg-slate-950 text-white shadow-[0_24px_80px_rgba(0,0,0,0.35)]"
      style={{
        width: format.width,
        height: format.height,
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
          <h4
            className="max-w-[980px] text-balance font-black uppercase leading-[0.88] tracking-normal"
            style={{ fontSize: isWide ? 90 : format.strategy === 'vertical' || format.strategy === 'poster' ? 118 : 96 }}
          >
            {format.headline}
          </h4>
          <p
            className="mt-[5%] max-w-[860px] text-pretty font-medium leading-[1.32] text-white/82"
            style={{ fontSize: isWide ? 34 : 38 }}
          >
            {format.details}
          </p>
        </div>

        <div className={`${isWide ? 'min-w-[260px] max-w-[34%]' : 'w-full'} flex ${isWide ? 'items-end' : 'items-start'} justify-between gap-8`}>
          <div className="rounded-full px-10 py-6 text-[32px] font-black uppercase text-slate-950" style={{ backgroundColor: brandKit.accentColor }}>
            {format.cta}
          </div>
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
  const exportRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const imageSrc = data.finalImageSrc || data.imageUrl || data.generatedImage;
  const brandName = brandKit.businessName || data.header || 'AutoDesign Campaign';
  const fontFamily = FONT_STACKS[brandKit.fontStyle] ?? FONT_STACKS.modern;

  const campaign = useMemo(() => CAMPAIGN_FORMATS.map((format) => {
    const version = regeneratedFormats[format.id] ?? 0;
    const isCompact = ['instagram-story', 'facebook-banner', 'email-header', 'event-ticket'].includes(format.id);
    const headlineLimit = format.strategy === 'banner' || format.strategy === 'header' ? 4 : format.strategy === 'ticket' ? 3 : 5;
    const detailLimit = isCompact ? 82 : format.strategy === 'poster' ? 180 : 125;
    const cta = clampWords(data.cta || 'Book Now', format.strategy === 'ticket' ? 2 : 3);
    const headline = version % 2 === 0
      ? clampWords(data.headline || 'Campaign Launch', headlineLimit)
      : clampWords(`${data.headline || 'Campaign Launch'} ${cta}`, Math.min(headlineLimit + 1, 6));

    return {
      ...format,
      headline,
      details: conciseDetails(data.details || data.sourcePrompt || data.imagePrompt || 'Premium campaign creative adapted for every channel.', detailLimit),
      cta,
      eyebrow: format.strategy === 'ticket' ? 'ADMIT ONE' : brandName,
    };
  }), [brandName, data, regeneratedFormats]);

  const active = campaign.find((format) => format.id === activeFormat) ?? campaign[0];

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
      alert('Failed to export this campaign format.');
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
      alert('Failed to export the campaign package.');
    } finally {
      setExporting(null);
    }
  };

  const regenerateFormat = (formatId: string) => {
    setRegeneratedFormats((current) => ({ ...current, [formatId]: (current[formatId] ?? 0) + 1 }));
    setActiveFormat(formatId);
  };

  return (
    <div className="rounded-2xl border border-cyan-300/15 bg-[linear-gradient(135deg,rgba(15,23,42,0.72),rgba(8,47,73,0.42))] p-4 shadow-[0_18px_45px_rgba(15,23,42,0.24)] backdrop-blur-3xl xl:col-span-2">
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
            onClick={() => setEnabled((current) => !current)}
            className="rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-violet-500 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_18px_45px_rgba(251,146,60,0.2)] transition hover:scale-[1.01]"
          >
            {enabled ? 'Hide Campaign Set' : 'Generate Campaign Set'}
          </button>
          {enabled && (
            <button
              type="button"
              onClick={downloadPackage}
              disabled={Boolean(exporting)}
              className="rounded-full border border-white/15 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exporting === 'package' ? 'Packaging...' : 'Download Package'}
            </button>
          )}
        </div>
      </div>

      {enabled && (
        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(260px,330px)]">
          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            {campaign.map((format) => (
              <div
                key={format.id}
                className={`group rounded-2xl border p-3 text-left transition ${activeFormat === format.id ? 'border-cyan-300/45 bg-cyan-300/10' : 'border-white/10 bg-white/[0.045] hover:border-white/20 hover:bg-white/[0.07]'}`}
              >
                <button
                  type="button"
                  onClick={() => setActiveFormat(format.id)}
                  className="mb-3 flex h-40 w-full items-center justify-center overflow-hidden rounded-xl bg-slate-950/70"
                  aria-label={`Preview ${format.name}`}
                >
                  <div style={{ width: format.previewWidth, height: format.height * (format.previewWidth / format.width) }}>
                    <CampaignArtwork format={format} brandKit={brandKit} brandFont={fontFamily} imageSrc={imageSrc} preview />
                  </div>
                </button>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{format.name}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{format.useCase}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-white/10 px-2 py-1 text-[0.65rem] font-semibold text-cyan-100">
                    {format.width}:{format.height}
                  </span>
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      regenerateFormat(format.id);
                    }}
                    className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15"
                  >
                    Regenerate
                  </button>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      void downloadFormat(format.id);
                    }}
                    className="rounded-full bg-cyan-400/15 px-3 py-1.5 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-400/25"
                  >
                    {exporting === format.id ? 'Exporting' : 'Download'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
            <div className="mb-3">
              <p className="text-sm font-semibold text-white">{active.name}</p>
              <p className="mt-1 text-xs text-slate-400">{active.useCase} / {active.width}x{active.height}</p>
            </div>
            <div className="flex justify-center overflow-hidden rounded-2xl bg-slate-950/80 p-3">
              <div style={{ width: active.previewWidth, height: active.height * (active.previewWidth / active.width) }}>
                <CampaignArtwork format={active} brandKit={brandKit} brandFont={fontFamily} imageSrc={imageSrc} preview />
              </div>
            </div>
            <div className="mt-4 grid gap-2">
              <button
                type="button"
                onClick={() => regenerateFormat(active.id)}
                className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/15"
              >
                Regenerate {active.name}
              </button>
              <button
                type="button"
                onClick={() => downloadFormat(active.id)}
                disabled={Boolean(exporting)}
                className="rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-4 py-2 text-sm font-semibold text-white shadow-[0_14px_35px_rgba(56,189,248,0.18)] transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {exporting === active.id ? 'Exporting...' : `Download ${active.name}`}
              </button>
            </div>
          </div>
        </div>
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
