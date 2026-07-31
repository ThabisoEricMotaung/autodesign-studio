'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { BrandKit } from './FlyerEditor';
import DarkDropdown from './DarkDropdown';
import SmartLocationInput from './SmartLocationInput';
import { type GeneratorContext } from '@/lib/projects';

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

type ApiErrorResponse = {
  error?: string;
  code?: string;
  serverConfigurationIssue?: boolean;
};

type ImagePipelineResult = {
  src?: string;
  error?: string;
};

export type FlyerTemplate = 'default' | 'luxury' | 'nightclub' | 'restaurant' | 'corporate' | 'street';
type CreativeGuidanceMode = 'beginner' | 'advanced' | 'creative-director';
export type GenerationAction = 'full' | 'campaign' | 'copy' | 'image' | 'headline' | 'cta';
type CreativeSuggestion = {
  mood: string;
  visualStyle: string;
  colorTheme: string;
};
type AutofillSuggestion = CreativeSuggestion & {
  eventType: string;
  headline: string;
  cta: string;
  targetAudience: string;
  chips: string[];
};
type CreativeFieldTouched = {
  eventType: boolean;
  mood: boolean;
  visualStyle: boolean;
  colorTheme: boolean;
  headline: boolean;
  cta: boolean;
  targetAudience: boolean;
};

const RECOMMENDED_PROMPT_LENGTH = 5000;
const MAX_IMPORT_FILE_SIZE = 8 * 1024 * 1024;
const GENERATION_TIMEOUT_MS = 90000;
const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';
const SAFE_IMPORT_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const GENERATION_TEMPORARILY_UNAVAILABLE = 'Generation is temporarily unavailable. Please try again shortly.';
const SERVER_CONFIG_TOAST = GENERATION_TEMPORARILY_UNAVAILABLE;

const MODE_OPTIONS = [
  { value: 'generate', label: 'Generate from Prompt' },
  { value: 'import', label: 'Import & Enhance' },
];

const DESIGN_TYPE_OPTIONS = [
  { value: 'flyer', label: 'Flyer' },
  { value: 'poster', label: 'Poster' },
  { value: 'social', label: 'Social Media' },
];

const CREATIVE_GUIDANCE_OPTIONS = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'advanced', label: 'Advanced' },
  { value: 'creative-director', label: 'Creative Director' },
];

const EVENT_TYPE_OPTIONS = [
  { value: 'Rooftop Party', label: 'Rooftop Party' },
  { value: 'Luxury Networking', label: 'Luxury Networking' },
  { value: 'Jazz Night', label: 'Jazz Night' },
  { value: 'Fashion Event', label: 'Fashion Event' },
  { value: 'Club Launch', label: 'Club Launch' },
  { value: 'Restaurant Promo', label: 'Restaurant Promo' },
  { value: 'Corporate Event', label: 'Corporate Event' },
  { value: 'Product Launch', label: 'Product Launch' },
  { value: 'Podcast Promo', label: 'Podcast Promo' },
  { value: 'Live Music Event', label: 'Live Music Event' },
  { value: 'DJ Night', label: 'DJ Night' },
  { value: 'Wine Tasting', label: 'Wine Tasting' },
  { value: 'Art Exhibition', label: 'Art Exhibition' },
  { value: 'Brunch Event', label: 'Brunch Event' },
  { value: 'Tech Meetup', label: 'Tech Meetup' },
  { value: 'University Event', label: 'University Event' },
  { value: 'Church Conference', label: 'Church Conference' },
  { value: 'Fitness Campaign', label: 'Fitness Campaign' },
  { value: 'Real Estate Showcase', label: 'Real Estate Showcase' },
  { value: 'Wedding Reception', label: 'Wedding Reception' },
  { value: 'Birthday Celebration', label: 'Birthday Celebration' },
  { value: 'Luxury Brand Promo', label: 'Luxury Brand Promo' },
  { value: 'Business Seminar', label: 'Business Seminar' },
  { value: 'Workshop / Masterclass', label: 'Workshop / Masterclass' },
  { value: 'Food Festival', label: 'Food Festival' },
  { value: 'Travel Experience', label: 'Travel Experience' },
];

const MOOD_OPTIONS = [
  { value: 'Luxury', label: 'Luxury' },
  { value: 'Elegant', label: 'Elegant' },
  { value: 'Bold', label: 'Bold' },
  { value: 'Energetic', label: 'Energetic' },
  { value: 'Futuristic', label: 'Futuristic' },
  { value: 'Minimalist', label: 'Minimalist' },
  { value: 'Sophisticated', label: 'Sophisticated' },
  { value: 'Vibrant', label: 'Vibrant' },
  { value: 'Romantic', label: 'Romantic' },
  { value: 'Dark Luxury', label: 'Dark Luxury' },
  { value: 'Neon', label: 'Neon' },
  { value: 'Editorial', label: 'Editorial' },
  { value: 'Luxury Street', label: 'Luxury Street' },
  { value: 'Premium Corporate', label: 'Premium Corporate' },
  { value: 'Afrocentric', label: 'Afrocentric' },
  { value: 'Tropical', label: 'Tropical' },
  { value: 'Moody', label: 'Moody' },
  { value: 'Playful', label: 'Playful' },
  { value: 'High Fashion', label: 'High Fashion' },
  { value: 'Cinematic Noir', label: 'Cinematic Noir' },
  { value: 'Organic', label: 'Organic' },
  { value: 'Techy', label: 'Techy' },
  { value: 'Clean Modern', label: 'Clean Modern' },
];

const VISUAL_STYLE_OPTIONS = [
  { value: 'Cinematic', label: 'Cinematic' },
  { value: 'Editorial', label: 'Editorial' },
  { value: 'Magazine Style', label: 'Magazine Style' },
  { value: 'Luxury Branding', label: 'Luxury Branding' },
  { value: 'Street Photography', label: 'Street Photography' },
  { value: 'Hyperrealistic', label: 'Hyperrealistic' },
  { value: 'Minimal', label: 'Minimal' },
  { value: 'Retro', label: 'Retro' },
  { value: 'Film Look', label: 'Film Look' },
  { value: 'Neon Cyberpunk', label: 'Neon Cyberpunk' },
  { value: 'Matte Luxury', label: 'Matte Luxury' },
  { value: 'Studio Photography', label: 'Studio Photography' },
  { value: 'Vogue Inspired', label: 'Vogue Inspired' },
  { value: 'Apple Style', label: 'Apple Style' },
  { value: 'Futuristic UI', label: 'Futuristic UI' },
  { value: '3D Render', label: '3D Render' },
  { value: 'Luxury Gold', label: 'Luxury Gold' },
  { value: 'Afro Luxury', label: 'Afro Luxury' },
  { value: 'Architectural', label: 'Architectural' },
  { value: 'Luxury Lifestyle', label: 'Luxury Lifestyle' },
  { value: 'Dark Mode Aesthetic', label: 'Dark Mode Aesthetic' },
];

const AUDIENCE_OPTIONS = [
  { value: 'Young professionals', label: 'Young professionals' },
  { value: 'VIP guests', label: 'VIP guests' },
  { value: 'Local food lovers', label: 'Local food lovers' },
  { value: 'Creative community', label: 'Creative community' },
  { value: 'Corporate teams', label: 'Corporate teams' },
  { value: 'Nightlife crowd', label: 'Nightlife crowd' },
];

const COLOR_THEME_OPTIONS = [
  { value: 'Navy + Gold', label: 'Navy + Gold' },
  { value: 'Black + Gold', label: 'Black + Gold' },
  { value: 'Emerald + Ivory', label: 'Emerald + Ivory' },
  { value: 'Monochrome', label: 'Monochrome' },
  { value: 'Rose Gold', label: 'Rose Gold' },
  { value: 'Neon Purple', label: 'Neon Purple' },
  { value: 'Matte Black', label: 'Matte Black' },
  { value: 'Royal Blue', label: 'Royal Blue' },
  { value: 'Champagne Cream', label: 'Champagne Cream' },
  { value: 'Afro Earth Tones', label: 'Afro Earth Tones' },
  { value: 'Sunset Orange', label: 'Sunset Orange' },
  { value: 'Luxury Red', label: 'Luxury Red' },
  { value: 'Silver + White', label: 'Silver + White' },
  { value: 'Forest Green', label: 'Forest Green' },
  { value: 'Tech Blue', label: 'Tech Blue' },
  { value: 'Cyber Neon', label: 'Cyber Neon' },
  { value: 'Coffee Beige', label: 'Coffee Beige' },
  { value: 'Dark Emerald', label: 'Dark Emerald' },
  { value: 'Minimal White', label: 'Minimal White' },
  { value: 'Deep Burgundy', label: 'Deep Burgundy' },
];

const SMART_EVENT_SUGGESTIONS: Record<string, CreativeSuggestion> = {
  'Rooftop Party': { mood: 'Luxury', visualStyle: 'Cinematic', colorTheme: 'Navy + Gold' },
  'Tech Meetup': { mood: 'Futuristic', visualStyle: 'Apple Style', colorTheme: 'Tech Blue' },
  'Fashion Event': { mood: 'High Fashion', visualStyle: 'Editorial', colorTheme: 'Black + Gold' },
  'Luxury Networking': { mood: 'Sophisticated', visualStyle: 'Luxury Branding', colorTheme: 'Champagne Cream' },
  'Jazz Night': { mood: 'Elegant', visualStyle: 'Film Look', colorTheme: 'Navy + Gold' },
  'Club Launch': { mood: 'Neon', visualStyle: 'Neon Cyberpunk', colorTheme: 'Cyber Neon' },
  'Restaurant Promo': { mood: 'Romantic', visualStyle: 'Studio Photography', colorTheme: 'Coffee Beige' },
  'Corporate Event': { mood: 'Premium Corporate', visualStyle: 'Apple Style', colorTheme: 'Silver + White' },
  'Product Launch': { mood: 'Clean Modern', visualStyle: '3D Render', colorTheme: 'Tech Blue' },
  'Podcast Promo': { mood: 'Bold', visualStyle: 'Studio Photography', colorTheme: 'Monochrome' },
  'Live Music Event': { mood: 'Energetic', visualStyle: 'Film Look', colorTheme: 'Sunset Orange' },
  'DJ Night': { mood: 'Dark Luxury', visualStyle: 'Dark Mode Aesthetic', colorTheme: 'Neon Purple' },
  'Wine Tasting': { mood: 'Elegant', visualStyle: 'Luxury Lifestyle', colorTheme: 'Deep Burgundy' },
  'Art Exhibition': { mood: 'Editorial', visualStyle: 'Magazine Style', colorTheme: 'Minimal White' },
  'Brunch Event': { mood: 'Playful', visualStyle: 'Editorial', colorTheme: 'Champagne Cream' },
  'University Event': { mood: 'Vibrant', visualStyle: 'Street Photography', colorTheme: 'Royal Blue' },
  'Church Conference': { mood: 'Sophisticated', visualStyle: 'Minimal', colorTheme: 'Emerald + Ivory' },
  'Fitness Campaign': { mood: 'Energetic', visualStyle: 'Hyperrealistic', colorTheme: 'Tech Blue' },
  'Real Estate Showcase': { mood: 'Luxury', visualStyle: 'Architectural', colorTheme: 'Emerald + Ivory' },
  'Wedding Reception': { mood: 'Romantic', visualStyle: 'Luxury Lifestyle', colorTheme: 'Rose Gold' },
  'Birthday Celebration': { mood: 'Playful', visualStyle: 'Studio Photography', colorTheme: 'Sunset Orange' },
  'Luxury Brand Promo': { mood: 'Dark Luxury', visualStyle: 'Matte Luxury', colorTheme: 'Black + Gold' },
  'Business Seminar': { mood: 'Premium Corporate', visualStyle: 'Apple Style', colorTheme: 'Royal Blue' },
  'Workshop / Masterclass': { mood: 'Clean Modern', visualStyle: 'Minimal', colorTheme: 'Monochrome' },
  'Food Festival': { mood: 'Vibrant', visualStyle: 'Street Photography', colorTheme: 'Afro Earth Tones' },
  'Travel Experience': { mood: 'Tropical', visualStyle: 'Luxury Lifestyle', colorTheme: 'Sunset Orange' },
};

const EVENT_SEMANTIC_HINTS: Record<string, string[]> = {
  'Rooftop Party': ['rooftop', 'skyline', 'terrace', 'sunset social'],
  'Luxury Networking': ['networking', 'young professionals', 'professional mixer', 'vip networking', 'luxury rooftop networking'],
  'Jazz Night': ['jazz', 'saxophone', 'lounge music', 'live jazz'],
  'Fashion Event': ['fashion', 'runway', 'style launch', 'high fashion', 'couture'],
  'Club Launch': ['club launch', 'nightclub launch', 'new club', 'venue launch'],
  'Restaurant Promo': ['restaurant', 'dinner', 'menu', 'chef', 'table booking'],
  'Corporate Event': ['corporate', 'company event', 'business event', 'executive'],
  'Product Launch': ['product launch', 'launch campaign', 'new product', 'drop'],
  'Podcast Promo': ['podcast', 'episode', 'hosted by', 'listen now'],
  'Live Music Event': ['live music', 'band', 'concert', 'performance'],
  'DJ Night': ['dj', 'dance floor', 'afrobeats', 'house music', 'nightlife'],
  'Wine Tasting': ['wine', 'tasting', 'vineyard', 'sommelier'],
  'Art Exhibition': ['art', 'exhibition', 'gallery', 'artist showcase'],
  'Brunch Event': ['brunch', 'breakfast', 'sunday social', 'day party'],
  'Tech Meetup': ['tech', 'ai startup', 'startup', 'meetup', 'conference', 'saas', 'founders', 'developer'],
  'University Event': ['university', 'campus', 'student', 'varsity'],
  'Church Conference': ['church', 'faith', 'conference', 'ministry'],
  'Fitness Campaign': ['fitness', 'gym', 'wellness', 'training', 'workout'],
  'Real Estate Showcase': ['real estate', 'property', 'showcase', 'open house', 'development'],
  'Wedding Reception': ['wedding', 'reception', 'bride', 'groom'],
  'Birthday Celebration': ['birthday', 'celebration', 'party'],
  'Luxury Brand Promo': ['luxury brand', 'premium brand', 'brand promo', 'exclusive collection'],
  'Business Seminar': ['seminar', 'business seminar', 'masterclass', 'leadership'],
  'Workshop / Masterclass': ['workshop', 'masterclass', 'training session', 'class'],
  'Food Festival': ['food festival', 'festival', 'street food', 'market'],
  'Travel Experience': ['travel', 'experience', 'tourism', 'destination', 'getaway'],
};

const MOOD_SEMANTIC_HINTS: Record<string, string[]> = {
  Luxury: ['luxury', 'premium', 'exclusive', 'vip'],
  Elegant: ['elegant', 'refined', 'classy'],
  Bold: ['bold', 'striking', 'powerful'],
  Energetic: ['energetic', 'dynamic', 'high energy'],
  Futuristic: ['futuristic', 'ai', 'future', 'innovation', 'startup'],
  Minimalist: ['minimalist', 'minimal', 'clean'],
  Sophisticated: ['sophisticated', 'networking', 'professional', 'executive'],
  Vibrant: ['vibrant', 'colorful', 'festival'],
  Romantic: ['romantic', 'date night', 'wedding'],
  'Dark Luxury': ['dark luxury', 'nightlife', 'black tie'],
  Neon: ['neon', 'cyber', 'glow'],
  Editorial: ['editorial', 'magazine', 'campaign'],
  'Luxury Street': ['street luxury', 'urban luxury', 'luxury street'],
  'Premium Corporate': ['premium corporate', 'corporate', 'business'],
  Afrocentric: ['afrocentric', 'african', 'afro', 'johannesburg', 'joburg'],
  Tropical: ['tropical', 'travel', 'resort'],
  Moody: ['moody', 'atmospheric'],
  Playful: ['playful', 'fun', 'birthday'],
  'High Fashion': ['high fashion', 'runway', 'couture'],
  'Cinematic Noir': ['noir', 'cinematic noir'],
  Organic: ['organic', 'natural', 'earthy'],
  Techy: ['techy', 'tech', 'developer'],
  'Clean Modern': ['clean modern', 'modern', 'clean'],
};

const STYLE_SEMANTIC_HINTS: Record<string, string[]> = {
  Cinematic: ['cinematic', 'movie', 'nightlife energy', 'dramatic'],
  Editorial: ['editorial', 'fashion', 'magazine'],
  'Magazine Style': ['magazine', 'cover story'],
  'Luxury Branding': ['luxury branding', 'brand system', 'premium brand'],
  'Street Photography': ['street photography', 'urban', 'street'],
  Hyperrealistic: ['hyperrealistic', 'realistic'],
  Minimal: ['minimal', 'minimalist'],
  Retro: ['retro', 'vintage'],
  'Film Look': ['film look', 'film grain', 'analog'],
  'Neon Cyberpunk': ['cyberpunk', 'neon'],
  'Matte Luxury': ['matte luxury', 'matte black'],
  'Studio Photography': ['studio', 'portrait', 'product photo'],
  'Vogue Inspired': ['vogue', 'high fashion', 'runway'],
  'Apple Style': ['apple style', 'startup', 'ai', 'tech', 'modern corporate'],
  'Futuristic UI': ['futuristic ui', 'interface', 'dashboard'],
  '3D Render': ['3d', 'render'],
  'Luxury Gold': ['gold', 'luxury gold'],
  'Afro Luxury': ['afro luxury', 'afrocentric luxury'],
  Architectural: ['architectural', 'property', 'real estate'],
  'Luxury Lifestyle': ['lifestyle', 'luxury lifestyle', 'travel'],
  'Dark Mode Aesthetic': ['dark mode', 'nightlife', 'dark aesthetic'],
};

const COLOR_SEMANTIC_HINTS: Record<string, string[]> = {
  'Navy + Gold': ['navy gold', 'navy + gold', 'rooftop', 'networking'],
  'Black + Gold': ['black gold', 'black + gold', 'fashion', 'luxury'],
  'Emerald + Ivory': ['emerald', 'ivory', 'property', 'church'],
  Monochrome: ['monochrome', 'black and white', 'minimal'],
  'Rose Gold': ['rose gold', 'wedding', 'feminine'],
  'Neon Purple': ['neon purple', 'purple', 'dj'],
  'Matte Black': ['matte black', 'black'],
  'Royal Blue': ['royal blue', 'university', 'business'],
  'Champagne Cream': ['champagne', 'cream', 'elegant'],
  'Afro Earth Tones': ['earth tones', 'afro', 'afrocentric', 'earthy'],
  'Sunset Orange': ['sunset', 'orange', 'warm'],
  'Luxury Red': ['red', 'luxury red'],
  'Silver + White': ['silver white', 'silver + white', 'corporate'],
  'Forest Green': ['forest green', 'green', 'organic'],
  'Tech Blue': ['tech blue', 'tech', 'ai', 'startup'],
  'Cyber Neon': ['cyber neon', 'cyber', 'neon'],
  'Coffee Beige': ['coffee', 'beige', 'restaurant'],
  'Dark Emerald': ['dark emerald', 'emerald nightlife'],
  'Minimal White': ['minimal white', 'white', 'gallery'],
  'Deep Burgundy': ['burgundy', 'wine'],
};

const CTA_BY_EVENT: Record<string, string> = {
  'Rooftop Party': 'Reserve Your Spot',
  'Luxury Networking': 'Reserve Now',
  'Jazz Night': 'Reserve Now',
  'Fashion Event': 'RSVP Now',
  'Club Launch': 'Join The Launch',
  'Restaurant Promo': 'Book A Table',
  'Corporate Event': 'Register Now',
  'Product Launch': 'Discover More',
  'Podcast Promo': 'Listen Now',
  'Live Music Event': 'Get Tickets',
  'DJ Night': 'Book Your Spot',
  'Wine Tasting': 'Reserve A Seat',
  'Art Exhibition': 'View The Collection',
  'Brunch Event': 'Book Brunch',
  'Tech Meetup': 'Register Now',
  'University Event': 'Join Us',
  'Church Conference': 'Register Today',
  'Fitness Campaign': 'Start Today',
  'Real Estate Showcase': 'Book A Viewing',
  'Wedding Reception': 'RSVP Today',
  'Birthday Celebration': 'Celebrate With Us',
  'Luxury Brand Promo': 'Shop The Drop',
  'Business Seminar': 'Reserve Your Seat',
  'Workshop / Masterclass': 'Save Your Seat',
  'Food Festival': 'Get Tickets',
  'Travel Experience': 'Book The Experience',
};

const AUDIENCE_SEMANTIC_HINTS: Record<string, string[]> = {
  'Young professionals': ['young professionals', 'networking', 'startup', 'rooftop', 'joburg', 'johannesburg'],
  'VIP guests': ['vip', 'exclusive', 'luxury', 'private'],
  'Local food lovers': ['food', 'restaurant', 'brunch', 'chef', 'dinner'],
  'Creative community': ['creative', 'fashion', 'art', 'gallery', 'music'],
  'Corporate teams': ['corporate', 'business', 'teams', 'company', 'seminar'],
  'Nightlife crowd': ['nightlife', 'club', 'dj', 'party', 'dance'],
};

const CHIP_HINTS = [
  'Luxury',
  'Cinematic',
  'Elegant',
  'Corporate',
  'Afrocentric',
  'Futuristic',
  'Nightlife',
  'Editorial',
  'Minimal',
  'VIP',
];

const PROMPT_EXAMPLES = [
  {
    eventType: 'Jazz Night',
    mood: 'Elegant',
    location: 'downtown lounge',
    audience: 'Creative community',
    visualStyle: 'Cinematic',
    headline: 'Midnight Jazz Sessions',
    cta: 'Reserve Now',
    colorTheme: 'Navy + Gold',
  },
  {
    eventType: 'Rooftop Party',
    mood: 'Luxury',
    location: 'city rooftop',
    audience: 'Young professionals',
    visualStyle: 'Luxury Lifestyle',
    headline: 'Golden Hour Social',
    cta: 'Book Your Spot',
    colorTheme: 'Sunset Orange',
  },
  {
    eventType: 'Restaurant Promo',
    mood: 'Romantic',
    location: 'boutique restaurant',
    audience: 'Local food lovers',
    visualStyle: 'Editorial',
    headline: 'Dinner Under The Lights',
    cta: 'Book A Table',
    colorTheme: 'Coffee Beige',
  },
  {
    eventType: 'Tech Meetup',
    mood: 'Futuristic',
    location: 'startup hub',
    audience: 'Young professionals',
    visualStyle: 'Apple Style',
    headline: 'AI Founders Night',
    cta: 'Register Now',
    colorTheme: 'Tech Blue',
  },
  {
    eventType: 'Fashion Event',
    mood: 'High Fashion',
    location: 'gallery venue',
    audience: 'Creative community',
    visualStyle: 'Editorial',
    headline: 'The After Dark Collection',
    cta: 'RSVP Now',
    colorTheme: 'Black + Gold',
  },
  {
    eventType: 'Fitness Campaign',
    mood: 'Energetic',
    location: 'premium fitness studio',
    audience: 'Young professionals',
    visualStyle: 'Hyperrealistic',
    headline: 'Stronger This Month',
    cta: 'Start Today',
    colorTheme: 'Tech Blue',
  },
  {
    eventType: 'Real Estate Showcase',
    mood: 'Luxury',
    location: 'new development showroom',
    audience: 'VIP guests',
    visualStyle: 'Architectural',
    headline: 'Private Property Preview',
    cta: 'Book A Viewing',
    colorTheme: 'Emerald + Ivory',
  },
] as const;

const getErrorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);

const isServerConfigurationIssue = (data: unknown) => Boolean(
  data
  && typeof data === 'object'
  && (
    (data as ApiErrorResponse).serverConfigurationIssue
    || (data as ApiErrorResponse).code === 'OPENAI_API_KEY_MISSING'
    || (data as ApiErrorResponse).code === 'OPENAI_INVALID_API_KEY'
  ),
);

const normalizeBrief = (value: string) => value.toLowerCase().replace(/[^a-z0-9+/\s]/g, ' ').replace(/\s+/g, ' ').trim();

const scoreHints = (normalizedBrief: string, hints: string[]) => hints.reduce((score, hint) => {
  const normalizedHint = normalizeBrief(hint);
  if (!normalizedHint) return score;
  if (normalizedBrief.includes(normalizedHint)) return score + Math.max(3, normalizedHint.split(' ').length * 2);

  const hintWords = normalizedHint.split(' ').filter((word) => word.length > 2);
  return score + hintWords.filter((word) => normalizedBrief.includes(word)).length;
}, 0);

const pickSemanticMatch = (normalizedBrief: string, hintsByValue: Record<string, string[]>, fallback: string) => {
  let bestValue = fallback;
  let bestScore = 0;

  Object.entries(hintsByValue).forEach(([value, hints]) => {
    const score = scoreHints(normalizedBrief, [value, ...hints]);
    if (score > bestScore) {
      bestScore = score;
      bestValue = value;
    }
  });

  return bestValue;
};

const CREATIVE_TIPS = [
  'Premium layouts favor bold headlines, minimal copy, and a single strong visual anchor.',
  'Luxury themes work best when spacing is generous and typography feels refined.',
  'Cinematic compositions benefit from dramatic lighting, clean structure, and subtle mood.',
  'Modern designs perform with restrained palettes, crisp typography, and confident contrast.',
  'Effective creative direction connects mood, audience, and CTA in one memorable line.',
];

const LOADING_STAGES = [
  'Preparing brief',
  'Generating copy',
  'Creating visuals',
  'Building preview',
  'Finalizing export',
];
const COOLDOWN_DURATION_S = 20;

type EnhancementBrandTone = 'luxury' | 'modern' | 'cinematic' | 'premium';

const ENHANCEMENT_ACTIONS: Array<{
  key: EnhancementBrandTone;
  label: string;
  mood: string;
  visualStyle: string;
  colorTheme: string;
  cta: string;
  headlineHint: string;
}> = [
  {
    key: 'luxury',
    label: 'Make more luxury',
    mood: 'Luxury',
    visualStyle: 'Luxury Branding',
    colorTheme: 'Black + Gold',
    cta: 'Reserve Now',
    headlineHint: 'Exclusive Experience',
  },
  {
    key: 'modern',
    label: 'Make more modern',
    mood: 'Futuristic',
    visualStyle: 'Apple Style',
    colorTheme: 'Tech Blue',
    cta: 'Discover More',
    headlineHint: 'Innovative Launch',
  },
  {
    key: 'cinematic',
    label: 'Make more cinematic',
    mood: 'Cinematic Noir',
    visualStyle: 'Cinematic',
    colorTheme: 'Deep Burgundy',
    cta: 'Join Us',
    headlineHint: 'A Dramatic Evening',
  },
  {
    key: 'premium',
    label: 'Make more premium',
    mood: 'Sophisticated',
    visualStyle: 'Luxury Branding',
    colorTheme: 'Navy + Gold',
    cta: 'Book Now',
    headlineHint: 'Signature Experience',
  },
];

const buildHeadlineVariants = (brief: string, eventType: string, mood: string) => {
  const normalizedBrief = normalizeBrief(brief);
  const base = buildHeadlineSuggestion(brief, eventType, mood);
  const eventName = eventType.replace(/\s*\/\s*/g, ' ');
  return [
    base,
    `${mood} ${toTitleCase(eventName)}`,
    `A ${mood.toLowerCase()} ${toTitleCase(eventName)} Experience`,
  ].filter(Boolean);
};

const buildCtaVariants = (eventType: string, currentCta: string) => {
  const base = currentCta.trim() || CTA_BY_EVENT[eventType] || 'Reserve Now';
  return [
    base,
    'Book Your Spot',
    'Learn More',
    'Join Us',
  ].filter(Boolean);
};

const buildCompositionIdeas = (type: string, mood: string) => {
  const baseIdeas = {
    flyer: [
      'Center a premium hero image with clean supporting copy.',
      'Use generous white space and a strong headline hierarchy.',
      'Balance text and imagery for a luxurious visual rhythm.',
    ],
    poster: [
      'Keep the headline bold and let the imagery breathe.',
      'Deploy contrast for a dramatic, high-impact look.',
      'Use minimal text with a strong focal point.',
    ],
    social: [
      'Create a striking square layout with a bold CTA.',
      'Use layered texture and subtle gradients for depth.',
      'Keep messaging short, direct, and scroll-stopping.',
    ],
  } as Record<string, string[]>;

  const ideas = baseIdeas[type] ?? baseIdeas.flyer;
  if (!mood) return ideas;
  return ideas.map((idea) => `${mood} tone: ${idea}`);
};

const CONTENT_LIMITS = {
  headline: { maxChars: 150, recommendedChars: 80, maxWords: 5, recommendedWords: 3, label: 'Headline' },
  cta: { maxChars: 60, recommendedChars: 35, maxWords: 3, recommendedWords: 2, label: 'CTA' },
};

const buildPromptCoachingMessages = ({
  brief,
  headline,
  cta,
  promptText,
  visualStyle,
  mood,
}: {
  brief: string;
  headline: string;
  cta: string;
  promptText: string;
  visualStyle: string;
  mood: string;
}) => {
  const messages: string[] = [];
  const trimmedHeadline = headline.trim();
  const trimmedCta = cta.trim();
  const trimmedPrompt = promptText.trim();

  if (!trimmedPrompt && !brief.trim()) {
    messages.push('Start with a simple idea and the studio will craft a premium brief for you.');
  }

  if (trimmedHeadline.length > CONTENT_LIMITS.headline.recommendedChars) {
    messages.push('Your headline may be too long for a premium layout. Shorter is stronger.');
  } else if (trimmedHeadline.split(/\s+/).length > CONTENT_LIMITS.headline.recommendedWords) {
    messages.push('Shorter headlines perform better in premium creative direction.');
  }

  if (trimmedCta.split(/\s+/).length > CONTENT_LIMITS.cta.recommendedWords) {
    messages.push('Shorter CTAs perform better on premium layouts.');
  }

  if (trimmedPrompt && trimmedPrompt.split(/\s+/).length > 80) {
    messages.push('A more concise prompt often results in a cleaner, more focused design.');
  }

  if (['Luxury Branding', 'Cinematic', 'Apple Style'].includes(visualStyle) || mood === 'Luxury') {
    messages.push('Luxury and cinematic themes work best with minimal wording and spacious hierarchy.');
  }

  return messages.slice(0, 3);
};

const toTitleCase = (value: string) => value.replace(/\w\S*/g, (word) => `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`);

const buildHeadlineSuggestion = (brief: string, eventType: string, mood: string) => {
  const normalizedBrief = normalizeBrief(brief);
  if (normalizedBrief.includes('ai startup')) return 'Future Founders Forum';
  if (normalizedBrief.includes('rooftop') && normalizedBrief.includes('networking')) return 'Skyline Social Club';
  if (normalizedBrief.includes('fashion')) return 'After Dark Atelier';
  if (normalizedBrief.includes('jazz')) return 'Midnight Jazz Sessions';
  if (normalizedBrief.includes('restaurant')) return 'Dinner Under The Lights';
  if (normalizedBrief.includes('wine')) return 'The Private Tasting Room';
  if (normalizedBrief.includes('real estate') || normalizedBrief.includes('property')) return 'Signature Property Showcase';
  if (normalizedBrief.includes('wedding')) return 'An Elegant Evening Reception';

  const eventName = eventType.replace(/\s*\/\s*/g, ' ');
  return `${mood} ${toTitleCase(eventName)}`;
};

const buildAutofillSuggestion = (brief: string): AutofillSuggestion => {
  const normalizedBrief = normalizeBrief(brief);
  const eventType = pickSemanticMatch(normalizedBrief, EVENT_SEMANTIC_HINTS, 'Rooftop Party');
  const eventSuggestion = SMART_EVENT_SUGGESTIONS[eventType] ?? SMART_EVENT_SUGGESTIONS['Rooftop Party'];
  const mood = pickSemanticMatch(normalizedBrief, MOOD_SEMANTIC_HINTS, eventSuggestion.mood);
  const visualStyle = pickSemanticMatch(normalizedBrief, STYLE_SEMANTIC_HINTS, eventSuggestion.visualStyle);
  const colorTheme = pickSemanticMatch(normalizedBrief, COLOR_SEMANTIC_HINTS, eventSuggestion.colorTheme);
  const targetAudience = pickSemanticMatch(normalizedBrief, AUDIENCE_SEMANTIC_HINTS, 'Young professionals');
  const cta = CTA_BY_EVENT[eventType] ?? 'Reserve Now';
  const headline = buildHeadlineSuggestion(brief, eventType, mood);
  const chips = CHIP_HINTS.filter((chip) => normalizedBrief.includes(normalizeBrief(chip)) || [mood, visualStyle, colorTheme, eventType, targetAudience].join(' ').includes(chip)).slice(0, 4);

  return {
    eventType,
    mood,
    visualStyle,
    colorTheme,
    targetAudience,
    headline,
    cta,
    chips: chips.length ? chips : [mood, visualStyle, colorTheme, targetAudience].slice(0, 4),
  };
};

const readJsonResponse = async (response: Response) => {
  try {
    return await response.json();
  } catch (error) {
    const message = `Failed to parse generation API response: ${getErrorMessage(error)}`;
    console.error(message, {
      status: response.status,
      ok: response.ok,
      error,
    });
    throw new Error(message);
  }
};

const fetchWithTimeout = async (url: string, options: RequestInit, timeoutMs: number) => {
  const externalSignal = options.signal;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => {
    controller.abort(new DOMException(`Generation request timed out after ${Math.round(timeoutMs / 1000)} seconds.`, 'TimeoutError'));
  }, timeoutMs);

  const abortFromExternalSignal = () => {
    controller.abort(externalSignal instanceof AbortSignal ? externalSignal.reason : undefined);
  };

  if (externalSignal instanceof AbortSignal) {
    if (externalSignal.aborted) {
      abortFromExternalSignal();
    } else {
      externalSignal.addEventListener('abort', abortFromExternalSignal, { once: true });
    }
  }

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) {
      const reason = controller.signal.reason;
      const message = reason instanceof Error && reason.message
        ? reason.message
        : 'Generation request was cancelled or timed out.';
      throw new Error(message);
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
    if (externalSignal instanceof AbortSignal) {
      externalSignal.removeEventListener('abort', abortFromExternalSignal);
    }
  }
};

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
        className="adaptive-control adaptive-focus flex w-full items-center justify-between gap-3 rounded-3xl border px-4 py-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] outline-none transition"
      >
        <span>{selectedOption.label}</span>
        <span className={`text-xs text-cyan-200 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true">v</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={`${modeLabel} Template options`}
          className="adaptive-surface absolute left-0 right-0 top-[calc(100%+0.5rem)] z-50 overflow-hidden rounded-3xl border p-1.5 shadow-[0_24px_70px_rgba(15,23,42,0.55)] backdrop-blur-3xl"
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
                    ? 'theme-menu-active text-primary ring-1 ring-cyan-300/30'
                    : 'text-secondary hover:bg-white/10 hover:text-primary'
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

export default function Generator({ onGenerationComplete, onImportComplete, onGenerationStart, onGenerationEnd, selectedTemplate, onTemplateChange, brandKit, restoredContext, onContextChange, onCreditCheck, onCreditConsume, onUpgradeRequest, onBrandLearn }: {
  onGenerationComplete?: (result: GenerationResult) => void;
  onImportComplete?: (result: GenerationResult) => void;
  onGenerationStart?: () => void;
  onGenerationEnd?: () => void;
  selectedTemplate?: FlyerTemplate;
  onTemplateChange?: (template: FlyerTemplate) => void;
  brandKit?: BrandKit;
  restoredContext?: GeneratorContext;
  onContextChange?: (ctx: GeneratorContext) => void;
  /** Return { allowed, reason } before running generation. */
  onCreditCheck?: (action: GenerationAction) => { allowed: boolean; reason?: string };
  /** Called immediately after a successful generation to consume credits. */
  onCreditConsume?: (action: GenerationAction) => void;
  /** Called when user should be shown the upgrade modal. */
  onUpgradeRequest?: () => void;
  /**
   * Called after a successful generation with learning data for Brand Manager.
   * The parent records the event so Generator stays unaware of brand memory internals.
   */
  onBrandLearn?: (data: {
    eventType: string; mood: string; visualStyle: string; colorTheme: string;
    fontStyle: string; headline: string; cta: string; targetAudience: string; designType: string;
  }) => void;
}) {
  const [prompt, setPrompt] = useState(restoredContext?.prompt ?? '');
  const [type, setType] = useState(restoredContext?.designType ?? 'flyer');
  const [mode, setMode] = useState('generate');
  const [loading, setLoading] = useState(false);
  const [activeGenerationAction, setActiveGenerationAction] = useState<GenerationAction | null>(null);
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [error, setError] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const [promptHelpOpen, setPromptHelpOpen] = useState(false);
  const [brandEventDescription, setBrandEventDescription] = useState(restoredContext?.briefDescription ?? '');
  const [autofillLoading, setAutofillLoading] = useState(false);
  const [lastAutofillSuggestion, setLastAutofillSuggestion] = useState<AutofillSuggestion | null>(null);
  const [creativeGuidanceMode, setCreativeGuidanceMode] = useState<CreativeGuidanceMode>('beginner');
  const [eventType, setEventType] = useState(restoredContext?.eventType ?? EVENT_TYPE_OPTIONS[0].value);
  const [mood, setMood] = useState(restoredContext?.mood ?? SMART_EVENT_SUGGESTIONS[EVENT_TYPE_OPTIONS[0].value]?.mood ?? '');
  const [location, setLocation] = useState(restoredContext?.location ?? '');
  const [targetAudience, setTargetAudience] = useState(restoredContext?.targetAudience ?? AUDIENCE_OPTIONS[0].value);
  const [visualStyle, setVisualStyle] = useState(restoredContext?.visualStyle ?? SMART_EVENT_SUGGESTIONS[EVENT_TYPE_OPTIONS[0].value]?.visualStyle ?? '');
  const [headline, setHeadline] = useState(restoredContext?.headline ?? '');
  const [cta, setCta] = useState(restoredContext?.cta ?? '');
  const [colorTheme, setColorTheme] = useState(restoredContext?.colorTheme ?? SMART_EVENT_SUGGESTIONS[EVENT_TYPE_OPTIONS[0].value]?.colorTheme ?? '');
  const [loadingStageIndex, setLoadingStageIndex] = useState(0);
  const [creativeTipIndex, setCreativeTipIndex] = useState(0);
  const [showAdvancedSuggestions, setShowAdvancedSuggestions] = useState(false);
  const [exampleIndex, setExampleIndex] = useState(0);
  const [creativeFieldTouched, setCreativeFieldTouched] = useState<CreativeFieldTouched>({
    eventType: false,
    mood: false,
    visualStyle: false,
    colorTheme: false,
    headline: false,
    cta: false,
    targetAudience: false,
  });
  const activeGenerationIdRef = useRef(0);
  const activeGenerationControllerRef = useRef<AbortController | null>(null);
  const autofillCacheRef = useRef<Map<string, AutofillSuggestion>>(new Map());
  const promptTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [showRetryTips, setShowRetryTips] = useState(false);
  const cooldownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const templateOptions = TEMPLATE_OPTIONS_BY_TYPE[type] ?? TEMPLATE_OPTIONS_BY_TYPE.flyer;
  const activeTemplate = selectedTemplate || templateOptions[0].value;

  useEffect(() => {
    if (!toastMessage) return;
    const timeout = window.setTimeout(() => setToastMessage(''), 6000);
    return () => window.clearTimeout(timeout);
  }, [toastMessage]);

  useEffect(() => {
    if (!templateOptions.some((option) => option.value === activeTemplate)) {
      onTemplateChange?.(templateOptions[0].value);
    }
  }, [activeTemplate, onTemplateChange, templateOptions]);

  const currentSuggestion = SMART_EVENT_SUGGESTIONS[eventType];
  const activeMood = mood || currentSuggestion?.mood || '';
  const activeVisualStyle = visualStyle || currentSuggestion?.visualStyle || '';
  const activeColorTheme = colorTheme || currentSuggestion?.colorTheme || '';

  useEffect(() => {
    onContextChange?.({
      eventType,
      mood: activeMood,
      visualStyle: activeVisualStyle,
      colorTheme: activeColorTheme,
      prompt,
      location,
      targetAudience,
      designType: type,
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventType, activeMood, activeVisualStyle, activeColorTheme, prompt, location, targetAudience, type]);
  const guidanceModeCopy: Record<CreativeGuidanceMode, string> = {
    beginner: 'Use beginner-friendly structure, clear hierarchy, and strong defaults.',
    advanced: 'Balance creative flexibility with production-ready composition and copy.',
    'creative-director': 'Treat this as a senior creative direction brief with polished art direction and fewer assumptions.',
  };

  const applySmartSuggestion = (nextEventType: string) => {
    const suggestion = SMART_EVENT_SUGGESTIONS[nextEventType];
    if (!suggestion) return;

    if (!creativeFieldTouched.mood) setMood(suggestion.mood);
    if (!creativeFieldTouched.visualStyle) setVisualStyle(suggestion.visualStyle);
    if (!creativeFieldTouched.colorTheme) setColorTheme(suggestion.colorTheme);
  };

  const handleEventTypeChange = (nextEventType: string) => {
    setCreativeFieldTouched((current) => ({ ...current, eventType: true }));
    setEventType(nextEventType);
    applySmartSuggestion(nextEventType);
  };

  const handleMoodChange = (nextMood: string) => {
    setCreativeFieldTouched((current) => ({ ...current, mood: true }));
    setMood(nextMood);
  };

  const handleVisualStyleChange = (nextVisualStyle: string) => {
    setCreativeFieldTouched((current) => ({ ...current, visualStyle: true }));
    setVisualStyle(nextVisualStyle);
  };

  const handleColorThemeChange = (nextColorTheme: string) => {
    setCreativeFieldTouched((current) => ({ ...current, colorTheme: true }));
    setColorTheme(nextColorTheme);
  };

  const handleTargetAudienceChange = (nextTargetAudience: string) => {
    setCreativeFieldTouched((current) => ({ ...current, targetAudience: true }));
    setTargetAudience(nextTargetAudience);
  };

  const handleHeadlineChange = (nextHeadline: string) => {
    setCreativeFieldTouched((current) => ({ ...current, headline: true }));
    setHeadline(nextHeadline);
  };

  const handleCtaChange = (nextCta: string) => {
    setCreativeFieldTouched((current) => ({ ...current, cta: true }));
    setCta(nextCta);
  };

  const applyAutofillSuggestion = useCallback((suggestion: AutofillSuggestion) => {
    setEventType((current) => creativeFieldTouched.eventType ? current : suggestion.eventType);
    setMood((current) => creativeFieldTouched.mood ? current : suggestion.mood);
    setVisualStyle((current) => creativeFieldTouched.visualStyle ? current : suggestion.visualStyle);
    setColorTheme((current) => creativeFieldTouched.colorTheme ? current : suggestion.colorTheme);
    setTargetAudience((current) => creativeFieldTouched.targetAudience ? current : suggestion.targetAudience);
    setHeadline((current) => creativeFieldTouched.headline || current.trim() ? current : suggestion.headline);
    setCta((current) => creativeFieldTouched.cta || current.trim() ? current : suggestion.cta);
  }, [creativeFieldTouched]);

  const runAutofill = useCallback((source: 'manual' | 'debounced' = 'manual') => {
    const brief = brandEventDescription.trim();
    if (brief.length < 8) return;

    const cacheKey = normalizeBrief(brief);
    const cachedSuggestion = autofillCacheRef.current.get(cacheKey);
    const suggestion = cachedSuggestion ?? buildAutofillSuggestion(brief);
    if (!cachedSuggestion) autofillCacheRef.current.set(cacheKey, suggestion);

    setLastAutofillSuggestion(suggestion);
    if (source === 'manual') setAutofillLoading(true);

    window.setTimeout(() => {
      applyAutofillSuggestion(suggestion);
      setAutofillLoading(false);
    }, source === 'manual' ? 260 : 120);
  }, [applyAutofillSuggestion, brandEventDescription]);

  const buildSmartPromptWithOverrides = (overrides: Partial<{
    mood: string;
    visualStyle: string;
    colorTheme: string;
    headline: string;
    cta: string;
  }> = {}) => {
    const nextMood = overrides.mood ?? activeMood;
    const nextVisualStyle = overrides.visualStyle ?? activeVisualStyle;
    const nextColorTheme = overrides.colorTheme ?? activeColorTheme;
    const nextHeadline = overrides.headline ?? headline;
    const nextCta = overrides.cta ?? cta;

    return [
      brandEventDescription.trim() ? `Natural-language brand/event brief: "${brandEventDescription.trim()}".` : '',
      `Create a ${type} for a ${eventType}.`,
      nextMood ? `Mood: ${nextMood}.` : '',
      location.trim() ? `Location or venue: ${location.trim()}.` : '',
      `Target audience: ${targetAudience}.`,
      nextVisualStyle ? `Visual style: ${nextVisualStyle}.` : '',
      nextHeadline.trim() ? `Use or improve this headline: "${nextHeadline.trim()}".` : '',
      nextCta.trim() ? `Use this CTA: "${nextCta.trim()}".` : '',
      nextColorTheme ? `Color theme: ${nextColorTheme}.` : '',
      `Creative guidance mode: ${creativeGuidanceMode}. ${guidanceModeCopy[creativeGuidanceMode]}`,
      creativeGuidanceMode === 'beginner'
        ? 'Make it polished, premium, beginner-friendly, and ready for real-world promotion.'
        : 'Make it polished, premium, production-ready, and visually distinctive.',
    ].filter(Boolean).join('\n');
  };

  const applyEnhancementAction = (actionKey: EnhancementBrandTone) => {
    const action = ENHANCEMENT_ACTIONS.find((item) => item.key === actionKey);
    if (!action) return;

    setMood(action.mood);
    setVisualStyle(action.visualStyle);
    setColorTheme(action.colorTheme);
    setCta((current) => (current.trim() ? current : action.cta));
    setHeadline((current) => (current.trim() ? current : action.headlineHint));
    setPrompt(buildSmartPromptWithOverrides({
      mood: action.mood,
      visualStyle: action.visualStyle,
      colorTheme: action.colorTheme,
      headline: headline.trim() || action.headlineHint,
      cta: cta.trim() || action.cta,
    }));
  };

  const promptCoachingMessages = buildPromptCoachingMessages({
    brief: brandEventDescription,
    headline,
    cta,
    promptText: prompt,
    visualStyle: activeVisualStyle,
    mood: activeMood,
  });

  const buildSmartPrompt = () => buildSmartPromptWithOverrides();

  const activePrompt = prompt.trim() || buildSmartPrompt();
  const promptCharacterCount = prompt.length;
  const promptWordCount = prompt.trim() ? prompt.trim().split(/\s+/).length : 0;
  const promptIsLong = promptCharacterCount > RECOMMENDED_PROMPT_LENGTH;
  const suggestionChips = lastAutofillSuggestion
    ? lastAutofillSuggestion.chips
    : currentSuggestion
      ? [activeMood, activeVisualStyle, activeColorTheme, targetAudience].filter(Boolean).slice(0, 4)
      : ['Luxury', 'Cinematic', 'Elegant', 'Corporate'];
  const loadingStage = LOADING_STAGES[loadingStageIndex] ?? LOADING_STAGES[0];
  const creativeTip = CREATIVE_TIPS[creativeTipIndex] ?? CREATIVE_TIPS[0];
  const headlineSuggestions = buildHeadlineVariants(brandEventDescription || activePrompt, eventType, activeMood);
  const ctaSuggestions = buildCtaVariants(eventType, cta);
  const compositionIdeas = buildCompositionIdeas(type, activeMood);
  const styleSuggestion = activeVisualStyle || 'Try a premium editorial direction with strong contrast.';
  const paletteSuggestion = activeColorTheme || 'Try a rich palette with a sophisticated accent color.';

  useEffect(() => {
    const textarea = promptTextareaRef.current;
    if (!textarea) return;

    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [prompt]);

  useEffect(() => {
    if (!loading) {
      setLoadingStageIndex(0);
      setCreativeTipIndex(0);
      return;
    }

    const interval = window.setInterval(() => {
      setLoadingStageIndex((current) => (current + 1) % LOADING_STAGES.length);
      setCreativeTipIndex((current) => (current + 1) % CREATIVE_TIPS.length);
    }, 3200);

    return () => window.clearInterval(interval);
  }, [loading]);

  useEffect(() => {
    if (brandEventDescription.trim().length < 18) return;

    const autofillTimer = window.setTimeout(() => {
      runAutofill('debounced');
    }, 850);

    return () => window.clearTimeout(autofillTimer);
  }, [brandEventDescription, runAutofill]);

  const applyPromptExample = (example: typeof PROMPT_EXAMPLES[number]) => {
    setBrandEventDescription(`${example.mood} ${example.eventType.toLowerCase()} for ${example.audience.toLowerCase()} at a ${example.location}`);
    setEventType(example.eventType);
    setMood(example.mood);
    setLocation(example.location);
    setTargetAudience(example.audience);
    setVisualStyle(example.visualStyle);
    setHeadline(example.headline);
    setCta(example.cta);
    setColorTheme(example.colorTheme);
    setLastAutofillSuggestion({
      eventType: example.eventType,
      mood: example.mood,
      visualStyle: example.visualStyle,
      colorTheme: example.colorTheme,
      targetAudience: example.audience,
      headline: example.headline,
      cta: example.cta,
      chips: [example.mood, example.visualStyle, example.colorTheme, example.audience],
    });
    setPrompt([
      `Create a ${type} for ${example.headline}, a ${example.eventType.toLowerCase()} at a ${example.location}.`,
      `Make it feel ${example.mood.toLowerCase()} with ${example.visualStyle.toLowerCase()} visuals for ${example.audience.toLowerCase()}.`,
      `Use a ${example.colorTheme.toLowerCase()} palette and a clear "${example.cta}" CTA.`,
    ].join(' '));
  };

  const generateExamplePrompt = () => {
    const nextExample = PROMPT_EXAMPLES[exampleIndex % PROMPT_EXAMPLES.length];
    applyPromptExample(nextExample);
    setExampleIndex((current) => (current + 1) % PROMPT_EXAMPLES.length);
  };

  const surpriseMe = () => {
    const example = PROMPT_EXAMPLES[Math.floor(Math.random() * PROMPT_EXAMPLES.length)];
    applyPromptExample(example);
  };

  const autoEnhancePrompt = () => {
    setPrompt(buildSmartPrompt());
  };

  const handleGenerate = async (action: GenerationAction = 'full') => {
    if (!activePrompt.trim()) return;
    if (loading || cooldownSeconds > 0) return;

    // ── Credit gate ───────────────────────────────────────────────
    if (onCreditCheck) {
      const check = onCreditCheck(action);
      if (!check.allowed) {
        setError(check.reason ?? 'Not enough credits to generate. Please upgrade your plan.');
        setShowRetryTips(false);
        onUpgradeRequest?.();
        return;
      }
    }

    if (!prompt.trim()) setPrompt(activePrompt);
    setShowRetryTips(false);

    activeGenerationControllerRef.current?.abort(new DOMException('A new generation attempt started.', 'AbortError'));
    const generationId = activeGenerationIdRef.current + 1;
    activeGenerationIdRef.current = generationId;
    const controller = new AbortController();
    activeGenerationControllerRef.current = controller;

    onGenerationStart?.();
    setLoading(true);
    setActiveGenerationAction(action);
    setError('');
    setResult(null);

    try {
      let enhancedPrompt = activePrompt;
      
      // Include brand kit information in the prompt if available
      if (brandKit?.businessName?.trim()) {
        enhancedPrompt = [
          `Create this design for the brand "${brandKit.businessName.trim()}".`,
          `Use the brand name in the flyer copy where it feels natural.`,
          `Brand colors: primary ${brandKit.primaryColor}, secondary ${brandKit.secondaryColor}, accent ${brandKit.accentColor}.`,
          `Preferred font style: ${brandKit.fontStyle}.`,
          brandKit.tone ? `Brand personality: ${brandKit.tone}.` : '',
          brandKit.visualStyle ? `Visual tone and composition style: ${brandKit.visualStyle}.` : '',
          brandKit.tagline ? `Brand tagline: ${brandKit.tagline}.` : '',
          `Design request: ${activePrompt}`,
        ].filter(Boolean).join('\n');
      }

      const response = await fetchWithTimeout('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          prompt: enhancedPrompt, 
          type,
          template: activeTemplate,
          brandKit: brandKit ? {
            id: brandKit.id,
            workspaceId: brandKit.workspaceId,
            businessName: brandKit.businessName,
            primaryColor: brandKit.primaryColor,
            secondaryColor: brandKit.secondaryColor,
            accentColor: brandKit.accentColor,
            fontStyle: brandKit.fontStyle,
            tone: brandKit.tone,
            visualStyle: brandKit.visualStyle,
            industry: brandKit.industry,
          } : undefined
        }),
        signal: controller.signal,
      }, GENERATION_TIMEOUT_MS);

      const data = await readJsonResponse(response);
      console.log('Generation API HTTP response', {
        status: response.status,
        ok: response.ok,
        data,
      });

      if (!response.ok) {
        const message = data?.error || 'Generation failed';
        const isConfigIssue = isServerConfigurationIssue(data);
        if (response.status === 429) {
          console.warn('Generation rate limited', { responseStatus: response.status, clientKey: 'masked' });
          if (activeGenerationIdRef.current === generationId) {
            setError("We’re receiving many generation requests right now. Please wait a moment and try again.");
            setShowRetryTips(true);
          }
          return;
        }
        if (isConfigIssue) {
          setToastMessage(SERVER_CONFIG_TOAST);
        }
        console.error('Generation API failed:', {
          message,
          responseStatus: response.status,
          responseData: data,
        });
        if (activeGenerationIdRef.current === generationId) {
          setError(isConfigIssue ? GENERATION_TEMPORARILY_UNAVAILABLE : `Generation failed: ${message}`);
          setShowRetryTips(true);
        }
        return;
      }

      if (data.error) {
        const isConfigIssue = isServerConfigurationIssue(data);
        if (isConfigIssue) {
          setToastMessage(SERVER_CONFIG_TOAST);
        }
        console.error('Generation API returned error:', {
          error: data.error,
          responseStatus: response.status,
          responseData: data,
        });
        if (activeGenerationIdRef.current === generationId) {
          setError(isConfigIssue ? GENERATION_TEMPORARILY_UNAVAILABLE : `Generation failed: ${data.error}`);
          setShowRetryTips(true);
        }
        return;
      }

      const imagePipeline = createGeneratedImageBlobUrl(data);
      const finalImageSrc = imagePipeline.src;
      const imageWarning = imagePipeline.error || data.imageError || (!finalImageSrc ? 'Image generation failed, but the flyer text was created.' : '');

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
        const imageMessage = imageWarning || 'Generation response did not include image data.';
        console.error('Generated image missing', {
          imageMessage,
          responseStatus: response.status,
          responseData: data,
          blobCreationError: imagePipeline.error,
        });
        if (activeGenerationIdRef.current === generationId) setError(imageMessage);
      }

      if (imagePipeline.error) {
        console.error('Image processing reported an error despite image source resolution', {
          imageProcessingError: imagePipeline.error,
          responseStatus: response.status,
          responseData: data,
        });
      }
      if (data.imageError) {
        if (isServerConfigurationIssue(data)) {
          setToastMessage(SERVER_CONFIG_TOAST);
        }
        console.error('Image API returned imageError but Blob processing succeeded', {
          imageError: data.imageError,
          responseStatus: response.status,
          responseData: data,
        });
      }

      const stateData = { ...data };
      delete stateData.b64_json;
      delete stateData.url;
      const resultWithPrompt = {
        ...stateData,
        imageUrl: finalImageSrc,
        generatedImage: finalImageSrc,
        finalImageSrc,
        imageError: imageWarning || stateData.imageError,
        sourcePrompt: activePrompt,
      };
      if (activeGenerationIdRef.current === generationId) {
        setResult(resultWithPrompt);
        onGenerationComplete?.(resultWithPrompt);
        onCreditConsume?.(action);
        // Teach Brand Manager
        onBrandLearn?.({
          eventType:      eventType,
          mood:           activeMood,
          visualStyle:    activeVisualStyle,
          colorTheme:     activeColorTheme,
          fontStyle:      brandKit?.fontStyle ?? 'modern',
          headline:       headline,
          cta:            cta,
          targetAudience: targetAudience,
          designType:     type,
        });
        setBrandEventDescription('');
        setLastAutofillSuggestion(null);
      }
    } catch (err) {
      const message = getErrorMessage(err);
      console.error('Generation exception:', {
        message,
        exception: err,
      });
      if (activeGenerationIdRef.current === generationId) {
        setError(message);
        setShowRetryTips(true);
      }
    } finally {
      if (activeGenerationIdRef.current === generationId) {
        setLoading(false);
        setActiveGenerationAction(null);
        activeGenerationControllerRef.current = null;
        onGenerationEnd?.();
        if (cooldownIntervalRef.current) clearInterval(cooldownIntervalRef.current);
        setCooldownSeconds(COOLDOWN_DURATION_S);
        cooldownIntervalRef.current = setInterval(() => {
          setCooldownSeconds((prev) => {
            if (prev <= 1) {
              clearInterval(cooldownIntervalRef.current!);
              cooldownIntervalRef.current = null;
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      }
    }
  };

  const getGenerationButtonLabel = (action: GenerationAction, idleLabel: string) => {
    if (cooldownSeconds > 0) return `Ready again in ${cooldownSeconds}s`;
    return loading && activeGenerationAction === action ? loadingStage : idleLabel;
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
    <div className="mx-auto max-w-[1600px] p-3 sm:p-4 lg:p-5">
      {toastMessage && (
        <div className="fixed left-1/2 top-4 z-50 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-red-300/30 bg-red-950/95 px-4 py-3 text-sm font-semibold text-red-50 shadow-[0_22px_60px_rgba(127,29,29,0.35)]">
          {toastMessage}
        </div>
      )}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(251,146,60,0.13),transparent_34%),linear-gradient(135deg,rgba(15,23,42,0.78),rgba(30,27,75,0.56))] p-4 shadow-[0_22px_70px_rgba(15,23,42,0.32)] backdrop-blur-3xl sm:p-5">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200/15 bg-amber-200/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-amber-100">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-300/15 text-[0.65rem]">S</span>
              Smart Prompt Builder
            </div>
            <h2 className="mt-3 text-2xl font-semibold text-white">Start with simple choices</h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-300">Describe your event in simple words. The studio will enhance the design automatically.</p>
          </div>
          <div className="hidden rounded-full bg-white/10 px-4 py-2 text-sm text-slate-200 sm:block">
            {type.charAt(0).toUpperCase() + type.slice(1)} mode
          </div>
        </div>

        <div className="mb-5 grid gap-4 lg:grid-cols-[0.78fr_1.22fr]">
          <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-cyan-300/10 text-xs font-bold text-cyan-100">01</span>
              <div>
                <h3 className="text-sm font-semibold text-white">Setup</h3>
                <p className="text-xs text-slate-400">Choose the canvas and base template.</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-200">Mode</label>
            <DarkDropdown
              value={mode}
              options={MODE_OPTIONS}
              onChange={setMode}
              ariaLabel="Creation mode"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-200">Creative guidance</label>
            <DarkDropdown
              value={creativeGuidanceMode}
              options={CREATIVE_GUIDANCE_OPTIONS}
              onChange={(value) => setCreativeGuidanceMode(value as CreativeGuidanceMode)}
              ariaLabel="Creative guidance mode"
              searchable={false}
            />
          </div>

          {mode === 'generate' && (
            <>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-200">Design type</label>
            <DarkDropdown
              value={type}
              options={DESIGN_TYPE_OPTIONS}
              onChange={setType}
              ariaLabel="Design type"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-200">
              {DESIGN_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? 'Design'} Template
            </label>
            <FlyerTemplateDropdown
              value={activeTemplate}
              onChange={onTemplateChange}
              options={templateOptions}
              modeLabel={DESIGN_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? 'Design'}
            />
          </div>
            </>
          )}
            </div>
          </div>

          {mode === 'generate' ? (
          <div className="rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_bottom_right,rgba(168,85,247,0.16),transparent_34%),rgba(15,23,42,0.44)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]" data-tour="smart-prompt-builder">
            <div className="mb-3 flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-violet-300/10 text-xs font-bold text-violet-100">02</span>
                <div>
                  <h3 className="text-sm font-semibold text-white">Guided brief</h3>
                  <p className="text-xs text-slate-400">
                    {creativeGuidanceMode === 'beginner' && 'Choose an event and let smart suggestions shape the direction.'}
                    {creativeGuidanceMode === 'advanced' && 'Tune the creative system with flexible controls.'}
                    {creativeGuidanceMode === 'creative-director' && 'Use the controls as a pro art-direction brief.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={generateExamplePrompt} className="rounded-full border border-amber-200/20 bg-amber-200/10 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-200/15">Example</button>
                <button type="button" onClick={surpriseMe} className="rounded-full border border-violet-200/20 bg-violet-200/10 px-3 py-1.5 text-xs font-semibold text-violet-100 transition hover:bg-violet-200/15">Surprise me</button>
                <button
                  type="button"
                  onClick={() => runAutofill('manual')}
                  disabled={brandEventDescription.trim().length < 8 || autofillLoading}
                  className="inline-flex items-center gap-2 rounded-full border border-cyan-200/25 bg-cyan-200/12 px-3 py-1.5 text-xs font-semibold text-cyan-100 shadow-[0_10px_30px_rgba(34,211,238,0.12)] transition hover:scale-[1.02] hover:bg-cyan-200/18 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {autofillLoading && <span className="h-3 w-3 animate-spin rounded-full border border-cyan-100/30 border-t-cyan-100" />}
                  Auto fill
                </button>
                <button type="button" onClick={autoEnhancePrompt} className="rounded-full border border-cyan-200/20 bg-cyan-200/10 px-3 py-1.5 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-200/15">Auto enhance</button>
              </div>
            </div>
            <div className="mb-3 rounded-2xl border border-white/10 bg-white/8 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition">
              <div className="mb-2 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <label className="text-sm font-semibold text-white" htmlFor="brand-event-description">Describe your brief</label>
                  <p className="mt-0.5 text-xs text-slate-300">Describe your event naturally. The helper will guide the creative direction.</p>
                </div>
                <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-cyan-100/80">
                  {autofillLoading ? 'Analyzing brief' : 'Local smart autofill'}
                </span>
              </div>
              <textarea
                id="brand-event-description"
                value={brandEventDescription}
                onChange={(event) => setBrandEventDescription(event.target.value)}
                rows={2}
                placeholder="Luxury rooftop networking event for young professionals in Johannesburg"
                className="min-h-20 w-full resize-none rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white outline-none transition-[border-color,box-shadow,background-color,transform] duration-200 placeholder:text-slate-400 focus:border-cyan-300/50 focus:bg-white/12 focus:ring-2 focus:ring-cyan-300/20"
              />
              <div className="mt-3">
                <div
                  className="flex gap-1.5 overflow-x-auto py-1 no-scrollbar"
                  style={{
                    WebkitOverflowScrolling: 'touch',
                    WebkitMaskImage: 'linear-gradient(to right, black calc(100% - 2.5rem), transparent 100%)',
                    maskImage: 'linear-gradient(to right, black calc(100% - 2.5rem), transparent 100%)',
                  }}
                >
                  {suggestionChips.map((chip, index) => (
                    <span key={`${chip}-${index}`} className="ai-suggestion-pill whitespace-nowrap shrink-0 rounded-full px-3 py-1.5 text-[0.68rem] font-semibold">
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            {currentSuggestion && (
              <div className="ai-assistant-insight mb-3 flex items-start gap-2.5 rounded-2xl px-4 py-2.5">
                <span className="mt-[3px] h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300 shadow-[0_0_16px_rgba(103,232,249,0.65)]" />
                <p className="text-xs leading-5 text-secondary">
                  <span className="font-semibold text-helper">{eventType}</span>
                  {' '}- {currentSuggestion.mood} | {currentSuggestion.visualStyle} | {currentSuggestion.colorTheme}
                </p>
              </div>
            )}
            <div className="ai-assistant-shell relative mb-5 overflow-hidden rounded-[1.25rem] transition duration-300 sm:rounded-[1.9rem]" data-tour="ai-assistant">
              <div className="ai-assistant-panel relative p-5 lg:p-6">

                <div className="mb-6 flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="ai-assistant-kicker inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.22em]">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.85)]" />
                      Creative Intelligence
                    </div>
                    <p className="text-2xl font-semibold tracking-tight text-primary">Creative Assistant</p>
                    <p className="max-w-2xl text-sm leading-relaxed text-secondary">Refine headline, CTA, and visual direction with intelligent creative guidance.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAdvancedSuggestions((current) => !current)}
                    className="ai-assistant-ghost-button inline-flex shrink-0 items-center self-start gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/25"
                  >
                    {showAdvancedSuggestions ? 'Hide advanced' : 'Advanced'}
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="ai-assistant-card min-w-0 rounded-2xl">
                    <div className="flex items-center justify-between px-4 pb-0 pt-3.5">
                      <p className="ai-assistant-label text-[0.68rem] font-semibold uppercase tracking-[0.22em]">Headline</p>
                      <span className="text-[0.63rem] text-muted">tap to apply</span>
                    </div>
                    <div className="p-3">
                      <div
                        className="flex gap-2 overflow-x-auto py-1 no-scrollbar"
                        style={{
                          WebkitOverflowScrolling: 'touch',
                          WebkitMaskImage: 'linear-gradient(to right, black calc(100% - 2.5rem), transparent 100%)',
                          maskImage: 'linear-gradient(to right, black calc(100% - 2.5rem), transparent 100%)',
                        }}
                      >
                        {headlineSuggestions.slice(0, 2).map((suggestion, index) => (
                          <button
                            key={`${suggestion}-${index}`}
                            type="button"
                            onClick={() => setHeadline(suggestion)}
                            className="ai-assistant-chip whitespace-nowrap shrink-0 rounded-full px-3.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/25"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="ai-assistant-card min-w-0 rounded-2xl">
                    <div className="flex items-center justify-between px-4 pb-0 pt-3.5">
                      <p className="ai-assistant-label text-[0.68rem] font-semibold uppercase tracking-[0.22em]">CTA</p>
                      <span className="text-[0.63rem] text-muted">tap to apply</span>
                    </div>
                    <div className="p-3">
                      <div
                        className="flex gap-2 overflow-x-auto py-1 no-scrollbar"
                        style={{
                          WebkitOverflowScrolling: 'touch',
                          WebkitMaskImage: 'linear-gradient(to right, black calc(100% - 2.5rem), transparent 100%)',
                          maskImage: 'linear-gradient(to right, black calc(100% - 2.5rem), transparent 100%)',
                        }}
                      >
                        {ctaSuggestions.slice(0, 3).map((item, index) => (
                          <button
                            key={`${item}-${index}`}
                            type="button"
                            onClick={() => setCta(item)}
                            className="ai-assistant-chip whitespace-nowrap shrink-0 rounded-full px-3.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/25"
                          >
                            {item}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {showAdvancedSuggestions && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="ai-assistant-card min-w-0 rounded-2xl">
                      <div className="px-4 pt-3.5 pb-0">
                        <p className="ai-assistant-label text-[0.68rem] font-semibold uppercase tracking-[0.22em]">Style & palette</p>
                      </div>
                      <div className="p-3">
                        <div
                          className="flex gap-2 overflow-x-auto py-1 no-scrollbar"
                          style={{
                            WebkitOverflowScrolling: 'touch',
                            WebkitMaskImage: 'linear-gradient(to right, black calc(100% - 2.5rem), transparent 100%)',
                            maskImage: 'linear-gradient(to right, black calc(100% - 2.5rem), transparent 100%)',
                          }}
                        >
                          <span className="ai-assistant-chip whitespace-nowrap shrink-0 rounded-full px-3.5 py-2 text-sm">{styleSuggestion}</span>
                          <span className="ai-assistant-chip whitespace-nowrap shrink-0 rounded-full px-3.5 py-2 text-sm">Palette: {paletteSuggestion}</span>
                        </div>
                      </div>
                    </div>
                    <div className="ai-assistant-card min-w-0 rounded-2xl">
                      <div className="px-4 pt-3.5 pb-0">
                        <p className="ai-assistant-label text-[0.68rem] font-semibold uppercase tracking-[0.22em]">Composition</p>
                      </div>
                      <div className="p-3 grid gap-2">
                        {compositionIdeas.slice(0, 2).map((idea, index) => (
                          <p key={`${idea}-${index}`} className="rounded-xl bg-white/[0.055] px-3.5 py-2.5 text-sm leading-5 text-secondary ring-1 ring-white/[0.08]">{idea}</p>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-5 h-px bg-gradient-to-r from-transparent via-white/[0.1] to-transparent" />

                <div className="mt-4">
                  <div
                    className="flex gap-2 overflow-x-auto py-1 no-scrollbar"
                    style={{
                      WebkitOverflowScrolling: 'touch',
                      WebkitMaskImage: 'linear-gradient(to right, black calc(100% - 3rem), transparent 100%)',
                      maskImage: 'linear-gradient(to right, black calc(100% - 3rem), transparent 100%)',
                    }}
                  >
                    {ENHANCEMENT_ACTIONS.map((action) => (
                      <button
                        key={action.key}
                        type="button"
                        onClick={() => applyEnhancementAction(action.key)}
                        className="ai-assistant-action whitespace-nowrap shrink-0 rounded-full px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/25"
                      >
                        {action.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Event type</label>
                <DarkDropdown value={eventType} options={EVENT_TYPE_OPTIONS} onChange={handleEventTypeChange} ariaLabel="Event type" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Mood</label>
                <DarkDropdown value={mood} options={MOOD_OPTIONS} onChange={handleMoodChange} ariaLabel="Mood" placeholder="Suggest a mood" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Visual style</label>
                <DarkDropdown value={visualStyle} options={VISUAL_STYLE_OPTIONS} onChange={handleVisualStyleChange} ariaLabel="Visual style" placeholder="Suggest a style" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Color theme</label>
                <DarkDropdown value={colorTheme} options={COLOR_THEME_OPTIONS} onChange={handleColorThemeChange} ariaLabel="Color theme" placeholder="Suggest colors" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Location</label>
                <SmartLocationInput value={location} onChange={setLocation} placeholder="Venue, city, rooftop or place" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Target audience</label>
                <DarkDropdown value={targetAudience} options={AUDIENCE_OPTIONS} onChange={handleTargetAudienceChange} ariaLabel="Target audience" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">Headline</label>
                <input value={headline} onChange={(e) => handleHeadlineChange(e.target.value)} placeholder="Optional headline" className="w-full rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-200">CTA</label>
                <input value={cta} onChange={(e) => handleCtaChange(e.target.value)} placeholder="Reserve Now" className="w-full rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20" />
              </div>
            </div>

          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <div className="relative flex items-center gap-2">
                <label className="block text-sm font-medium text-slate-200">Final prompt</label>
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
                    <p className="mt-3 text-slate-300">Concise prompts usually perform better than exhaustive instructions. Focus on mood, composition, typography, audience, colors, and CTA.</p>
                    <p className="mt-2 text-slate-300">Example: &quot;Create a bold poster for a Saturday jazz night with warm lighting, elegant serif typography, premium navy and gold colors, and a clear reserve now CTA.&quot;</p>
                  </div>
                )}
              </div>
              <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${promptIsLong ? 'border-amber-300/25 bg-amber-300/10 text-amber-200' : 'border-white/10 bg-white/5 text-slate-300'}`}>
                {promptCharacterCount} / Recommended: {RECOMMENDED_PROMPT_LENGTH}
              </span>
            </div>
            <textarea
              ref={promptTextareaRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={buildSmartPrompt()}
              rows={4}
              className="min-h-28 w-full resize-none overflow-hidden rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition-[height,border-color,box-shadow,background-color] duration-200 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20"
            />
            <div className="mt-2 flex flex-col gap-2 text-xs text-slate-300 sm:flex-row sm:items-center sm:justify-between">
              <p className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 leading-5">
                <span className="font-semibold text-white">{promptWordCount} words.</span> Best results come from clear creative direction, not every possible detail.
              </p>
              {promptIsLong && (
                <p className="font-semibold text-amber-200">
                  Very long prompt. Consider trimming repeated notes before generating.
                </p>
              )}
            </div>
            <div className="mt-3">
              <p className="mb-2 text-xs text-slate-400">Include these topics for the best results:</p>
              <div className="flex flex-wrap gap-2 text-[0.7rem] font-semibold">
              {['Mood', 'Composition', 'Typography', 'Audience', 'Colors', 'CTA'].map((item) => (
                <span key={item} className="prompt-focus-tag rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-cyan-100 cursor-default select-none" aria-hidden="true">
                  {item}
                </span>
              ))}
              </div>
            </div>
            {promptCoachingMessages.length > 0 && (
              <div className="mt-4 rounded-3xl border border-amber-200/20 bg-amber-200/10 p-4 text-sm text-amber-100">
                <p className="mb-2 text-sm font-semibold text-white">Prompt coaching</p>
                <ul className="list-inside list-disc space-y-2 text-slate-100">
                  {promptCoachingMessages.map((message, index) => (
                    <li key={`${message}-${index}`}>{message}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              onClick={() => handleGenerate('full')}
              disabled={loading || cooldownSeconds > 0 || !activePrompt.trim()}
              className="premium-flat-primary min-h-11 rounded-full px-6 py-3 text-base font-semibold"
            >
              {getGenerationButtonLabel('full', 'Generate design')}
            </button>
            <button
              onClick={() => handleGenerate('campaign')}
              disabled={loading || cooldownSeconds > 0 || !activePrompt.trim()}
              className="premium-flat-secondary min-h-11 rounded-full px-6 py-3 text-base font-semibold"
            >
              {getGenerationButtonLabel('campaign', 'Generate campaign set')}
            </button>
          </div>
          {loading && (
            <div className="generation-progress mt-4 rounded-3xl border border-white/10 bg-slate-950/75 p-4 text-sm text-slate-200 shadow-[0_18px_45px_rgba(15,23,42,0.25)]">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-white">{loadingStage}</p>
                  <p className="mt-1 text-slate-400">{creativeTip}</p>
                </div>
                <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-[0.65rem] uppercase tracking-[0.24em] text-cyan-100">Creative Director</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 min-[480px]:grid-cols-3 sm:grid-cols-5">
                {LOADING_STAGES.map((stage, index) => (
                  <div key={stage} className={`generation-progress-step ${index <= loadingStageIndex ? 'is-active' : ''}`}>
                    <span>{index + 1}</span>
                    <p>{stage}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 lg:col-span-2">
              <label className="block text-sm font-medium text-slate-200 mb-2">Upload existing design</label>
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
          <div className={`rounded-3xl border p-4 ${
            error.toLowerCase().includes('credit') || error.toLowerCase().includes('upgrade')
              ? 'border-amber-500/25 bg-amber-950/30 text-amber-200'
              : 'border-red-500/10 bg-red-500/10 text-red-200'
          }`}>
            <div className="flex items-start justify-between gap-3">
              <p>{error}</p>
              {(error.toLowerCase().includes('credit') || error.toLowerCase().includes('upgrade')) && onUpgradeRequest && (
                <button
                  type="button"
                  onClick={onUpgradeRequest}
                  className="shrink-0 rounded-full border border-amber-400/30 bg-amber-400/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/22"
                >
                  Upgrade
                </button>
              )}
            </div>
            {showRetryTips && !error.toLowerCase().includes('credit') && (
              <ul className="mt-3 space-y-1 border-t border-red-400/20 pt-3 text-sm text-red-300/80">
                <li>• Try a shorter, more specific prompt</li>
                <li>• Wait 30 seconds before retrying</li>
                <li>• Try generating without an image first</li>
              </ul>
            )}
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

