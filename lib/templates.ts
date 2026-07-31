/**
 * lib/templates.ts
 *
 * Template Marketplace — local data layer.
 * TODO: migrate to database (Supabase / Postgres / Firebase).
 *
 * Data contract is deliberately flat so it maps cleanly to a
 * single DB table + a packs table joined by packId.
 */

import type { GeneratorContext } from './projects';

// ── Types ────────────────────────────────────────────────────────

export type TemplateFormat =
  | 'flyer'
  | 'poster'
  | 'social'
  | 'story'
  | 'banner'
  | 'email-header'
  | 'whatsapp';

export type TemplateTier = 'free' | 'premium' | 'coming-soon';

export type TemplateCategory =
  | 'events'
  | 'restaurants'
  | 'fitness'
  | 'beauty'
  | 'churches'
  | 'education'
  | 'real-estate'
  | 'fashion'
  | 'nightlife'
  | 'small-business'
  | 'corporate'
  | 'public-sector-procurement'
  | 'kasi-business'
  | 'product-launches';

export interface DesignTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  tier: TemplateTier;
  /** Primary recommended format */
  format: TemplateFormat;
  /** Additional formats this template works well in */
  additionalFormats?: TemplateFormat[];
  /** Visual mood keywords shown as tags */
  styleTags: string[];
  /** Maps to Generator mood field */
  mood: string;
  /** Maps to Generator visualStyle field */
  visualStyle: string;
  /** Maps to Generator colorTheme field */
  colorTheme: string;
  /** Maps to Generator eventType field */
  eventType: string;
  /** Maps to Generator targetAudience field */
  targetAudience: string;
  /** Prefilled headline suggestion */
  headline: string;
  /** Prefilled CTA */
  cta: string;
  /** Brief description to prefill brandEventDescription in Generator */
  briefDescription: string;
  /** Optional gradient CSS for mock preview thumbnail */
  previewGradient?: string;
  /** Icon character or emoji for the mock preview */
  previewIcon?: string;
  /** Creative pack this template belongs to */
  packId?: string;
  /** Evidence-aware starting copy for factual content */
  captionScaffold?: string;
}

export interface CreativePack {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: TemplateCategory;
  tier: TemplateTier;
  /** Accent color for pack card */
  accentColor: string;
  /** Secondary accent */
  accentColorAlt: string;
  /** Formats included in this pack */
  formats: TemplateFormat[];
  /** Caption starter included in the pack */
  captionStarter: string;
  /** IDs of templates belonging to this pack */
  templateIds: string[];
}

/** What "Use template" injects into the Generator */
export interface TemplateGeneratorPayload {
  context: GeneratorContext;
  briefDescription: string;
  headline: string;
  cta: string;
  designType: string;
}

// ── Category metadata ─────────────────────────────────────────────

export const TEMPLATE_CATEGORIES: Record<TemplateCategory, { label: string; icon: string; color: string }> = {
  events:           { label: 'Events',          icon: '🎉', color: 'from-violet-500/20 to-purple-500/20' },
  restaurants:      { label: 'Restaurants',     icon: '🍽️', color: 'from-orange-500/20 to-amber-500/20' },
  fitness:          { label: 'Fitness',          icon: '💪', color: 'from-cyan-500/20 to-blue-500/20' },
  beauty:           { label: 'Beauty',           icon: '💄', color: 'from-pink-500/20 to-rose-500/20' },
  churches:         { label: 'Churches',         icon: '✝️', color: 'from-emerald-500/20 to-teal-500/20' },
  education:        { label: 'Education',        icon: '📚', color: 'from-blue-500/20 to-indigo-500/20' },
  'real-estate':    { label: 'Real Estate',      icon: '🏠', color: 'from-teal-500/20 to-cyan-500/20' },
  fashion:          { label: 'Fashion',          icon: '👗', color: 'from-fuchsia-500/20 to-pink-500/20' },
  nightlife:        { label: 'Nightlife',        icon: '🌙', color: 'from-slate-700/30 to-purple-900/30' },
  'small-business': { label: 'Small Business',  icon: '🛍️', color: 'from-amber-500/20 to-yellow-500/20' },
  corporate:        { label: 'Corporate',        icon: '💼', color: 'from-slate-500/20 to-blue-600/20' },
  'public-sector-procurement': { label: 'Public Sector / Procurement', icon: '📋', color: 'from-teal-500/20 to-slate-700/20' },
  'kasi-business':  { label: 'Kasi Business',   icon: '🏘️', color: 'from-green-500/20 to-emerald-500/20' },
  'product-launches': { label: 'Product Launches', icon: '🚀', color: 'from-indigo-500/20 to-violet-500/20' },
};

export const FORMAT_LABELS: Record<TemplateFormat, string> = {
  flyer: 'Flyer',
  poster: 'Poster',
  social: 'Social post',
  story: 'Story / Reel',
  banner: 'Banner',
  'email-header': 'Email header',
  whatsapp: 'WhatsApp',
};

// ── Template data ─────────────────────────────────────────────────

export const TEMPLATES: DesignTemplate[] = [

  // ── EVENTS ──────────────────────────────────────────────────────
  {
    id: 'evt-rooftop-luxury',
    name: 'Luxury Rooftop Social',
    category: 'events',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['social', 'story'],
    styleTags: ['Luxury', 'Cinematic', 'Gold'],
    mood: 'Luxury',
    visualStyle: 'Cinematic',
    colorTheme: 'Navy + Gold',
    eventType: 'Rooftop Party',
    targetAudience: 'Young professionals',
    headline: 'Skyline Social Club',
    cta: 'Reserve Your Spot',
    briefDescription: 'Luxury rooftop networking event for young professionals in Johannesburg with breathtaking city views',
    previewGradient: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)',
    previewIcon: '🌆',
    packId: 'pack-luxury-rooftop',
  },
  {
    id: 'evt-jazz-night',
    name: 'Midnight Jazz Sessions',
    category: 'events',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['poster', 'social'],
    styleTags: ['Elegant', 'Film Look', 'Navy'],
    mood: 'Elegant',
    visualStyle: 'Film Look',
    colorTheme: 'Navy + Gold',
    eventType: 'Jazz Night',
    targetAudience: 'Creative community',
    headline: 'Midnight Jazz Sessions',
    cta: 'Reserve Now',
    briefDescription: 'Elegant jazz night at a downtown lounge for the creative community with live saxophone',
    previewGradient: 'linear-gradient(135deg, #0c1445 0%, #1a1a2e 50%, #16213e 100%)',
    previewIcon: '🎷',
    packId: undefined,
  },
  {
    id: 'evt-fashion-show',
    name: 'After Dark Atelier',
    category: 'events',
    tier: 'premium',
    format: 'flyer',
    additionalFormats: ['story', 'social'],
    styleTags: ['High Fashion', 'Editorial', 'Black + Gold'],
    mood: 'High Fashion',
    visualStyle: 'Editorial',
    colorTheme: 'Black + Gold',
    eventType: 'Fashion Event',
    targetAudience: 'Creative community',
    headline: 'The After Dark Collection',
    cta: 'RSVP Now',
    briefDescription: 'High fashion runway event at a gallery venue for the creative community featuring new collection launch',
    previewGradient: 'linear-gradient(135deg, #000000 0%, #1a1a1a 50%, #2d1b00 100%)',
    previewIcon: '👗',
    packId: undefined,
  },
  {
    id: 'evt-dj-night',
    name: 'Neon District',
    category: 'events',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['story', 'social'],
    styleTags: ['Dark Luxury', 'Neon', 'Cyberpunk'],
    mood: 'Dark Luxury',
    visualStyle: 'Neon Cyberpunk',
    colorTheme: 'Neon Purple',
    eventType: 'DJ Night',
    targetAudience: 'Nightlife crowd',
    headline: 'Bass & Lights',
    cta: 'Book Your Spot',
    briefDescription: 'Dark luxury DJ night with afrobeats and house music for the nightlife crowd',
    previewGradient: 'linear-gradient(135deg, #0f0f23 0%, #1a0533 50%, #0f172a 100%)',
    previewIcon: '🎧',
    packId: undefined,
  },
  {
    id: 'evt-birthday',
    name: 'Golden Celebration',
    category: 'events',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['whatsapp', 'social'],
    styleTags: ['Playful', 'Warm', 'Gold'],
    mood: 'Playful',
    visualStyle: 'Studio Photography',
    colorTheme: 'Sunset Orange',
    eventType: 'Birthday Celebration',
    targetAudience: 'Young professionals',
    headline: 'A Night to Remember',
    cta: 'Celebrate With Us',
    briefDescription: 'Birthday celebration party with warm luxurious vibes and golden decorations',
    previewGradient: 'linear-gradient(135deg, #431407 0%, #7c2d12 50%, #9a3412 100%)',
    previewIcon: '🎂',
    packId: undefined,
  },

  // ── RESTAURANTS ──────────────────────────────────────────────────
  {
    id: 'rest-dinner-specials',
    name: 'Dinner Under the Lights',
    category: 'restaurants',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['social', 'whatsapp'],
    styleTags: ['Romantic', 'Editorial', 'Warm'],
    mood: 'Romantic',
    visualStyle: 'Editorial',
    colorTheme: 'Coffee Beige',
    eventType: 'Restaurant Promo',
    targetAudience: 'Local food lovers',
    headline: 'Dinner Under The Lights',
    cta: 'Book A Table',
    briefDescription: 'Boutique restaurant dinner promotion for local food lovers featuring seasonal menu specials',
    previewGradient: 'linear-gradient(135deg, #1c0a00 0%, #3d1c00 50%, #5c2a00 100%)',
    previewIcon: '🍷',
    packId: 'pack-restaurant-specials',
  },
  {
    id: 'rest-brunch',
    name: 'Sunday Brunch Social',
    category: 'restaurants',
    tier: 'free',
    format: 'social',
    additionalFormats: ['story', 'whatsapp'],
    styleTags: ['Playful', 'Bright', 'Warm'],
    mood: 'Playful',
    visualStyle: 'Editorial',
    colorTheme: 'Champagne Cream',
    eventType: 'Brunch Event',
    targetAudience: 'Local food lovers',
    headline: 'Sundays Are For Brunch',
    cta: 'Book Brunch',
    briefDescription: 'Sunday brunch social event at a vibrant café for food lovers and weekend socializers',
    previewGradient: 'linear-gradient(135deg, #451a03 0%, #78350f 50%, #92400e 100%)',
    previewIcon: '🥂',
    packId: 'pack-restaurant-specials',
  },
  {
    id: 'rest-wine-tasting',
    name: 'Private Tasting Room',
    category: 'restaurants',
    tier: 'premium',
    format: 'flyer',
    additionalFormats: ['social'],
    styleTags: ['Elegant', 'Luxury Lifestyle', 'Burgundy'],
    mood: 'Elegant',
    visualStyle: 'Luxury Lifestyle',
    colorTheme: 'Deep Burgundy',
    eventType: 'Wine Tasting',
    targetAudience: 'VIP guests',
    headline: 'The Private Tasting Room',
    cta: 'Reserve A Seat',
    briefDescription: 'Exclusive wine tasting experience for VIP guests in a private cellar setting',
    previewGradient: 'linear-gradient(135deg, #1a0010 0%, #3b0015 50%, #4c0519 100%)',
    previewIcon: '🍇',
    packId: undefined,
  },

  // ── FITNESS ──────────────────────────────────────────────────────
  {
    id: 'fit-challenge',
    name: '30-Day Transformation',
    category: 'fitness',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['social', 'story'],
    styleTags: ['Energetic', 'Bold', 'Tech Blue'],
    mood: 'Energetic',
    visualStyle: 'Hyperrealistic',
    colorTheme: 'Tech Blue',
    eventType: 'Fitness Campaign',
    targetAudience: 'Young professionals',
    headline: 'Stronger This Month',
    cta: 'Start Today',
    briefDescription: 'Premium fitness studio 30-day transformation challenge for beginners and busy professionals',
    previewGradient: 'linear-gradient(135deg, #0c1445 0%, #1e3a5f 50%, #0369a1 100%)',
    previewIcon: '💪',
    packId: 'pack-fitness-challenge',
  },
  {
    id: 'fit-gym-launch',
    name: 'Grand Gym Opening',
    category: 'fitness',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['banner', 'whatsapp'],
    styleTags: ['Bold', 'High Energy', 'Orange'],
    mood: 'Bold',
    visualStyle: 'Hyperrealistic',
    colorTheme: 'Sunset Orange',
    eventType: 'Fitness Campaign',
    targetAudience: 'Young professionals',
    headline: 'Train Different',
    cta: 'Join Now',
    briefDescription: 'Grand opening of a premium fitness studio featuring state-of-the-art equipment and expert trainers',
    previewGradient: 'linear-gradient(135deg, #431407 0%, #7c2d12 50%, #ea580c 100%)',
    previewIcon: '🏋️',
    packId: 'pack-fitness-challenge',
  },

  // ── BEAUTY ───────────────────────────────────────────────────────
  {
    id: 'bty-salon-launch',
    name: 'Grand Salon Opening',
    category: 'beauty',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['social', 'story'],
    styleTags: ['Elegant', 'Rose Gold', 'Feminine'],
    mood: 'Elegant',
    visualStyle: 'Studio Photography',
    colorTheme: 'Rose Gold',
    eventType: 'Birthday Celebration',
    targetAudience: 'Creative community',
    headline: 'Where Beauty Meets Art',
    cta: 'Book Your Session',
    briefDescription: 'Beauty salon launch promoting hair, nails, lashes and luxury self-care for working women',
    previewGradient: 'linear-gradient(135deg, #1a0010 0%, #4a0e2e 50%, #831843 100%)',
    previewIcon: '💅',
    packId: 'pack-beauty-salon',
  },
  {
    id: 'bty-promo',
    name: 'Beauty & Glow Special',
    category: 'beauty',
    tier: 'free',
    format: 'social',
    additionalFormats: ['story', 'whatsapp'],
    styleTags: ['Playful', 'Warm', 'Pink'],
    mood: 'Playful',
    visualStyle: 'Editorial',
    colorTheme: 'Rose Gold',
    eventType: 'Restaurant Promo',
    targetAudience: 'Creative community',
    headline: 'Glow Up This Weekend',
    cta: 'Book Now',
    briefDescription: 'Weekend beauty special for working women and students promoting seasonal self-care packages',
    previewGradient: 'linear-gradient(135deg, #3d0019 0%, #7d1d3f 50%, #be185d 100%)',
    previewIcon: '✨',
    packId: 'pack-beauty-salon',
  },

  // ── CHURCHES ─────────────────────────────────────────────────────
  {
    id: 'ch-conference',
    name: 'Annual Conference',
    category: 'churches',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['social', 'banner'],
    styleTags: ['Sophisticated', 'Emerald', 'Elegant'],
    mood: 'Sophisticated',
    visualStyle: 'Minimal',
    colorTheme: 'Emerald + Ivory',
    eventType: 'Church Conference',
    targetAudience: 'Creative community',
    headline: 'Faith, Family & Purpose',
    cta: 'Register Today',
    briefDescription: 'Church conference for families and young adults with guest speakers, worship nights and community building',
    previewGradient: 'linear-gradient(135deg, #0f2611 0%, #14532d 50%, #15803d 100%)',
    previewIcon: '✝️',
    packId: 'pack-church-conference',
  },
  {
    id: 'ch-youth',
    name: 'Youth Worship Night',
    category: 'churches',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['story', 'whatsapp'],
    styleTags: ['Vibrant', 'Energetic', 'Royal Blue'],
    mood: 'Vibrant',
    visualStyle: 'Street Photography',
    colorTheme: 'Royal Blue',
    eventType: 'University Event',
    targetAudience: 'Creative community',
    headline: 'A Night of Worship',
    cta: 'Join Us',
    briefDescription: 'Youth worship night for young adults with live music and community participation',
    previewGradient: 'linear-gradient(135deg, #0f1b4d 0%, #1e3a8a 50%, #1d4ed8 100%)',
    previewIcon: '🎵',
    packId: 'pack-church-conference',
  },

  // ── EDUCATION ────────────────────────────────────────────────────
  {
    id: 'edu-masterclass',
    name: 'Expert Masterclass',
    category: 'education',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['social', 'banner'],
    styleTags: ['Clean Modern', 'Minimal', 'Professional'],
    mood: 'Clean Modern',
    visualStyle: 'Minimal',
    colorTheme: 'Monochrome',
    eventType: 'Workshop / Masterclass',
    targetAudience: 'Young professionals',
    headline: 'Master Your Craft',
    cta: 'Save Your Seat',
    briefDescription: 'Professional masterclass and workshop for young professionals wanting to upskill',
    previewGradient: 'linear-gradient(135deg, #0c0a09 0%, #1c1917 50%, #292524 100%)',
    previewIcon: '📚',
    packId: undefined,
  },
  {
    id: 'edu-university',
    name: 'Campus Event Night',
    category: 'education',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['social', 'story'],
    styleTags: ['Vibrant', 'Royal Blue', 'Student'],
    mood: 'Vibrant',
    visualStyle: 'Street Photography',
    colorTheme: 'Royal Blue',
    eventType: 'University Event',
    targetAudience: 'Young professionals',
    headline: 'Connect. Learn. Grow.',
    cta: 'Join Us',
    briefDescription: 'University networking event for students and young professionals with career advice sessions',
    previewGradient: 'linear-gradient(135deg, #0a0f2e 0%, #1e3a8a 50%, #1d4ed8 100%)',
    previewIcon: '🎓',
    packId: undefined,
  },

  // ── REAL ESTATE ──────────────────────────────────────────────────
  {
    id: 're-showcase',
    name: 'Private Property Showcase',
    category: 'real-estate',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['social', 'banner'],
    styleTags: ['Luxury', 'Architectural', 'Emerald'],
    mood: 'Luxury',
    visualStyle: 'Architectural',
    colorTheme: 'Emerald + Ivory',
    eventType: 'Real Estate Showcase',
    targetAudience: 'VIP guests',
    headline: 'Signature Property Showcase',
    cta: 'Book A Viewing',
    briefDescription: 'Luxury real estate property showcase for VIP investors and high-net-worth buyers',
    previewGradient: 'linear-gradient(135deg, #0a1628 0%, #0c2340 50%, #0d4a2a 100%)',
    previewIcon: '🏡',
    packId: undefined,
  },
  {
    id: 're-development',
    name: 'New Development Launch',
    category: 'real-estate',
    tier: 'premium',
    format: 'flyer',
    additionalFormats: ['banner', 'email-header'],
    styleTags: ['Premium Corporate', 'Architectural', 'Tech Blue'],
    mood: 'Premium Corporate',
    visualStyle: 'Architectural',
    colorTheme: 'Tech Blue',
    eventType: 'Product Launch',
    targetAudience: 'VIP guests',
    headline: 'Your Next Chapter Begins Here',
    cta: 'Register Interest',
    briefDescription: 'New residential development launch targeting investors and home buyers in prime location',
    previewGradient: 'linear-gradient(135deg, #0c1445 0%, #1e3a5f 50%, #164e63 100%)',
    previewIcon: '🏢',
    packId: undefined,
  },

  // ── FASHION ──────────────────────────────────────────────────────
  {
    id: 'fsh-collection',
    name: 'New Season Drop',
    category: 'fashion',
    tier: 'premium',
    format: 'flyer',
    additionalFormats: ['story', 'social'],
    styleTags: ['High Fashion', 'Editorial', 'Monochrome'],
    mood: 'High Fashion',
    visualStyle: 'Vogue Inspired',
    colorTheme: 'Monochrome',
    eventType: 'Fashion Event',
    targetAudience: 'VIP guests',
    headline: 'The New Season Has Arrived',
    cta: 'Shop The Drop',
    briefDescription: 'High fashion new season collection launch for style-conscious shoppers and fashion enthusiasts',
    previewGradient: 'linear-gradient(135deg, #0a0a0a 0%, #1a1a1a 50%, #2a2a2a 100%)',
    previewIcon: '👑',
    packId: undefined,
  },
  {
    id: 'fsh-lookbook',
    name: 'Afro Luxury Lookbook',
    category: 'fashion',
    tier: 'free',
    format: 'social',
    additionalFormats: ['story'],
    styleTags: ['Afro Luxury', 'Editorial', 'Earth Tones'],
    mood: 'Afrocentric',
    visualStyle: 'Afro Luxury',
    colorTheme: 'Afro Earth Tones',
    eventType: 'Fashion Event',
    targetAudience: 'Creative community',
    headline: 'Rooted in Style',
    cta: 'Explore The Look',
    briefDescription: 'Afro luxury fashion lookbook celebrating African-inspired design and style for the creative community',
    previewGradient: 'linear-gradient(135deg, #1a0c00 0%, #3d1f00 50%, #7c3d0a 100%)',
    previewIcon: '🌍',
    packId: undefined,
  },

  // ── NIGHTLIFE ────────────────────────────────────────────────────
  {
    id: 'nlt-club-launch',
    name: 'Venue Grand Launch',
    category: 'nightlife',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['story', 'social'],
    styleTags: ['Dark Luxury', 'Cinematic', 'Gold'],
    mood: 'Dark Luxury',
    visualStyle: 'Cinematic',
    colorTheme: 'Black + Gold',
    eventType: 'Club Launch',
    targetAudience: 'Nightlife crowd',
    headline: 'The Night You Were Waiting For',
    cta: 'Join The Launch',
    briefDescription: 'Grand launch of a new premium nightclub venue for the upscale nightlife crowd',
    previewGradient: 'linear-gradient(135deg, #000000 0%, #1a1000 50%, #2a1500 100%)',
    previewIcon: '🥂',
    packId: undefined,
  },

  // ── SMALL BUSINESS ───────────────────────────────────────────────
  {
    id: 'sb-promo',
    name: 'Weekend Promotion',
    category: 'small-business',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['whatsapp', 'social'],
    styleTags: ['Bold', 'Vibrant', 'Energetic'],
    mood: 'Bold',
    visualStyle: 'Street Photography',
    colorTheme: 'Afro Earth Tones',
    eventType: 'Product Launch',
    targetAudience: 'Local food lovers',
    headline: 'Weekend Deals You Cannot Miss',
    cta: 'WhatsApp to Order',
    briefDescription: 'Small business weekend promotion for local customers promoting services and special deals',
    previewGradient: 'linear-gradient(135deg, #0f2611 0%, #14532d 50%, #065f46 100%)',
    previewIcon: '🛍️',
    packId: undefined,
  },

  // ── CORPORATE ────────────────────────────────────────────────────
  {
    id: 'corp-announcement',
    name: 'Corporate Announcement',
    category: 'corporate',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['banner', 'email-header'],
    styleTags: ['Premium Corporate', 'Apple Style', 'Silver'],
    mood: 'Premium Corporate',
    visualStyle: 'Apple Style',
    colorTheme: 'Silver + White',
    eventType: 'Corporate Event',
    targetAudience: 'Corporate teams',
    headline: 'A New Chapter Begins',
    cta: 'Register Now',
    briefDescription: 'Corporate announcement or company event for executive teams and business professionals',
    previewGradient: 'linear-gradient(135deg, #0c1445 0%, #1e3a5f 50%, #334155 100%)',
    previewIcon: '💼',
    packId: 'pack-corporate-announcement',
  },
  {
    id: 'corp-seminar',
    name: 'Leadership Seminar',
    category: 'corporate',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['social', 'email-header'],
    styleTags: ['Premium Corporate', 'Minimal', 'Royal Blue'],
    mood: 'Premium Corporate',
    visualStyle: 'Apple Style',
    colorTheme: 'Royal Blue',
    eventType: 'Business Seminar',
    targetAudience: 'Corporate teams',
    headline: 'Lead With Purpose',
    cta: 'Reserve Your Seat',
    briefDescription: 'Business leadership seminar for corporate teams and executives focused on growth and strategy',
    previewGradient: 'linear-gradient(135deg, #0a0f2e 0%, #1e3a8a 50%, #1d4ed8 100%)',
    previewIcon: '📊',
    packId: 'pack-corporate-announcement',
  },

  // ── KASI BUSINESS ────────────────────────────────────────────────
  {
    id: 'kasi-promo',
    name: 'Township Business Promo',
    category: 'kasi-business',
    tier: 'free',
    format: 'flyer',
    additionalFormats: ['whatsapp', 'social'],
    styleTags: ['Vibrant', 'Community', 'Warm'],
    mood: 'Vibrant',
    visualStyle: 'Street Photography',
    colorTheme: 'Afro Earth Tones',
    eventType: 'Restaurant Promo',
    targetAudience: 'Local food lovers',
    headline: 'We\'re Open For Business',
    cta: 'WhatsApp Us',
    briefDescription: 'Township small business promo for local residents promoting affordable services and WhatsApp orders',
    previewGradient: 'linear-gradient(135deg, #0f2611 0%, #14532d 50%, #16a34a 100%)',
    previewIcon: '🏘️',
    packId: 'pack-kasi-business',
  },
  {
    id: 'kasi-food',
    name: 'Kasi Food Special',
    category: 'kasi-business',
    tier: 'free',
    format: 'social',
    additionalFormats: ['whatsapp'],
    styleTags: ['Energetic', 'Bold', 'Green'],
    mood: 'Energetic',
    visualStyle: 'Street Photography',
    colorTheme: 'Forest Green',
    eventType: 'Food Festival',
    targetAudience: 'Local food lovers',
    headline: 'Best Kasi Eats In Town',
    cta: 'Order Now',
    briefDescription: 'Local kasi food business promotion targeting township residents with affordable daily specials',
    previewGradient: 'linear-gradient(135deg, #0a1a0a 0%, #14532d 50%, #065f46 100%)',
    previewIcon: '🍱',
    packId: 'pack-kasi-business',
  },

  // ── PRODUCT LAUNCHES ─────────────────────────────────────────────
  {
    id: 'prod-tech-launch',
    name: 'AI Product Drop',
    category: 'product-launches',
    tier: 'premium',
    format: 'flyer',
    additionalFormats: ['social', 'story'],
    styleTags: ['Futuristic', 'Apple Style', 'Tech Blue'],
    mood: 'Futuristic',
    visualStyle: 'Apple Style',
    colorTheme: 'Tech Blue',
    eventType: 'Product Launch',
    targetAudience: 'Young professionals',
    headline: 'The Future Drops Today',
    cta: 'Discover More',
    briefDescription: 'Tech product launch for a startup or AI brand targeting early adopters and tech-savvy professionals',
    previewGradient: 'linear-gradient(135deg, #0c1445 0%, #1e40af 50%, #1d4ed8 100%)',
    previewIcon: '🚀',
    packId: undefined,
  },
  {
    id: 'prod-luxury-brand',
    name: 'Luxury Brand Launch',
    category: 'product-launches',
    tier: 'premium',
    format: 'flyer',
    additionalFormats: ['story', 'social'],
    styleTags: ['Dark Luxury', 'Matte Luxury', 'Black + Gold'],
    mood: 'Dark Luxury',
    visualStyle: 'Matte Luxury',
    colorTheme: 'Black + Gold',
    eventType: 'Luxury Brand Promo',
    targetAudience: 'VIP guests',
    headline: 'Introducing The Exclusive Collection',
    cta: 'Shop The Drop',
    briefDescription: 'Premium luxury brand product launch for VIP customers and exclusive clientele',
    previewGradient: 'linear-gradient(135deg, #000000 0%, #1a1200 50%, #2d1f00 100%)',
    previewIcon: '💎',
    packId: undefined,
  },
  {
    id: 'procurement-weekly-pulse',
    name: 'Weekly Opportunity Pulse',
    category: 'public-sector-procurement',
    tier: 'free',
    format: 'social',
    additionalFormats: ['banner', 'story'],
    styleTags: ['Corporate', 'Data-led', 'Editorial'],
    mood: 'Premium Corporate',
    visualStyle: 'Minimal data editorial',
    colorTheme: 'Ivory + Navy + Teal + Gold',
    eventType: 'Opportunity Insights',
    targetAudience: 'South African suppliers and procurement professionals',
    headline: 'Weekly Opportunity Pulse',
    cta: 'View Sources',
    briefDescription: 'As of [AS_OF_DATE]: [TOTAL_ACTIVE] active public opportunities. Province distribution: [PROVINCE_BREAKDOWN]. Broad categories: [CATEGORY_BREAKDOWN]. [NEXT_7_DAYS_COUNT] close in the next 7 days. Evidence: [SOURCE_OR_EXTRACT_REF].',
    captionScaffold: 'Weekly Opportunity Pulse — as of [AS_OF_DATE]. [TOTAL_ACTIVE] active opportunities in the frozen extract; [NEXT_7_DAYS_COUNT] close in the next 7 days. Province: [PROVINCE_BREAKDOWN]. Broad category: [CATEGORY_BREAKDOWN]. Source/evidence: [SOURCE_OR_EXTRACT_REF]. Figures reflect the frozen extract as of the stated time; categories reflect AiForm’s broad classification. [HUMAN_APPROVAL_REF]',
    previewGradient: 'linear-gradient(135deg, #FFF8EA 0%, #f4efe3 64%, #dceee8 100%)',
    previewIcon: '📊',
    packId: 'pack-public-procurement-insights',
  },
  {
    id: 'procurement-deadline-monitor',
    name: 'Deadline Monitor',
    category: 'public-sector-procurement',
    tier: 'free',
    format: 'social',
    additionalFormats: ['banner', 'story'],
    styleTags: ['Corporate', 'Data-led', 'Minimal'],
    mood: 'Premium Corporate',
    visualStyle: 'Minimal data editorial',
    colorTheme: 'Ivory + Navy + Teal + Gold',
    eventType: 'Deadline Insights',
    targetAudience: 'South African suppliers and procurement professionals',
    headline: 'Deadline Window Monitor',
    cta: 'Check Deadlines',
    briefDescription: 'Time remaining when surfaced by AiForm, as of [AS_OF_DATE]: [WINDOW_0_7] opportunities at 0–7 days, [WINDOW_8_14] at 8–14 days, [WINDOW_15_PLUS] at 15+ days. Evidence: [SOURCE_OR_EXTRACT_REF].',
    captionScaffold: 'Deadline Window Monitor — as of [AS_OF_DATE]. Time remaining when surfaced by AiForm: 0–7 days [WINDOW_0_7]; 8–14 days [WINDOW_8_14]; 15+ days [WINDOW_15_PLUS]. Source/evidence: [SOURCE_OR_EXTRACT_REF]. Figures reflect the frozen extract as of the stated time. [HUMAN_APPROVAL_REF]',
    previewGradient: 'linear-gradient(135deg, #FFF8EA 0%, #eaf3ef 55%, #1D9E75 145%)',
    previewIcon: '⏳',
    packId: 'pack-public-procurement-insights',
  },
  {
    id: 'procurement-explainer',
    name: 'Procurement Explainer',
    category: 'public-sector-procurement',
    tier: 'free',
    format: 'social',
    additionalFormats: ['banner', 'story'],
    styleTags: ['Corporate', 'Educational', 'Editorial'],
    mood: 'Premium Corporate',
    visualStyle: 'Minimal editorial explainer',
    colorTheme: 'Ivory + Navy + Teal + Gold',
    eventType: 'Procurement Education',
    targetAudience: 'South African suppliers',
    headline: '[TOPIC] Explained',
    cta: 'Open Source',
    briefDescription: '[TOPIC_HEADLINE]. Concise explanation: [FACTUAL_EXPLANATION]. Original source: [ORIGINAL_SOURCE_URL]. Evidence checked on [AS_OF_DATE].',
    captionScaffold: '[TOPIC_HEADLINE]. [FACTUAL_EXPLANATION] Read the original source: [ORIGINAL_SOURCE_URL]. Evidence reviewed as of [AS_OF_DATE]. Product or policy interpretation approved by [HUMAN_APPROVAL_REF].',
    previewGradient: 'linear-gradient(135deg, #FFF8EA 0%, #f5f0e6 58%, #C9A84C 150%)',
    previewIcon: 'ℹ️',
    packId: 'pack-public-procurement-insights',
  },
  {
    id: 'procurement-supplier-readiness',
    name: 'Supplier Readiness / Compliance',
    category: 'public-sector-procurement',
    tier: 'free',
    format: 'social',
    additionalFormats: ['banner', 'story'],
    styleTags: ['Corporate', 'Checklist', 'Restrained'],
    mood: 'Premium Corporate',
    visualStyle: 'Minimal checklist editorial',
    colorTheme: 'Ivory + Navy + Teal + Gold',
    eventType: 'Supplier Readiness',
    targetAudience: 'South African suppliers',
    headline: 'Prepare Before You Submit',
    cta: 'Check The Source',
    briefDescription: 'General preparation guidance: [GUIDANCE_POINT_1], [GUIDANCE_POINT_2], [GUIDANCE_POINT_3]. Source: [GUIDANCE_SOURCE]. This does not establish eligibility, verification, compliance, or award likelihood.',
    captionScaffold: 'Supplier readiness note: [GUIDANCE_POINT_1]; [GUIDANCE_POINT_2]; [GUIDANCE_POINT_3]. Confirm the requirements in the original notice: [GUIDANCE_SOURCE]. General preparation guidance only; it does not establish eligibility, verification, compliance, or award likelihood. Reviewed as of [AS_OF_DATE]. [HUMAN_APPROVAL_REF]',
    previewGradient: 'linear-gradient(135deg, #FFF8EA 0%, #eef4f1 62%, #1A2535 155%)',
    previewIcon: '✓',
    packId: 'pack-public-procurement-insights',
  },
];

// ── Creative Packs ─────────────────────────────────────────────────

export const CREATIVE_PACKS: CreativePack[] = [
  {
    id: 'pack-luxury-rooftop',
    name: 'Luxury Rooftop Event Pack',
    tagline: 'Sky-high premium creative set',
    description: 'A full suite of assets for rooftop networking events, social mixers, and premium venue launches. Navy, gold, and cinematic visuals.',
    category: 'events',
    tier: 'free',
    accentColor: '#c9a227',
    accentColorAlt: '#1e3a8a',
    formats: ['flyer', 'social', 'story', 'banner', 'whatsapp'],
    captionStarter: '✨ The skyline is calling. Join us for an evening above the city — where connections are made and memories last. Reserve your spot now. 🌆',
    templateIds: ['evt-rooftop-luxury'],
  },
  {
    id: 'pack-fitness-challenge',
    name: 'Fitness Challenge Pack',
    tagline: 'High-energy workout campaign set',
    description: 'Everything you need to launch a fitness challenge, gym opening, or transformation campaign. Bold, energetic, and motivating.',
    category: 'fitness',
    tier: 'free',
    accentColor: '#0369a1',
    accentColorAlt: '#ea580c',
    formats: ['flyer', 'social', 'story', 'banner', 'whatsapp'],
    captionStarter: '💪 Your transformation starts now. 30 days. Unlimited potential. Join the challenge and show up for yourself. Are you in? 🔥',
    templateIds: ['fit-challenge', 'fit-gym-launch'],
  },
  {
    id: 'pack-restaurant-specials',
    name: 'Restaurant Specials Pack',
    tagline: 'Table-filling food & drink campaign',
    description: 'Warm, inviting assets for promoting dinner specials, weekend brunch, happy hour deals, and seasonal menus.',
    category: 'restaurants',
    tier: 'free',
    accentColor: '#92400e',
    accentColorAlt: '#b45309',
    formats: ['flyer', 'social', 'story', 'banner', 'whatsapp'],
    captionStarter: '🍷 This weekend, we\'re pulling out all the stops. Fresh specials, warm ambience, and unforgettable flavours. Book your table before it\'s full.',
    templateIds: ['rest-dinner-specials', 'rest-brunch'],
  },
  {
    id: 'pack-church-conference',
    name: 'Church Conference Pack',
    tagline: 'Faithful community gathering assets',
    description: 'Professional, uplifting assets for church conferences, youth events, worship nights, and community outreach campaigns.',
    category: 'churches',
    tier: 'free',
    accentColor: '#059669',
    accentColorAlt: '#0d9488',
    formats: ['flyer', 'social', 'story', 'banner', 'whatsapp'],
    captionStarter: '🙏 Join us for a weekend of faith, worship, and community. Guest speakers, live music, and life-changing conversations. Register today — all are welcome.',
    templateIds: ['ch-conference', 'ch-youth'],
  },
  {
    id: 'pack-kasi-business',
    name: 'Kasi Business Promo Pack',
    tagline: 'Township business local reach kit',
    description: 'Vibrant, community-centred assets for township businesses. Build trust, promote services, and drive WhatsApp enquiries locally.',
    category: 'kasi-business',
    tier: 'free',
    accentColor: '#16a34a',
    accentColorAlt: '#ca8a04',
    formats: ['flyer', 'social', 'story', 'banner', 'whatsapp'],
    captionStarter: '📍 We\'re local, reliable, and ready to serve you. Quality products and services right in your neighbourhood. WhatsApp us to order today. 💚',
    templateIds: ['kasi-promo', 'kasi-food'],
  },
  {
    id: 'pack-beauty-salon',
    name: 'Beauty Salon Launch Pack',
    tagline: 'Glam-ready salon campaign set',
    description: 'Elegant, feminine assets for salon launches, beauty specials, self-care packages, and appointment-booking campaigns.',
    category: 'beauty',
    tier: 'free',
    accentColor: '#be185d',
    accentColorAlt: '#db2777',
    formats: ['flyer', 'social', 'story', 'banner', 'whatsapp'],
    captionStarter: '✨ You deserve to glow. Whether it\'s hair, nails, lashes, or a full makeover — we\'ve got you. Book your appointment and treat yourself. 💅',
    templateIds: ['bty-salon-launch', 'bty-promo'],
  },
  {
    id: 'pack-corporate-announcement',
    name: 'Corporate Announcement Pack',
    tagline: 'Professional brand communication kit',
    description: 'Clean, authoritative assets for corporate announcements, company events, seminars, and B2B campaigns.',
    category: 'corporate',
    tier: 'free',
    accentColor: '#1d4ed8',
    accentColorAlt: '#475569',
    formats: ['flyer', 'social', 'banner', 'email-header', 'whatsapp'],
    captionStarter: '📣 We have exciting news to share. As we move into this new chapter, we want to thank our team, partners, and clients for making it possible. Stay tuned.',
    templateIds: ['corp-announcement', 'corp-seminar'],
  },
  {
    id: 'pack-public-procurement-insights',
    name: 'Public Procurement Insights',
    tagline: 'Factual, evidence-aware public-sector content',
    description: 'Restrained data and explainer templates for public opportunity insights, deadline windows, supplier preparation, and original-source education.',
    category: 'public-sector-procurement',
    tier: 'free',
    accentColor: '#1D9E75',
    accentColorAlt: '#C9A84C',
    formats: ['social', 'banner', 'story'],
    captionStarter: 'Use the template-specific factual scaffold. Replace every bracketed field with reviewed evidence, include the as-of date, and retain the applicable disclosure before publication.',
    templateIds: [
      'procurement-weekly-pulse',
      'procurement-deadline-monitor',
      'procurement-explainer',
      'procurement-supplier-readiness',
    ],
  },
];

// ── Helpers ───────────────────────────────────────────────────────

/** Convert a template into a Generator prefill payload */
export function templateToGeneratorPayload(template: DesignTemplate): TemplateGeneratorPayload {
  return {
    context: {
      eventType:      template.eventType,
      mood:           template.mood,
      visualStyle:    template.visualStyle,
      colorTheme:     template.colorTheme,
      targetAudience: template.targetAudience,
      designType:     formatToDesignType(template.format),
      prompt:         buildTemplatePrompt(template),
    },
    briefDescription: template.briefDescription,
    headline:         template.headline,
    cta:              template.cta,
    designType:       formatToDesignType(template.format),
  };
}

function formatToDesignType(format: TemplateFormat): string {
  if (format === 'flyer')    return 'flyer';
  if (format === 'poster')   return 'poster';
  if (format === 'social' || format === 'story' || format === 'whatsapp') return 'social';
  return 'flyer';
}

function buildTemplatePrompt(t: DesignTemplate): string {
  return [
    `Create a ${formatToDesignType(t.format)} for a ${t.eventType}.`,
    `Mood: ${t.mood}.`,
    `Visual style: ${t.visualStyle}.`,
    `Color theme: ${t.colorTheme}.`,
    `Target audience: ${t.targetAudience}.`,
    `Use headline: "${t.headline}".`,
    `CTA: "${t.cta}".`,
    t.captionScaffold ? `Factual caption scaffold: "${t.captionScaffold}". Keep every bracketed evidence placeholder until reviewed data is supplied.` : '',
    `Style tags: ${t.styleTags.join(', ')}.`,
    'Make it premium, production-ready, and visually distinctive.',
  ].filter(Boolean).join(' ');
}

/** Get all templates for a category */
export function getTemplatesByCategory(category: TemplateCategory): DesignTemplate[] {
  return TEMPLATES.filter((t) => t.category === category);
}

/** Get templates belonging to a pack */
export function getPackTemplates(packId: string): DesignTemplate[] {
  return TEMPLATES.filter((t) => t.packId === packId);
}

/** Search templates by query string */
export function searchTemplates(query: string): DesignTemplate[] {
  const q = query.toLowerCase().trim();
  if (!q) return TEMPLATES;
  return TEMPLATES.filter((t) =>
    t.name.toLowerCase().includes(q) ||
    t.category.includes(q) ||
    t.styleTags.some((tag) => tag.toLowerCase().includes(q)) ||
    t.mood.toLowerCase().includes(q) ||
    t.eventType.toLowerCase().includes(q) ||
    t.colorTheme.toLowerCase().includes(q) ||
    t.briefDescription.toLowerCase().includes(q),
  );
}

export const ALL_CATEGORIES = Object.keys(TEMPLATE_CATEGORIES) as TemplateCategory[];
