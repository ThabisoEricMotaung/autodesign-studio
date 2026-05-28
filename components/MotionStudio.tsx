'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { Download, Film, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import { toPng } from 'html-to-image';
import { MOTION_PRESET_MAP, MOTION_PRESETS, type MotionPreset, type MotionPresetId } from '@/lib/motionPresets';

type MotionExportType = 'mp4' | 'gif' | 'reel' | 'story' | 'loop';
type DurationOption = 5 | 10 | 15 | 30;

type MotionFormat = {
  name: string;
  width: number;
  height: number;
  previewWidth: number;
  previewHeight: number;
};

type MotionStudioProps = {
  sourceRef: RefObject<HTMLDivElement | null>;
  designTitle: string;
  format: MotionFormat;
  fallbackImage?: string;
};

const DURATION_OPTIONS: DurationOption[] = [5, 10, 15, 30];

const EXPORT_OPTIONS: Array<{ id: MotionExportType; label: string; detail: string }> = [
  { id: 'mp4', label: 'MP4', detail: 'Feed or web motion' },
  { id: 'gif', label: 'GIF Loop', detail: 'Short looping preview' },
  { id: 'reel', label: 'Reel', detail: '9:16 social video' },
  { id: 'story', label: 'Story', detail: 'Vertical story frame' },
  { id: 'loop', label: 'Loop', detail: 'Seamless animation' },
];

const waitForFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

const safeFileName = (value: string) => (
  value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'motion-design'
);

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('Motion preview image could not be loaded.'));
  image.src = src;
});

const easeOutCubic = (value: number) => 1 - Math.pow(1 - value, 3);
const easeInOutSine = (value: number) => -(Math.cos(Math.PI * value) - 1) / 2;

const getMotionTransform = (presetId: MotionPresetId, progress: number) => {
  const eased = easeInOutSine(progress);
  switch (presetId) {
    case 'smooth-fade':
      return { scale: 0.985 + eased * 0.025, x: 0, y: 10 * (1 - eased), opacity: Math.min(1, progress * 1.8), blur: (1 - eased) * 3 };
    case 'luxury-zoom':
      return { scale: 1.02 + eased * 0.055, x: 0, y: 0, opacity: 1, blur: Math.sin(progress * Math.PI) * 1.6 };
    case 'cinematic-reveal':
      return { scale: 1.015, x: (1 - easeOutCubic(progress)) * -42, y: 0, opacity: Math.min(1, progress * 1.6), blur: (1 - progress) * 2.4 };
    case 'tiktok-bounce':
      return { scale: 0.98 + Math.sin(progress * Math.PI * 4) * 0.018 + eased * 0.04, x: Math.sin(progress * Math.PI * 2) * 8, y: Math.sin(progress * Math.PI * 4) * -10, opacity: 1, blur: 0 };
    case 'fitness-energy':
      return { scale: 1.04 + Math.sin(progress * Math.PI * 3) * 0.02, x: (1 - progress) * 36, y: 0, opacity: 1, blur: 0 };
    case 'neon-pulse':
      return { scale: 1.01 + Math.sin(progress * Math.PI * 4) * 0.018, x: 0, y: 0, opacity: 1, blur: Math.sin(progress * Math.PI * 2) * 1.2 };
    case 'story-flow':
      return { scale: 1.01, x: 0, y: (1 - easeOutCubic(progress)) * 42, opacity: Math.min(1, progress * 1.8), blur: (1 - progress) * 1.8 };
    case 'soft-floating':
      return { scale: 1.015, x: Math.sin(progress * Math.PI * 2) * 8, y: Math.cos(progress * Math.PI * 2) * 10, opacity: 1, blur: 0.6 };
    default:
      return { scale: 1, x: 0, y: 0, opacity: 1, blur: 0 };
  }
};

const getExportDimensions = (type: MotionExportType, format: MotionFormat) => {
  if (type === 'reel' || type === 'story') return { width: 1080, height: 1920 };
  if (type === 'gif') return { width: 720, height: 900 };
  return { width: Math.min(format.width, 1200), height: Math.min(format.height, 1600) };
};

const getSupportedVideoMimeType = (preferMp4: boolean) => {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = preferMp4
    ? ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
  return candidates.find((candidate) => MediaRecorder.isTypeSupported(candidate)) ?? '';
};

const drawParticles = (ctx: CanvasRenderingContext2D, preset: MotionPreset, width: number, height: number, progress: number) => {
  if (preset.particleStyle === 'none') return;

  const count = preset.particleStyle === 'energy' ? 18 : 12;
  for (let index = 0; index < count; index += 1) {
    const seed = (index + 1) * 37;
    const loop = (progress + (index / count)) % 1;
    const x = ((seed * 19) % width) + Math.sin(loop * Math.PI * 2 + index) * 28;
    const y = height * (1 - loop) + ((seed * 23) % 160) - 80;
    const radius = preset.particleStyle === 'neon' ? 3.2 : preset.particleStyle === 'energy' ? 2.4 : 1.8;
    const alpha = Math.max(0, Math.sin(loop * Math.PI)) * (preset.particleStyle === 'energy' ? 0.28 : 0.18);

    ctx.beginPath();
    ctx.fillStyle = preset.particleStyle === 'neon'
      ? `rgba(34, 211, 238, ${alpha})`
      : preset.particleStyle === 'energy'
        ? `rgba(251, 191, 36, ${alpha})`
        : `rgba(255, 255, 255, ${alpha})`;
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
};

const drawMotionFrame = (
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  preset: MotionPreset,
  width: number,
  height: number,
  rawProgress: number,
) => {
  const progress = rawProgress % 1;
  const transform = getMotionTransform(preset.id, progress);
  const imageRatio = image.width / image.height;
  const canvasRatio = width / height;
  const baseWidth = imageRatio > canvasRatio ? width : height * imageRatio;
  const baseHeight = imageRatio > canvasRatio ? width / imageRatio : height;
  const drawWidth = baseWidth * transform.scale;
  const drawHeight = baseHeight * transform.scale;
  const drawX = (width - drawWidth) / 2 + transform.x;
  const drawY = (height - drawHeight) / 2 + transform.y;

  ctx.clearRect(0, 0, width, height);
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, '#020617');
  gradient.addColorStop(0.45, '#0f172a');
  gradient.addColorStop(1, '#111827');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalAlpha = transform.opacity;
  ctx.filter = transform.blur ? `blur(${transform.blur}px)` : 'none';
  ctx.drawImage(image, drawX, drawY, drawWidth, drawHeight);
  ctx.restore();

  if (preset.id === 'cinematic-reveal') {
    const sweep = width * easeOutCubic(progress);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.14 * Math.sin(progress * Math.PI)})`;
    ctx.fillRect(sweep - width * 0.16, 0, width * 0.12, height);
  }

  if (preset.id === 'neon-pulse' || preset.id === 'tiktok-bounce') {
    const pulse = 0.5 + Math.sin(progress * Math.PI * 4) * 0.5;
    ctx.strokeStyle = preset.id === 'neon-pulse' ? `rgba(34, 211, 238, ${0.18 + pulse * 0.18})` : `rgba(244, 114, 182, ${0.14 + pulse * 0.16})`;
    ctx.lineWidth = Math.max(4, width * 0.008);
    ctx.strokeRect(width * 0.045, height * 0.045, width * 0.91, height * 0.91);
  }

  drawParticles(ctx, preset, width, height, progress);

  const vignette = ctx.createRadialGradient(width / 2, height / 2, width * 0.1, width / 2, height / 2, Math.max(width, height) * 0.72);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
};

export default function MotionStudio({ sourceRef, designTitle, format, fallbackImage }: MotionStudioProps) {
  const [selectedPreset, setSelectedPreset] = useState<MotionPresetId>('luxury-zoom');
  const [duration, setDuration] = useState<DurationOption>(10);
  const [playing, setPlaying] = useState(true);
  const [scrubber, setScrubber] = useState(0);
  const [previewImage, setPreviewImage] = useState(fallbackImage || '');
  const [exporting, setExporting] = useState<MotionExportType | null>(null);
  const [status, setStatus] = useState('');
  const previewTimerRef = useRef<number | null>(null);

  const preset = useMemo(() => MOTION_PRESET_MAP.get(selectedPreset) ?? MOTION_PRESETS[0], [selectedPreset]);
  const previewClass = `motion-preview-art motion-preset-${selectedPreset} ${playing ? 'is-playing' : 'is-paused'}`;

  const refreshPreview = useCallback(async () => {
    const sourceNode = sourceRef.current;
    if (!sourceNode) {
      if (fallbackImage) setPreviewImage(fallbackImage);
      return;
    }

    try {
      await waitForFrame();
      const image = await toPng(sourceNode, {
        cacheBust: true,
        pixelRatio: Math.min(2, window.devicePixelRatio || 1),
        backgroundColor: '#0f172a',
      });
      setPreviewImage(image);
      setStatus('Motion preview updated');
      window.setTimeout(() => setStatus(''), 1800);
    } catch (error) {
      console.error('Motion preview capture failed', error);
      if (fallbackImage) setPreviewImage(fallbackImage);
      setStatus('Preview capture needs the current design to finish rendering.');
    }
  }, [fallbackImage, sourceRef]);

  useEffect(() => {
    window.setTimeout(() => { void refreshPreview(); }, 300);
  }, [refreshPreview]);

  useEffect(() => {
    if (!playing) return undefined;

    const startedAt = performance.now();
    const tick = () => {
      const elapsed = (performance.now() - startedAt) / 1000;
      setScrubber((elapsed % duration) / duration);
      previewTimerRef.current = window.requestAnimationFrame(tick);
    };

    previewTimerRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (previewTimerRef.current) window.cancelAnimationFrame(previewTimerRef.current);
    };
  }, [duration, playing, selectedPreset]);

  const replay = () => {
    setScrubber(0);
    setPlaying(false);
    window.requestAnimationFrame(() => setPlaying(true));
  };

  const exportMotion = async (type: MotionExportType) => {
    setExporting(type);
    setStatus('Preparing motion export...');

    try {
      let source = previewImage || fallbackImage;
      if (!source && sourceRef.current) {
        source = await toPng(sourceRef.current, {
          cacheBust: true,
          pixelRatio: Math.min(2, window.devicePixelRatio || 1),
          backgroundColor: '#0f172a',
        });
        setPreviewImage(source);
      }
      if (!source) throw new Error('No design preview is ready for motion export.');

      const image = await loadImage(source);
      const { width, height } = getExportDimensions(type, format);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas is not available for motion rendering.');

      if (typeof MediaRecorder === 'undefined') {
        throw new Error('Motion export is not supported in this browser.');
      }

      const mimeType = getSupportedVideoMimeType(type !== 'gif');
      const supportsMp4 = mimeType.includes('mp4');
      const stream = canvas.captureStream(30);
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      const exportDuration = type === 'gif' || type === 'loop' ? Math.min(duration, 10) : duration;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };

      const recordingComplete = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          stream.getTracks().forEach((track) => track.stop());
          resolve(new Blob(chunks, { type: mimeType }));
        };
      });

      recorder.start();
      const startedAt = performance.now();

      await new Promise<void>((resolve) => {
        const render = () => {
          const elapsed = (performance.now() - startedAt) / 1000;
          const progress = Math.min(elapsed / exportDuration, 1);
          drawMotionFrame(ctx, image, preset, width, height, progress);
          if (progress < 1) {
            window.requestAnimationFrame(render);
          } else {
            resolve();
          }
        };
        render();
      });

      recorder.stop();
      const blob = await recordingComplete;
      const extension = supportsMp4 ? 'mp4' : 'webm';
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${safeFileName(designTitle)}-${type}-${preset.id}.${extension}`;
      link.click();
      URL.revokeObjectURL(url);

      setStatus(supportsMp4 ? `${EXPORT_OPTIONS.find((option) => option.id === type)?.label} exported.` : 'Motion exported as WebM because this browser does not support MP4/GIF encoding.');
    } catch (error) {
      console.error('Motion export failed', error);
      setStatus(error instanceof Error ? error.message : 'Motion export failed. Please try again.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <section className="motion-studio-panel">
      <div className="motion-studio-header">
        <div>
          <p className="motion-kicker">Motion Studio</p>
          <h3>Animate this design</h3>
          <p>Create polished reels, stories, loops, and social motion from the current live preview.</p>
        </div>
        <button type="button" className="motion-refresh-button" onClick={() => { void refreshPreview(); }}>
          <RotateCcw className="h-4 w-4" />
          Refresh preview
        </button>
      </div>

      <div className="motion-studio-grid">
        <div className="motion-preview-panel">
          <div className="motion-preview-toolbar">
            <div>
              <span className="motion-preview-label">{preset.name}</span>
              <span className="motion-preview-format">{format.name} | {duration}s</span>
            </div>
            <div className="motion-preview-actions">
              <button type="button" onClick={() => setPlaying((value) => !value)} aria-label={playing ? 'Pause motion preview' : 'Play motion preview'}>
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button type="button" onClick={replay} aria-label="Replay motion preview">
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="motion-preview-stage">
            {previewImage ? (
              <div className={previewClass} style={{ '--motion-progress': scrubber } as CSSProperties}>
                <img src={previewImage} alt="Animated design preview" draggable={false} />
                <span className="motion-cta-pulse" />
                <span className="motion-sweep" />
                <span className="motion-particles" />
              </div>
            ) : (
              <div className="motion-preview-empty">
                <Film className="h-8 w-8" />
                <span>Generate or refresh a design preview to animate it.</span>
              </div>
            )}
          </div>

          <label className="motion-scrubber">
            <span>Timeline</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(scrubber * 100)}
              onChange={(event) => {
                setPlaying(false);
                setScrubber(Number(event.target.value) / 100);
              }}
            />
          </label>
        </div>

        <div className="motion-control-stack">
          <div className="motion-section">
            <div className="motion-section-heading">
              <Sparkles className="h-4 w-4" />
              <span>Motion Presets</span>
            </div>
            <div className="motion-preset-grid">
              {MOTION_PRESETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`motion-preset-card ${selectedPreset === item.id ? 'is-active' : ''}`}
                  onClick={() => {
                    setSelectedPreset(item.id);
                    replay();
                  }}
                >
                  <span className={`motion-preset-mini motion-preset-${item.id}`}><i /></span>
                  <span className="motion-preset-content">
                    <strong>{item.name}</strong>
                    <small>{item.description}</small>
                    <em>{item.tone}</em>
                  </span>
                  <span className="motion-preset-apply">{selectedPreset === item.id ? 'Applied' : 'Apply'}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="motion-section">
            <div className="motion-section-heading">
              <Film className="h-4 w-4" />
              <span>Duration</span>
            </div>
            <div className="motion-duration-grid">
              {DURATION_OPTIONS.map((seconds) => (
                <button
                  key={seconds}
                  type="button"
                  className={duration === seconds ? 'is-active' : ''}
                  onClick={() => setDuration(seconds)}
                >
                  {seconds}s
                </button>
              ))}
            </div>
          </div>

          <div className="motion-section">
            <div className="motion-section-heading">
              <Download className="h-4 w-4" />
              <span>Export Motion</span>
            </div>
            <div className="motion-export-grid">
              {EXPORT_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  disabled={Boolean(exporting)}
                  onClick={() => { void exportMotion(option.id); }}
                >
                  <Download className="h-4 w-4" />
                  <span>
                    <strong>{exporting === option.id ? 'Rendering...' : option.label}</strong>
                    <small>{option.detail}</small>
                  </span>
                </button>
              ))}
            </div>
            <p className="motion-export-note">Exports use the current browser video encoder. MP4 is used when supported; WebM is used as the reliable fallback.</p>
          </div>
        </div>
      </div>

      {status && <div className="motion-status" role="status" aria-live="polite">{status}</div>}
    </section>
  );
}
