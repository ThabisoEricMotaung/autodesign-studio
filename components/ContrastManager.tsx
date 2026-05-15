'use client';

import { useEffect } from 'react';

type RgbaColor = {
  r: number;
  g: number;
  b: number;
  a: number;
};

const CONTRAST_SELECTOR = [
  'button',
  'a[class*="rounded"]',
  'input',
  'textarea',
  'select',
  '[role="button"]',
  '[class*="bg-"]',
  '[class*="gradient"]',
  '[class*="border"]',
].join(',');

const parseColor = (value: string): RgbaColor | null => {
  const rgba = value.match(/rgba?\(([^)]+)\)/);
  if (rgba) {
    const parts = rgba[1].split(',').map((part) => Number.parseFloat(part.trim()));
    if (parts.length >= 3 && parts.every((part) => Number.isFinite(part))) {
      return {
        r: parts[0],
        g: parts[1],
        b: parts[2],
        a: parts[3] ?? 1,
      };
    }
  }

  const hex = value.match(/#([0-9a-f]{3,8})\b/i);
  if (!hex) return null;
  const raw = hex[1];
  const expanded = raw.length === 3
    ? raw.split('').map((char) => `${char}${char}`).join('')
    : raw;
  const r = Number.parseInt(expanded.slice(0, 2), 16);
  const g = Number.parseInt(expanded.slice(2, 4), 16);
  const b = Number.parseInt(expanded.slice(4, 6), 16);
  const a = expanded.length >= 8 ? Number.parseInt(expanded.slice(6, 8), 16) / 255 : 1;
  return Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) ? { r, g, b, a } : null;
};

const luminance = ({ r, g, b }: RgbaColor) => {
  const linear = [r, g, b].map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
};

const blend = (foreground: RgbaColor, background: RgbaColor): RgbaColor => {
  const alpha = foreground.a + background.a * (1 - foreground.a);
  if (alpha <= 0) return { r: 0, g: 0, b: 0, a: 0 };
  return {
    r: (foreground.r * foreground.a + background.r * background.a * (1 - foreground.a)) / alpha,
    g: (foreground.g * foreground.a + background.g * background.a * (1 - foreground.a)) / alpha,
    b: (foreground.b * foreground.a + background.b * background.a * (1 - foreground.a)) / alpha,
    a: alpha,
  };
};

const getColorSamples = (styles: CSSStyleDeclaration) => {
  const values = [
    styles.backgroundColor,
    ...Array.from(styles.backgroundImage.matchAll(/rgba?\([^)]+\)|#[0-9a-f]{3,8}\b/gi)).map((match) => match[0]),
  ];

  return values.map(parseColor).filter((color): color is RgbaColor => Boolean(color));
};

const getElementTone = (element: Element, bodyBackground: RgbaColor) => {
  const styles = window.getComputedStyle(element);
  const samples = getColorSamples(styles);
  if (samples.length === 0) return null;

  const blendedSamples = samples.map((sample) => blend(sample, bodyBackground));
  const average = blendedSamples.reduce((total, sample) => total + luminance(sample), 0) / blendedSamples.length;
  return average > 0.52 ? 'light' : 'dark';
};

const isInteractive = (element: Element) => (
  element instanceof HTMLButtonElement ||
  element instanceof HTMLInputElement ||
  element instanceof HTMLTextAreaElement ||
  element instanceof HTMLSelectElement ||
  element.matches('a, [role="button"]')
);

const applyContrast = () => {
  const bodyBackground = parseColor(window.getComputedStyle(document.body).backgroundColor) ?? {
    r: 2,
    g: 6,
    b: 23,
    a: 1,
  };

  const elements = Array.from(document.querySelectorAll<HTMLElement>(CONTRAST_SELECTOR));
  elements.forEach((element) => {
    if (element.closest('.flyer-card')) return;
    if (!element.closest('.app-chrome')) return;

    const tone = getElementTone(element, bodyBackground);
    if (!tone) return;

    element.dataset.adaptiveTone = tone;
    element.style.setProperty('--adaptive-fg', tone === 'light' ? '#111827' : '#f8fafc');
    element.style.setProperty('--adaptive-secondary', tone === 'light' ? '#243447' : '#cbd5e1');
    element.style.setProperty('--adaptive-muted', tone === 'light' ? '#475569' : '#94a3b8');

    if (isInteractive(element)) {
      element.dataset.adaptiveControl = 'true';
    }
  });
};

export default function ContrastManager() {
  useEffect(() => {
    let frame = 0;
    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(applyContrast);
    };

    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      attributes: true,
      childList: true,
      subtree: true,
      attributeFilter: ['class', 'style', 'data-theme'],
    });
    window.addEventListener('resize', schedule);
    const interval = window.setInterval(schedule, 5 * 60 * 1000);

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', schedule);
      window.clearInterval(interval);
    };
  }, []);

  return null;
}
