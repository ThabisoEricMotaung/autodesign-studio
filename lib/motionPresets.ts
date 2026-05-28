export type MotionPresetId =
  | 'smooth-fade'
  | 'luxury-zoom'
  | 'cinematic-reveal'
  | 'tiktok-bounce'
  | 'fitness-energy'
  | 'neon-pulse'
  | 'story-flow'
  | 'soft-floating';

export type MotionPreset = {
  id: MotionPresetId;
  name: string;
  description: string;
  tone: string;
  particleStyle: 'none' | 'soft' | 'energy' | 'neon';
};

export const MOTION_PRESETS: MotionPreset[] = [
  {
    id: 'smooth-fade',
    name: 'Smooth Fade',
    description: 'Gentle opacity, text fade, and a calm CTA finish.',
    tone: 'Elegant',
    particleStyle: 'soft',
  },
  {
    id: 'luxury-zoom',
    name: 'Luxury Zoom',
    description: 'Slow background zoom with polished depth and soft blur.',
    tone: 'Premium',
    particleStyle: 'soft',
  },
  {
    id: 'cinematic-reveal',
    name: 'Cinematic Reveal',
    description: 'Wide reveal sweep, subtle contrast lift, and poster-like timing.',
    tone: 'Cinematic',
    particleStyle: 'none',
  },
  {
    id: 'tiktok-bounce',
    name: 'TikTok Bounce',
    description: 'Short-form bounce with CTA pulse and punchy rhythm.',
    tone: 'Social',
    particleStyle: 'energy',
  },
  {
    id: 'fitness-energy',
    name: 'Fitness Energy',
    description: 'Fast slide, light streaks, and energetic scale motion.',
    tone: 'Active',
    particleStyle: 'energy',
  },
  {
    id: 'neon-pulse',
    name: 'Neon Pulse',
    description: 'Soft neon breathing, glow accents, and loop-friendly timing.',
    tone: 'Night',
    particleStyle: 'neon',
  },
  {
    id: 'story-flow',
    name: 'Story Flow',
    description: 'Vertical story motion with smooth slide and reveal pacing.',
    tone: 'Story',
    particleStyle: 'soft',
  },
  {
    id: 'soft-floating',
    name: 'Soft Floating',
    description: 'Floating depth, slow parallax, and relaxed premium motion.',
    tone: 'Calm',
    particleStyle: 'soft',
  },
];

export const MOTION_PRESET_MAP = new Map(MOTION_PRESETS.map((preset) => [preset.id, preset]));
