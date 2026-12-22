import type { ProductConfig } from '../types.ts';

// Video production: planned for a later release.
//
// Every product here is `status: 'hidden'`: no page is built, it can't
// be added to a cart, and the `video` category disappears from the site
// because it has no active products. To launch, set the products you
// want to 'active' (and add their cover images; see src/data/image-prompts.ts).
//
// Prices are integer US cents and are PLACEHOLDERS pending client sign-off.

const COMMON_INCLUDED = [
  'Brief review and a written creative outline',
  'Script and storyboard for your approval',
  'Licensed music and sound design',
  'Two rounds of revisions',
  'Final MP4 files in landscape, square and vertical formats',
];

export const VIDEO_SERVICES: ProductConfig[] = [
  {
    id: 'ai-video-production',
    slug: 'ai-video-production',
    category: 'video',
    status: 'hidden',
    title: { en: 'AI-Powered Video Production' },
    subtitle: { en: 'Videos created with generative AI visuals, voice-over and editing, fast and cost-effective.' },
    coverLabel: { en: 'AI Video Production' },
    facts: { formats: ['mp4'] },
    options: [
      { id: 's15', label: { en: '15 seconds' }, price: 14900, detail: { en: '3 business days' } },
      { id: 's30', label: { en: '30 seconds' }, price: 24900, detail: { en: '4 business days' } },
      { id: 's60', label: { en: '60 seconds' }, price: 39900, detail: { en: '5 business days' } },
      { id: 'm3', label: { en: '3 minutes' }, price: 89000, detail: { en: '8 business days' } },
    ],
    highlights: { en: [...COMMON_INCLUDED, 'AI-generated visuals and natural-sounding voice-over'] },
    description: {
      en: ['Generative AI lets us produce polished video at a fraction of the traditional cost and time. You approve the script and style first; we handle the rest.'],
    },
  },
  {
    id: 'promotional-video',
    slug: 'promotional-video-production',
    category: 'video',
    status: 'hidden',
    title: { en: 'Promotional Video Production' },
    subtitle: { en: 'Product, service and brand promotional videos for your website, social channels and presentations.' },
    coverLabel: { en: 'Promotional Videos' },
    facts: { formats: ['mp4'] },
    options: [
      { id: 's30', label: { en: '30 seconds' }, price: 49000, detail: { en: '5 business days' } },
      { id: 's60', label: { en: '60 seconds' }, price: 79000, detail: { en: '7 business days' } },
      { id: 'm3', label: { en: '3 minutes' }, price: 149000, detail: { en: '10 business days' } },
    ],
    highlights: { en: COMMON_INCLUDED },
    description: { en: ['A clear, engaging story about what you offer and why it matters, made for the channels where your customers already are.'] },
  },
  {
    id: 'commercial-production',
    slug: 'commercials-and-advertising',
    category: 'video',
    status: 'hidden',
    title: { en: 'Commercials & Advertising Spots' },
    subtitle: { en: 'Broadcast- and social-ready ad spots, scripted, produced and edited for you.' },
    coverLabel: { en: 'Commercials' },
    facts: { formats: ['mp4'] },
    options: [
      { id: 's6', label: { en: '6 seconds' }, price: 29000, detail: { en: 'Bumper ad · 4 business days' } },
      { id: 's15', label: { en: '15 seconds' }, price: 59000, detail: { en: '6 business days' } },
      { id: 's30', label: { en: '30 seconds' }, price: 99000, detail: { en: '8 business days' } },
      { id: 's60', label: { en: '60 seconds' }, price: 169000, detail: { en: '10 business days' } },
    ],
    highlights: { en: [...COMMON_INCLUDED, 'Cut-downs for each ad platform’s length and ratio requirements'] },
    description: { en: ['Short, focused commercials designed around one message and one call to action.'] },
  },
  {
    id: 'short-film-production',
    slug: 'short-film-production',
    category: 'video',
    status: 'hidden',
    title: { en: 'AI-Assisted Short Films' },
    subtitle: { en: 'Narrative short films developed from concept to final cut.' },
    coverLabel: { en: 'Short Films' },
    facts: { formats: ['mp4'] },
    options: [
      { id: 'm5', label: { en: '5 minutes' }, price: 290000, detail: { en: '~3 weeks' } },
      { id: 'm10', label: { en: '10 minutes' }, price: 520000, detail: { en: '~5 weeks' } },
      { id: 'm20', label: { en: '20 minutes' }, price: 950000, detail: { en: '~8 weeks' } },
    ],
    highlights: { en: [...COMMON_INCLUDED, 'Concept development and screenplay'] },
    description: { en: ['Tell a longer story. We develop the concept and screenplay with you, then produce the film with AI-assisted visuals and professional editing.'] },
  },
  {
    id: 'custom-video-production',
    slug: 'custom-video-production',
    category: 'video',
    status: 'hidden',
    title: { en: 'Custom Video Production' },
    subtitle: { en: 'On-demand videos for individuals and businesses, from a 5-second bumper to a 60-minute feature, produced to your brief.' },
    coverLabel: { en: 'Custom Video' },
    facts: { formats: ['mp4', 'source'] },
    options: [
      { id: 's5', label: { en: '5 seconds' }, price: 9900, detail: { en: '3 business days' } },
      { id: 's15', label: { en: '15 seconds' }, price: 19000, detail: { en: '4 business days' } },
      { id: 's30', label: { en: '30 seconds' }, price: 29000, detail: { en: '5 business days' } },
      { id: 's60', label: { en: '60 seconds' }, price: 45000, detail: { en: '7 business days' } },
      { id: 'm5', label: { en: '5 minutes' }, price: 140000, detail: { en: '10 business days' } },
      { id: 'm15', label: { en: '15 minutes' }, price: 350000, detail: { en: '~3 weeks' } },
      { id: 'm30', label: { en: '30 minutes' }, price: 650000, detail: { en: '~5 weeks' } },
      { id: 'm60', label: { en: '60 minutes' }, price: 1190000, detail: { en: 'Timeline agreed at scoping' } },
    ],
    highlights: { en: [...COMMON_INCLUDED, 'Project source files on request'] },
    description: { en: ['Any length, any purpose, from personal celebrations to corporate training. Tell us what you need and we will produce it to your brief.'] },
  },
];
