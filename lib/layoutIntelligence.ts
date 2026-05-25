export type LayoutStyle =
  | 'luxury-editorial'
  | 'nightclub-event'
  | 'restaurant-promo'
  | 'corporate-professional'
  | 'sports-fitness'
  | 'modern-minimal'
  | 'tech-startup'
  | 'cinematic-launch';

export interface LayoutContext {
  eventType?: string;
  mood?: string;
  visualStyle?: string;
  designType?: string;
  prompt?: string;
}

export interface LayoutDNA {
  textHierarchy: 'dominant' | 'balanced' | 'supportive';
  imageProminence: 'hero' | 'accent' | 'background' | 'none';
  ctaPlacement: 'bottom-center' | 'bottom-left' | 'overlay' | 'top-right' | 'center';
  whitespaceBalance: 'airy' | 'dense' | 'structured';
  typography: 'serif-luxury' | 'sans-bold' | 'mono-tech' | 'script-elegant' | 'display-impact';
  colorStrategy: 'monochrome' | 'duotone' | 'rich-palette' | 'brand-forward' | 'high-contrast';
  gridSystem: 'centered' | 'split' | 'layered' | 'asymmetric' | 'rule-of-thirds';
}

export interface LayoutScore {
  readability: number;
  spacing: number;
  balance: number;
  contrast: number;
  mobileFriendly: number;
  printSafe: number;
}

export interface LayoutReasoning {
  headline: string;
  bodyPoints: string[];
  bestFor: string[];
}

export interface LayoutProfile {
  style: LayoutStyle;
  name: string;
  description: string;
  icon: string;
  keywords: string[];
  moodAffinity: string[];
  styleAffinity: string[];
  eventAffinity: string[];
  dna: LayoutDNA;
  baseScore: LayoutScore;
  reasoning: LayoutReasoning;
}

export interface LayoutAnalysis {
  recommended: LayoutStyle;
  confidence: number;
  rankings: Array<{ style: LayoutStyle; score: number; name: string }>;
}

export const LAYOUT_PROFILES: Record<LayoutStyle, LayoutProfile> = {
  'luxury-editorial': {
    style: 'luxury-editorial',
    name: 'Luxury Editorial',
    description: 'High-fashion magazine layout with dominant serif typography and airy whitespace.',
    icon: '✦',
    keywords: ['luxury', 'fashion', 'editorial', 'vogue', 'couture', 'magazine', 'elegant', 'premium'],
    moodAffinity: ['Luxury', 'Elegant', 'High Fashion', 'Sophisticated', 'Dark Luxury', 'Editorial'],
    styleAffinity: ['Editorial', 'Magazine Style', 'Luxury Branding', 'Vogue Inspired', 'Matte Luxury'],
    eventAffinity: ['Fashion Event', 'Luxury Networking', 'Wine Tasting', 'Luxury Brand Promo', 'Art Exhibition'],
    dna: { textHierarchy: 'dominant', imageProminence: 'accent', ctaPlacement: 'bottom-left', whitespaceBalance: 'airy', typography: 'serif-luxury', colorStrategy: 'duotone', gridSystem: 'asymmetric' },
    baseScore: { readability: 92, spacing: 95, balance: 88, contrast: 85, mobileFriendly: 72, printSafe: 94 },
    reasoning: {
      headline: 'Editorial serif typography creates instant premium authority',
      bodyPoints: ['Generous whitespace signals luxury and exclusivity', 'Asymmetric grid creates dynamic visual tension', 'Accent image placement lets type breathe and command'],
      bestFor: ['Fashion brands', 'Luxury events', 'High-end hospitality', 'Premium product launches'],
    },
  },
  'nightclub-event': {
    style: 'nightclub-event',
    name: 'Nightclub Event',
    description: 'High-energy dark layout with bold neon accents, layered depth, and impact CTA.',
    icon: '◈',
    keywords: ['nightclub', 'dj', 'club', 'neon', 'dark', 'nightlife', 'party', 'dance', 'afrobeats'],
    moodAffinity: ['Neon', 'Dark Luxury', 'Bold', 'Energetic', 'Vibrant'],
    styleAffinity: ['Neon Cyberpunk', 'Dark Mode Aesthetic', 'Cinematic', 'Film Look'],
    eventAffinity: ['DJ Night', 'Club Launch', 'Rooftop Party', 'Live Music Event'],
    dna: { textHierarchy: 'balanced', imageProminence: 'background', ctaPlacement: 'bottom-center', whitespaceBalance: 'dense', typography: 'display-impact', colorStrategy: 'high-contrast', gridSystem: 'layered' },
    baseScore: { readability: 80, spacing: 70, balance: 82, contrast: 96, mobileFriendly: 85, printSafe: 62 },
    reasoning: {
      headline: 'Layered depth and neon contrast drive immediate visual impact',
      bodyPoints: ['Dense composition builds energy and urgency', 'Background image creates immersive atmosphere', 'Display typography is readable at social media thumb size'],
      bestFor: ['Club nights', 'DJ events', 'Festival promos', 'Rooftop parties'],
    },
  },
  'restaurant-promo': {
    style: 'restaurant-promo',
    name: 'Restaurant Promo',
    description: 'Warm, appetite-driven layout with hero food imagery and inviting copy hierarchy.',
    icon: '◉',
    keywords: ['restaurant', 'food', 'dining', 'brunch', 'menu', 'chef', 'cuisine', 'eat', 'table'],
    moodAffinity: ['Romantic', 'Playful', 'Elegant', 'Organic', 'Tropical'],
    styleAffinity: ['Studio Photography', 'Luxury Lifestyle', 'Hyperrealistic'],
    eventAffinity: ['Restaurant Promo', 'Brunch Event', 'Food Festival', 'Wine Tasting'],
    dna: { textHierarchy: 'supportive', imageProminence: 'hero', ctaPlacement: 'bottom-center', whitespaceBalance: 'structured', typography: 'script-elegant', colorStrategy: 'rich-palette', gridSystem: 'centered' },
    baseScore: { readability: 88, spacing: 82, balance: 90, contrast: 80, mobileFriendly: 90, printSafe: 85 },
    reasoning: {
      headline: 'Hero food image triggers appetite and emotional connection',
      bodyPoints: ['Warm rich color palette evokes comfort and indulgence', 'Centered grid creates a welcoming balanced composition', 'Script typography adds artisan handcrafted quality'],
      bestFor: ['Restaurants', 'Cafes', 'Food events', 'Catering brands'],
    },
  },
  'corporate-professional': {
    style: 'corporate-professional',
    name: 'Corporate Professional',
    description: 'Clean trust-building layout with structured grid and authoritative brand presence.',
    icon: '▣',
    keywords: ['corporate', 'business', 'professional', 'seminar', 'conference', 'executive', 'b2b'],
    moodAffinity: ['Premium Corporate', 'Sophisticated', 'Clean Modern', 'Minimalist'],
    styleAffinity: ['Apple Style', 'Minimal', 'Architectural', 'Studio Photography'],
    eventAffinity: ['Corporate Event', 'Business Seminar', 'Workshop / Masterclass', 'Real Estate Showcase'],
    dna: { textHierarchy: 'dominant', imageProminence: 'accent', ctaPlacement: 'bottom-center', whitespaceBalance: 'structured', typography: 'sans-bold', colorStrategy: 'brand-forward', gridSystem: 'split' },
    baseScore: { readability: 96, spacing: 88, balance: 92, contrast: 82, mobileFriendly: 92, printSafe: 96 },
    reasoning: {
      headline: 'Clear type hierarchy and structured grid project authority and trust',
      bodyPoints: ['Split layout separates brand from content for clarity', 'Sans-bold typography reads well at all sizes including print', 'Brand-forward color strategy reinforces recognition'],
      bestFor: ['B2B brands', 'Corporate events', 'Professional services', 'Education'],
    },
  },
  'sports-fitness': {
    style: 'sports-fitness',
    name: 'Sports & Fitness',
    description: 'High-impact diagonal composition with bold crop and action-forward energy.',
    icon: '⬡',
    keywords: ['fitness', 'gym', 'sport', 'training', 'workout', 'health', 'running', 'athlete'],
    moodAffinity: ['Energetic', 'Bold', 'Vibrant', 'Futuristic'],
    styleAffinity: ['Hyperrealistic', 'Street Photography', 'Cinematic'],
    eventAffinity: ['Fitness Campaign', 'University Event'],
    dna: { textHierarchy: 'balanced', imageProminence: 'hero', ctaPlacement: 'overlay', whitespaceBalance: 'dense', typography: 'display-impact', colorStrategy: 'high-contrast', gridSystem: 'rule-of-thirds' },
    baseScore: { readability: 82, spacing: 72, balance: 80, contrast: 94, mobileFriendly: 88, printSafe: 74 },
    reasoning: {
      headline: 'Rule-of-thirds crop maximises kinetic energy and movement',
      bodyPoints: ['Dense composition mirrors the intensity of the subject', 'High-contrast palette drives immediate attention and urgency', 'Overlay CTA creates urgency without breaking image impact'],
      bestFor: ['Gyms', 'Fitness brands', 'Sports events', 'Athletic apparel'],
    },
  },
  'modern-minimal': {
    style: 'modern-minimal',
    name: 'Modern Minimal',
    description: 'Refined whitespace-led layout that elevates product or message through restraint.',
    icon: '○',
    keywords: ['minimal', 'minimalist', 'clean', 'simple', 'modern', 'zen', 'understated', 'white'],
    moodAffinity: ['Minimalist', 'Clean Modern', 'Organic', 'Moody'],
    styleAffinity: ['Minimal', 'Apple Style', 'Architectural', 'Futuristic UI'],
    eventAffinity: ['Art Exhibition', 'Workshop / Masterclass', 'Product Launch', 'Church Conference'],
    dna: { textHierarchy: 'dominant', imageProminence: 'none', ctaPlacement: 'bottom-center', whitespaceBalance: 'airy', typography: 'sans-bold', colorStrategy: 'monochrome', gridSystem: 'centered' },
    baseScore: { readability: 98, spacing: 98, balance: 95, contrast: 78, mobileFriendly: 96, printSafe: 98 },
    reasoning: {
      headline: 'Extreme restraint creates a design that never competes with the message',
      bodyPoints: ['Monochrome palette forces focus on content and hierarchy', 'Generous whitespace is a premium signal — silence speaks loudly', 'Centered grid with dominant text works across every format'],
      bestFor: ['Product launches', 'Premium services', 'Art events', 'Luxury retail'],
    },
  },
  'tech-startup': {
    style: 'tech-startup',
    name: 'Tech Startup',
    description: 'Data-forward asymmetric layout with gradient accents and UI-inspired precision.',
    icon: '⬟',
    keywords: ['tech', 'startup', 'saas', 'ai', 'app', 'software', 'product', 'launch', 'founders'],
    moodAffinity: ['Futuristic', 'Techy', 'Clean Modern', 'Bold'],
    styleAffinity: ['Apple Style', 'Futuristic UI', '3D Render', 'Dark Mode Aesthetic'],
    eventAffinity: ['Tech Meetup', 'Product Launch', 'Podcast Promo'],
    dna: { textHierarchy: 'balanced', imageProminence: 'accent', ctaPlacement: 'top-right', whitespaceBalance: 'structured', typography: 'mono-tech', colorStrategy: 'duotone', gridSystem: 'asymmetric' },
    baseScore: { readability: 90, spacing: 85, balance: 85, contrast: 88, mobileFriendly: 94, printSafe: 80 },
    reasoning: {
      headline: 'Asymmetric UI-grid creates a product-screenshot aesthetic that signals credibility',
      bodyPoints: ['Mono typography references code and builds trust with tech audiences', 'Gradient duotone feels current without being trend-chasing', 'Top-right CTA mirrors familiar SaaS landing page patterns'],
      bestFor: ['SaaS products', 'AI tools', 'Startup events', 'Developer communities'],
    },
  },
  'cinematic-launch': {
    style: 'cinematic-launch',
    name: 'Cinematic Launch',
    description: 'Dramatic full-bleed composition with film-quality atmosphere and powerful reveal energy.',
    icon: '◐',
    keywords: ['cinematic', 'launch', 'dramatic', 'film', 'reveal', 'movie', 'trailer', 'grand', 'premiere'],
    moodAffinity: ['Cinematic Noir', 'Moody', 'Dark Luxury', 'Luxury', 'Bold'],
    styleAffinity: ['Cinematic', 'Film Look', 'Matte Luxury', 'Luxury Gold'],
    eventAffinity: ['Product Launch', 'Club Launch', 'Birthday Celebration', 'Luxury Brand Promo', 'Travel Experience'],
    dna: { textHierarchy: 'supportive', imageProminence: 'hero', ctaPlacement: 'center', whitespaceBalance: 'structured', typography: 'display-impact', colorStrategy: 'rich-palette', gridSystem: 'layered' },
    baseScore: { readability: 84, spacing: 80, balance: 86, contrast: 92, mobileFriendly: 80, printSafe: 72 },
    reasoning: {
      headline: 'Full-bleed cinematic image creates an emotional hook before a word is read',
      bodyPoints: ['Layered text-over-image mirrors movie poster conventions audiences trust', 'Display impact type creates a reveal moment for the headline', 'Rich palette amplifies mood without additional design complexity'],
      bestFor: ['Brand launches', 'Exclusive events', 'Premium travel', 'Entertainment brands'],
    },
  },
};

const scoreContext = (profile: LayoutProfile, ctx: LayoutContext): number => {
  let score = 0;
  const lowerPrompt = (ctx.prompt ?? '').toLowerCase();

  for (const kw of profile.keywords) {
    if (lowerPrompt.includes(kw)) score += 3;
  }
  if (ctx.mood && profile.moodAffinity.includes(ctx.mood)) score += 5;
  if (ctx.visualStyle && profile.styleAffinity.includes(ctx.visualStyle)) score += 4;
  if (ctx.eventType && profile.eventAffinity.includes(ctx.eventType)) score += 6;

  return score;
};

export function analyzeContext(ctx: LayoutContext): LayoutAnalysis {
  const styles = Object.keys(LAYOUT_PROFILES) as LayoutStyle[];
  const scored = styles.map((style) => ({
    style,
    score: scoreContext(LAYOUT_PROFILES[style], ctx),
    name: LAYOUT_PROFILES[style].name,
  }));
  scored.sort((a, b) => b.score - a.score);

  const topScore = scored[0].score;
  const secondScore = scored[1]?.score ?? 0;
  const spread = topScore - secondScore;
  const confidence = topScore === 0 ? 0 : Math.min(100, 40 + spread * 8 + Math.min(topScore * 2, 30));

  return { recommended: scored[0].style, confidence, rankings: scored };
}

export function getLayoutProfile(style: LayoutStyle): LayoutProfile {
  return LAYOUT_PROFILES[style];
}

export function layoutDNAToPromptHints(dna: LayoutDNA): string {
  const parts: string[] = [];

  const hierarchyMap: Record<LayoutDNA['textHierarchy'], string> = {
    dominant: 'typography and text should visually dominate the composition',
    balanced: 'typography and imagery should carry equal visual weight',
    supportive: 'text supports the imagery rather than competing with it',
  };

  const imageMap: Record<LayoutDNA['imageProminence'], string> = {
    hero: 'use a large full-bleed hero image as the primary visual anchor',
    accent: 'use a supporting accent image that complements the typography',
    background: 'use the image as an atmospheric full-bleed background layer',
    none: 'typography-only composition — no hero image required',
  };

  const ctaMap: Record<LayoutDNA['ctaPlacement'], string> = {
    'bottom-center': 'place the CTA button at the bottom center for natural reading flow',
    'bottom-left': 'left-align the CTA at the bottom for editorial balance',
    overlay: 'overlay the CTA directly on the image for maximum impact',
    'top-right': 'position the CTA top-right for a modern SaaS-style layout',
    center: 'center the CTA prominently as the visual focal point',
  };

  const whitespaceMap: Record<LayoutDNA['whitespaceBalance'], string> = {
    airy: 'use generous whitespace to signal premium quality',
    dense: 'keep composition dense and energetic with minimal padding',
    structured: 'use structured systematic spacing for a professional finish',
  };

  const typographyMap: Record<LayoutDNA['typography'], string> = {
    'serif-luxury': 'serif typeface for luxury authority',
    'sans-bold': 'bold geometric sans-serif for clarity and strength',
    'mono-tech': 'monospaced or technical typeface for credibility',
    'script-elegant': 'script or handwritten typeface for warmth and artisan quality',
    'display-impact': 'large display typeface for maximum visual impact',
  };

  const colorMap: Record<LayoutDNA['colorStrategy'], string> = {
    monochrome: 'monochromatic palette for refined minimalism',
    duotone: 'duotone palette for modern editorial effect',
    'rich-palette': 'rich multi-color palette for warmth and depth',
    'brand-forward': 'lead with primary brand colors for strong recognition',
    'high-contrast': 'high-contrast palette for maximum visual energy',
  };

  const gridMap: Record<LayoutDNA['gridSystem'], string> = {
    centered: 'centered symmetric grid',
    split: 'split two-column grid',
    layered: 'layered stacked composition with depth',
    asymmetric: 'dynamic asymmetric grid for editorial tension',
    'rule-of-thirds': 'rule-of-thirds grid for balanced kinetic energy',
  };

  parts.push(`LAYOUT INTELLIGENCE GUIDANCE:`);
  parts.push(`- Composition: ${hierarchyMap[dna.textHierarchy]}`);
  parts.push(`- Image: ${imageMap[dna.imageProminence]}`);
  parts.push(`- CTA: ${ctaMap[dna.ctaPlacement]}`);
  parts.push(`- Whitespace: ${whitespaceMap[dna.whitespaceBalance]}`);
  parts.push(`- Typography: use ${typographyMap[dna.typography]}`);
  parts.push(`- Color: apply ${colorMap[dna.colorStrategy]}`);
  parts.push(`- Grid: ${gridMap[dna.gridSystem]}`);
  parts.push(`Reflect this layout intelligence in the imagePrompt to ensure the composition matches the layout DNA.`);

  return parts.join('\n');
}
