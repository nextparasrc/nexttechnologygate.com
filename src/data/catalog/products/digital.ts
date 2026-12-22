import type { ProductConfig } from '../types.ts';

// Downloadable toolkits: AI prompt libraries and editable video templates.
// Prices are integer US cents and are PLACEHOLDERS pending client sign-off.
// Supported editing software for the video templates is a PLACEHOLDER
// until the template files exist; confirm before launch.

export const DIGITAL_PRODUCTS: ProductConfig[] = [
  {
    id: 'prompt-pack-business',
    slug: 'business-operations-prompt-pack',
    category: 'digital',
    status: 'active',
    title: { en: 'Business Operations Prompt Pack' },
    subtitle: {
      en: '300 tested prompts for planning, reporting, hiring, customer service and day-to-day operations.',
    },
    coverLabel: { en: 'Business Prompt Pack' },
    facts: { level: 'all', formats: ['pdf', 'zip'], contentLanguage: 'en' },
    options: [{ id: 'standard', label: { en: '300 prompts' }, price: 1900 }],
    deliverables: [
      { key: 'pdf', label: { en: 'Prompt library (PDF)', tr: 'Prompt kütüphanesi (PDF)' }, file: 'prompt-pack-business/business-operations-prompt-pack.pdf' },
      { key: 'library', label: { en: 'Prompt library (CSV + TXT, ZIP)', tr: 'Prompt kütüphanesi (CSV + TXT, ZIP)' }, file: 'prompt-pack-business/business-operations-prompt-pack.zip' },
    ],
    highlights: {
      en: [
        '300 prompts across 12 business functions',
        'Fill-in-the-blank variables marked clearly in every prompt',
        'An example output for each prompt, so you know what “good” looks like',
        'Searchable PDF plus a CSV/TXT library to paste into your own tools',
        'Works with any modern AI assistant',
      ],
    },
    description: {
      en: [
        'Stop starting from a blank prompt. This library covers the recurring work of running a business, including meeting agendas, project plans, job descriptions, policy drafts, customer replies and weekly reports, with each prompt written and tested to produce a usable first draft.',
      ],
    },
  },
  {
    id: 'prompt-pack-marketing',
    slug: 'marketing-content-prompt-pack',
    category: 'digital',
    status: 'active',
    title: { en: 'Marketing & Content Prompt Pack' },
    subtitle: {
      en: '250 prompts for campaigns, social media, email, SEO articles and ad copy, organised by funnel stage.',
    },
    coverLabel: { en: 'Marketing Prompt Pack' },
    facts: { level: 'all', formats: ['pdf', 'zip'], contentLanguage: 'en' },
    options: [{ id: 'standard', label: { en: '250 prompts' }, price: 1900 }],
    deliverables: [
      { key: 'pdf', label: { en: 'Prompt library (PDF)', tr: 'Prompt kütüphanesi (PDF)' }, file: 'prompt-pack-marketing/marketing-content-prompt-pack.pdf' },
      { key: 'library', label: { en: 'Prompt library (CSV + TXT, ZIP)', tr: 'Prompt kütüphanesi (CSV + TXT, ZIP)' }, file: 'prompt-pack-marketing/marketing-content-prompt-pack.zip' },
    ],
    highlights: {
      en: [
        '250 prompts grouped by awareness, consideration and conversion',
        'Brand-voice prompts that keep output consistent across channels',
        'Ready-made frameworks: content calendars, hooks, A/B headline sets',
        'Searchable PDF plus a CSV/TXT library',
      ],
    },
    description: {
      en: [
        'A complete toolkit for marketers who use AI every day. Define your brand voice once, then generate on-brand posts, emails, landing-page copy and ad variations in minutes, with review checklists to keep quality high.',
      ],
    },
  },
  {
    id: 'prompt-pack-developers',
    slug: 'developer-prompt-pack',
    category: 'digital',
    status: 'active',
    title: { en: 'Developer Prompt Pack' },
    subtitle: {
      en: '200 prompts for code review, debugging, testing, documentation and system design.',
    },
    coverLabel: { en: 'Developer Prompt Pack' },
    facts: { level: 'intermediate', formats: ['pdf', 'zip'], contentLanguage: 'en' },
    options: [{ id: 'standard', label: { en: '200 prompts' }, price: 2400 }],
    deliverables: [
      { key: 'pdf', label: { en: 'Prompt library (PDF)', tr: 'Prompt kütüphanesi (PDF)' }, file: 'prompt-pack-developers/developer-prompt-pack.pdf' },
      { key: 'library', label: { en: 'Prompt library (CSV + TXT, ZIP)', tr: 'Prompt kütüphanesi (CSV + TXT, ZIP)' }, file: 'prompt-pack-developers/developer-prompt-pack.zip' },
    ],
    highlights: {
      en: [
        '200 prompts across the software development lifecycle',
        'Code review and refactoring prompts with explicit quality criteria',
        'Debugging prompts that force step-by-step reasoning',
        'Test generation, documentation and architecture-review templates',
        'Language-agnostic, with examples in TypeScript, Python and Dart',
      ],
    },
    description: {
      en: [
        'Prompts written by working engineers for working engineers. Each one tells the assistant exactly what context it has, what to check and what shape the answer should take, so you get fewer confident-but-wrong replies.',
      ],
    },
  },
  {
    id: 'video-templates-social',
    slug: 'social-media-video-templates',
    category: 'digital',
    status: 'active',
    title: { en: 'Social Media Video Template Pack' },
    subtitle: {
      en: '40 editable short-form video templates for Reels, TikTok and Shorts, in vertical 9:16 format.',
    },
    coverLabel: { en: 'Social Video Templates' },
    facts: { level: 'all', formats: ['templates', 'mp4', 'zip'] },
    options: [{ id: 'standard', label: { en: '40 templates' }, price: 2900 }],
    deliverables: [
      { key: 'templates', label: { en: 'Templates and previews (ZIP)', tr: 'Şablonlar ve önizlemeler (ZIP)' }, file: 'video-templates-social/social-media-video-templates.zip' },
    ],
    highlights: {
      en: [
        '40 vertical templates: hooks, product showcases, testimonials, tips and announcements',
        'Editable text, colours and media placeholders',
        'MP4 previews of every template',
        'Royalty-free music suggestions and a quick-start guide',
      ],
    },
    description: {
      en: [
        'Publish polished short-form video without starting from scratch. Drop in your footage, change the text and colours to match your brand, and export.',
      ],
    },
  },
  {
    id: 'video-templates-business',
    slug: 'business-presentation-video-templates',
    category: 'digital',
    status: 'active',
    title: { en: 'Business Presentation Video Template Pack' },
    subtitle: {
      en: '25 editable templates for company intros, product explainers, event openers and investor updates.',
    },
    coverLabel: { en: 'Business Video Templates' },
    facts: { level: 'all', formats: ['templates', 'mp4', 'zip'] },
    options: [{ id: 'standard', label: { en: '25 templates' }, price: 3900 }],
    deliverables: [
      { key: 'templates', label: { en: 'Templates and previews (ZIP)', tr: 'Şablonlar ve önizlemeler (ZIP)' }, file: 'video-templates-business/business-presentation-video-templates.zip' },
    ],
    highlights: {
      en: [
        '25 templates in 16:9, with matching 1:1 and 9:16 cut-downs',
        'Clean corporate motion design with editable lower thirds and title cards',
        'MP4 previews of every template',
        'Step-by-step customisation guide',
      ],
    },
    description: {
      en: [
        'Professional-looking video for presentations, websites and events. Each template is built around a common business story, so you mostly fill in your own content.',
      ],
    },
  },
];
