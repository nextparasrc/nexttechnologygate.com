// Image briefs for every picture the shop uses. Images are generated
// outside this repo (any text-to-image model) from these prompts.
//
// Workflow
//   1. `pnpm images:prompts`             → prints every full prompt + where to save it
//      `pnpm images:prompts -- --missing` → only images not created yet
//   2. Generate the image, save it at the printed path (.webp, .png or .jpg).
//   3. Rebuild. The image replaces the generated SVG cover automatically;
//      no other file needs editing.
//
// Every prompt is sent as:  <subject>  +  <accent line for its category tone>  +  STYLE
// so the whole set looks consistent. Edit STYLE to restyle everything at once.

import type { Tone } from './catalog/types.ts';

/** Accepted file extensions, in lookup order. */
export const IMAGE_EXTENSIONS = ['webp', 'png', 'jpg', 'jpeg'] as const;

/** Where each kind of image is saved (relative to /public) and its size. */
export const IMAGE_SLOTS = {
  product: { dir: 'images/products', width: 1600, height: 1000, aspect: '16:10' },
  page: { dir: 'images/pages', width: 1200, height: 630, aspect: '1.91:1 (Open Graph)' },
} as const;

export type ImageSlot = keyof typeof IMAGE_SLOTS;

/** House style appended to every prompt. */
export const STYLE = [
  'Style: premium editorial technology artwork, photorealistic 3D render with soft cinematic lighting and shallow depth of field.',
  'Background: deep warm near-black (#0f0f10) with very subtle film grain.',
  'Palette: restrained; off-white (#e8e6e1) highlights plus the single accent colour named above, used as a gentle volumetric glow.',
  'Composition: one clear subject, calm and uncluttered, generous negative space, subject kept away from the edges so the image survives cropping.',
].join(' ');

/** Appended to every negative prompt (for models that support one). */
export const NEGATIVE = [
  'text', 'letters', 'numbers', 'words', 'captions', 'typography', 'watermark', 'signature',
  'logos', 'brand marks', 'recognisable real people', 'celebrity likeness', 'close-up faces',
  'distorted hands', 'cluttered composition', 'oversaturated neon', 'cartoon style', 'low resolution',
].join(', ');

/** Accent colour wording per category tone (matches the site's glow palette). */
export const TONE_ACCENT: Record<Tone, string> = {
  blue: 'Accent colour: muted slate blue (#3B82F6) with a faint teal-green (#22D3A6) secondary glow.',
  green: 'Accent colour: teal-green (#22D3A6) with a faint slate-blue (#3B82F6) secondary glow.',
  purple: 'Accent colour: soft violet (#8B5CF6) with a faint slate-blue (#3B82F6) secondary glow.',
  amber: 'Accent colour: warm amber (#F5B450) with a faint violet (#8B5CF6) secondary glow.',
};

export interface ImageBrief {
  /** What to depict. Keep it concrete; style is added automatically. */
  subject: string;
  /** Extra things to avoid for this image only. */
  negative?: string;
}

/**
 * One brief per product, keyed by product id (src/data/catalog). The tone
 * comes from the product's category. Hidden products are briefed too so
 * their images are ready when they launch.
 */
export const PRODUCT_IMAGES: Record<string, ImageBrief> = {
  // ---------------------------------------------------------- courses
  'ml-foundations': {
    subject:
      'An abstract three-dimensional scatter of glowing data points separating into distinct clusters, with a translucent, gently curved decision-boundary surface passing between them and a few thin regression lines arcing through the space.',
  },
  'deep-learning-python': {
    subject:
      'A deep neural network visualised as a row of stacked translucent glass layers connected by fine luminous threads, with pulses of light travelling from left to right through the layers.',
  },
  'data-science-python': {
    subject:
      'Flowing ribbons of abstract tabular rows on the left smoothly transforming into clean three-dimensional bar and line chart forms on the right, with no readable labels: raw data becoming insight.',
  },
  'genai-prompt-engineering': {
    subject:
      'A small glowing seed of light on the left emitting branching streams that unfold into abstract results: a page outline, a chart shape and a picture frame, symbolising a prompt turning into finished work.',
  },
  'flutter-app-development': {
    subject:
      'Two modern smartphones floating at slight opposing angles, screens showing minimal abstract app interface blocks (cards and buttons, no text), connected underneath by a single shared luminous wireframe layer: one codebase, two platforms.',
    negative: 'Flutter logo, Apple logo, Android logo',
  },

  // ---------------------------------------------------------- digital
  'prompt-pack-business': {
    subject:
      'A neat fan of translucent index cards arranged like a well-organised library, each faintly glowing with abstract line patterns, with simple geometric embossed symbols of a calendar, a chart and a briefcase.',
  },
  'prompt-pack-marketing': {
    subject:
      'A cone of light projecting a fan of floating content tiles in square, vertical and landscape frames toward the right, suggesting posts going out across many channels.',
  },
  'prompt-pack-developers': {
    subject:
      'Floating translucent editor panels containing abstract indented line blocks (no legible characters), with angle-bracket shapes subtly formed by light and a soft terminal-like glow.',
  },
  'video-templates-social': {
    subject:
      'Three vertical 9:16 phone-shaped frames standing in a row, each containing a different abstract motion-graphics composition of shapes, gradients and a stylised silhouette, with soft motion trails suggesting animation.',
  },
  'video-templates-business': {
    subject:
      'A widescreen 16:9 frame floating in a dark studio space showing elegant abstract title-card graphics and lower-third bars (no text), with smaller square and vertical frames echoing the same design behind it.',
  },

  // ---------------------------------------------------------- training
  'one-to-one-training': {
    subject:
      'Two open laptops facing each other across a dark table at a slight angle, a soft beam of light connecting their screens, both screens showing the same abstract whiteboard shapes; warm, collaborative mood, no people visible.',
  },

  // ---------------------------------------------------------- software
  'mobile-app-development': {
    subject:
      'A smartphone standing upright with its screen exploded forward into three layered translucent planes (wireframe, design and finished interface), showing an app taking shape from sketch to product.',
    negative: 'Apple logo, Android logo',
  },
  'frontend-development': {
    subject:
      'A floating browser-window frame whose layout is made of clean modular blocks snapping into a responsive grid, with tablet and phone versions of the same layout floating beside it.',
  },
  'backend-development': {
    subject:
      'An orderly isometric arrangement of abstract server blocks and database cylinders connected by glowing data pipelines, with small packets of light flowing between them: secure, engineered, reliable.',
  },

  // ---------------------------------------------------------- content
  'ai-content-production': {
    subject:
      'A fountain-pen nib made of light writing a flowing ribbon that transforms into neatly stacked article pages and square social-post tiles, balancing human craft with AI.',
  },

  // ---------------------------------------------------------- video (hidden)
  'ai-video-production': {
    subject:
      'A cinematic film frame materialising out of a cloud of glowing particles, as if generated by AI, with a subtle audio waveform of a voice-over flowing beneath it.',
  },
  'promotional-video': {
    subject:
      'A product-showcase stage: an elegant abstract object on a plinth under a dramatic spotlight, a camera slider track in the soft-focus foreground, warm bokeh in the background.',
  },
  'commercial-production': {
    subject:
      'A sleek cinema camera and a clapperboard silhouette in a dark studio, rim-lit, with a thin ring of light segments around them suggesting a short countdown.',
  },
  'short-film-production': {
    subject:
      'A letterboxed cinematic landscape: a lone, anonymous silhouette walking toward a glowing horizon at dusk, anamorphic lens flare, quiet and story-driven.',
  },
  'custom-video-production': {
    subject:
      'A gentle arc of film frames of very different lengths, from a single tiny frame to a long reel, each frame showing a different abstract scene: video made to any length.',
  },
};

/** Site images that aren't tied to a product. Keyed by file name. */
export const PAGE_IMAGES: Record<string, ImageBrief & { tone: Tone; usedOn: string }> = {
  'og-products': {
    usedOn: '/products social share preview (Open Graph / X card)',
    tone: 'blue',
    subject:
      'A dark, calm editorial gallery wall displaying a curated grid of softly lit abstract objects: a closed book, a smartphone, a pair of code angle brackets made of light, a small stack of cards and a sparkle of light, each on its own small shelf.',
  },
};
