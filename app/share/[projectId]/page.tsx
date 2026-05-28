'use client';

import { use, useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { Copy, Download, Link2, Share2 } from 'lucide-react';
import { getShare, setShareVisibility, shareUrl, type SharedDesign } from '@/lib/shareStorage';
import { SOCIAL_PLATFORMS } from '@/components/SocialPlatformIcons';

export default function SharePage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);

  const [design, setDesign] = useState<SharedDesign | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const [nativeShareAvailable, setNativeShareAvailable] = useState(false);

  useEffect(() => {
    setDesign(getShare(projectId));
    setLoaded(true);
    setNativeShareAvailable(Boolean(typeof navigator !== 'undefined' && navigator.share));
  }, [projectId]);

  const link = useMemo(() => shareUrl(projectId), [projectId]);
  const caption = design?.caption ?? '';

  const copyText = useCallback(async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus(`${label} copied`);
      setTimeout(() => setCopyStatus(''), 2500);
    } catch {
      setCopyStatus('Copy failed - select text manually');
      setTimeout(() => setCopyStatus(''), 3000);
    }
  }, []);

  const handleDownload = useCallback(() => {
    if (!design?.imageUrl) return;
    const a = document.createElement('a');
    a.href = design.imageUrl;
    a.download = `${design.title.replace(/\s+/g, '-').toLowerCase() || 'design'}.png`;
    a.click();
  }, [design]);

  const handleNativeShare = useCallback(async () => {
    try {
      await navigator.share({ title: design?.title ?? 'Check out my design', text: caption, url: link });
    } catch { /* dismissed */ }
  }, [design, caption, link]);

  const handleTogglePublic = useCallback((enabled: boolean) => {
    if (!design) return;
    const updated = setShareVisibility(projectId, enabled ? 'public' : 'private');
    if (updated) setDesign(updated);
  }, [design, projectId]);

  const directPlatforms = SOCIAL_PLATFORMS.filter((p) => p.kind === 'direct');
  const workflowPlatforms = SOCIAL_PLATFORMS.filter((p) => p.kind === 'workflow');
  const publicEnabled = design?.visibility === 'public';

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-cyan-400" />
      </div>
    );
  }

  if (!design) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-950 px-4 text-center">
        <div className="rounded-full border border-slate-800 bg-slate-900 p-6">
          <Share2 className="h-10 w-10 text-slate-500" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-slate-100">Design not found</h1>
          <p className="mt-2 text-sm text-slate-500">This link may be private or no longer available.</p>
        </div>
        <Link href="/" className="rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-400">
          Create your own
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-white/[0.06] px-6 py-4">
        <Link href="/" className="text-sm font-semibold text-slate-400 transition-colors hover:text-white">
          Back to AutoDesign Studio
        </Link>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10">
        <div className="mb-8 lg:mb-0">
          <div className="sticky top-8 overflow-hidden rounded-2xl border border-white/[0.06] bg-slate-900/60 shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
            {design.imageUrl ? (
              <img src={design.imageUrl} alt={design.title} className="h-auto w-full object-contain" />
            ) : (
              <div className="flex aspect-square items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
                <span className="text-sm text-slate-500">No preview available</span>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-cyan-400">{design.businessName ?? 'Design'}</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">{design.title}</h1>
            {caption && (
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-400">{caption}</p>
            )}
          </div>

          <div className="share-page-section">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">
                  {publicEnabled ? 'Public link enabled' : 'Private'}
                </p>
                <p className="mt-1 min-w-0 truncate text-xs text-slate-400">
                  {publicEnabled ? link : 'Enable to generate a shareable URL'}
                </p>
              </div>
              <label className="share-toggle-label">
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={publicEnabled}
                  onChange={(e) => handleTogglePublic(e.currentTarget.checked)}
                />
                <span className="share-page-toggle-track" data-checked={publicEnabled ? '' : undefined}>
                  <span className="share-page-toggle-thumb" />
                </span>
              </label>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => { void copyText(link, 'Link'); }}
                disabled={!publicEnabled}
                className="share-page-action-chip disabled:cursor-not-allowed"
              >
                <Link2 className="h-3.5 w-3.5" />
                Copy link
              </button>
              <button
                type="button"
                onClick={() => { void copyText(caption, 'Caption'); }}
                className="share-page-action-chip"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy caption
              </button>
              {design.imageUrl && (
                <button type="button" onClick={handleDownload} className="share-page-action-chip">
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              )}
              {nativeShareAvailable && (
                <button
                  type="button"
                  onClick={() => { void handleNativeShare(); }}
                  disabled={!publicEnabled}
                  className="share-page-action-chip share-page-action-chip--accent disabled:cursor-not-allowed"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share via device
                </button>
              )}
            </div>
          </div>

          <div className="share-page-section">
            <p className="mb-3 text-sm font-semibold text-white">Share directly</p>
            <div className="share-page-platform-grid">
              {directPlatforms.map((platform) => {
                const Icon = platform.Icon;
                return (
                  <button
                    key={platform.id}
                    type="button"
                    disabled={!publicEnabled}
                    onClick={() => window.open(platform.makeUrl!(link, caption), '_blank', 'noopener,noreferrer')}
                    className="share-page-platform-card disabled:cursor-not-allowed"
                    style={{ '--platform-color': platform.color } as CSSProperties}
                    title={publicEnabled ? `Share to ${platform.name}` : 'Enable public link first'}
                  >
                    <span className="share-page-platform-card-icon"><Icon className="h-5 w-5" /></span>
                    <span className="share-page-platform-card-name">{platform.name}</span>
                    <span className="share-page-platform-card-action">{platform.actionLabel}</span>
                  </button>
                );
              })}
            </div>
            {!publicEnabled && (
              <p className="mt-2 text-xs text-slate-500">Enable the public link above to unlock social sharing.</p>
            )}
          </div>

          <div className="share-page-section">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-white">App-based workflow</p>
              <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-amber-300">Manual step</span>
            </div>
            <p className="mb-3 text-xs leading-5 text-slate-500">Download the design, copy the caption, then open the app to post.</p>
            <div className="share-page-platform-grid">
              {workflowPlatforms.map((platform) => {
                const Icon = platform.Icon;
                return (
                  <button
                    key={platform.id}
                    type="button"
                    onClick={() => {
                      void copyText(caption, `${platform.name} caption`);
                      if (platform.openUrl) window.open(platform.openUrl, '_blank', 'noopener,noreferrer');
                    }}
                    className="share-page-platform-card"
                    style={{ '--platform-color': platform.color } as CSSProperties}
                    title={`Copy caption and open ${platform.name}`}
                  >
                    <span className="share-page-platform-card-icon"><Icon className="h-5 w-5" /></span>
                    <span className="share-page-platform-card-name">{platform.name}</span>
                    <span className="share-page-platform-card-action">{platform.actionLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </main>

      {copyStatus && (
        <div className="share-page-copy-toast" role="status" aria-live="polite">{copyStatus}</div>
      )}
    </div>
  );
}
