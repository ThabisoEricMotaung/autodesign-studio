'use client';

import { Component, useCallback, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const SHARE_PANEL_ERROR = 'Share options unavailable. Please try again.';

class SharePanelErrorBoundary extends Component<{
  children: ReactNode;
  onError: () => void;
}, {
  failed: boolean;
}> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Share panel failed to render', error, info);
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function SharePanelPortal({
  open,
  panelId,
  labelledBy,
  onClose,
  onLoadFailure,
  children,
}: {
  open: boolean;
  panelId: string;
  labelledBy: string;
  onClose: () => void;
  onLoadFailure: (message: string) => void;
  children: ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const failureReported = useRef(false);
  const onCloseRef = useRef(onClose);
  const onLoadFailureRef = useRef(onLoadFailure);
  const portalTarget = typeof document === 'undefined' ? null : document.body;

  const reportFailure = useCallback(() => {
    if (failureReported.current) return;
    failureReported.current = true;
    onCloseRef.current();
    onLoadFailureRef.current(SHARE_PANEL_ERROR);
  }, []);

  useEffect(() => {
    onCloseRef.current = onClose;
    onLoadFailureRef.current = onLoadFailure;
  }, [onClose, onLoadFailure]);

  useEffect(() => {
    if (!open) return;

    if (!document.body) {
      reportFailure();
      return;
    }

    const body = document.body;
    body.classList.add('share-panel-open');

    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => setReady(true));
    });
    const watchdog = window.setTimeout(() => {
      if (!body.querySelector(`[data-share-panel="${panelId}"] .share-modal-card`)) {
        reportFailure();
      }
    }, 1200);

    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
      window.clearTimeout(watchdog);
      body.classList.remove('share-panel-open');
    };
  }, [open, panelId, reportFailure]);

  if (!open || !portalTarget) return null;

  return createPortal(
    <div
      className="share-modal-layer"
      data-share-panel={panelId}
      role="dialog"
      aria-modal="true"
      aria-labelledby={ready ? labelledBy : `${panelId}-loading-title`}
      aria-busy={!ready}
    >
      <div className="share-modal-backdrop" onClick={onClose} />
      <div className="share-modal-card">
        {ready ? (
          <SharePanelErrorBoundary onError={reportFailure}>
            {children}
          </SharePanelErrorBoundary>
        ) : (
          <div className="share-modal-loading" role="status" aria-live="polite">
            <span className="share-modal-loading-spinner" aria-hidden="true" />
            <div>
              <p id={`${panelId}-loading-title`} className="text-sm font-semibold text-slate-950">Loading share options</p>
              <p className="mt-1 text-xs text-slate-500">Preparing your share panel...</p>
            </div>
          </div>
        )}
      </div>
    </div>,
    portalTarget,
  );
}
