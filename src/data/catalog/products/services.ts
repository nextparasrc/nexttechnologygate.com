import type { ProductConfig } from '../types.ts';

// Services we deliver after purchase: training, software development and
// AI content production. Each option is a fixed-scope package; scope and
// timeline are confirmed by email after the order (see COMMERCE).
//
// Prices are integer US cents and are PLACEHOLDERS pending client sign-off.

export const SERVICES: ProductConfig[] = [
  // ---------------------------------------------------------------- training
  {
    id: 'one-to-one-training',
    slug: 'one-on-one-online-training',
    category: 'training',
    status: 'active',
    featured: true,
    title: { en: 'One-on-One Online Training' },
    subtitle: {
      en: 'Private 60-minute video sessions with a practitioner, built around your goals: AI, machine learning, data or mobile development.',
    },
    coverLabel: { en: 'One-on-One Training' },
    facts: { level: 'all', formats: ['live'], contentLanguage: 'en' },
    options: [
      { id: 'single', label: { en: '1 session' }, price: 7900, detail: { en: '60 minutes' } },
      { id: 'pack-5', label: { en: '5 sessions' }, price: 34900, detail: { en: '60 minutes each · use within 3 months' } },
      { id: 'pack-10', label: { en: '10 sessions' }, price: 64900, detail: { en: '60 minutes each · use within 6 months' } },
    ],
    highlights: {
      en: [
        'A short goals call before your first session',
        'Live video sessions scheduled around your time zone',
        'Topics: generative AI, machine learning, data science with Python, Flutter app development',
        'Screen-sharing, code review and live problem-solving on your own projects',
        'Written session notes and next steps after every session',
      ],
    },
    description: {
      en: [
        'Courses teach the general case; your project is always specific. One-on-one sessions let you work through your own code, data or idea with someone who has done it before, at the pace that suits you.',
      ],
    },
  },

  // ---------------------------------------------------------------- software
  {
    id: 'mobile-app-development',
    slug: 'mobile-app-development',
    category: 'software',
    status: 'active',
    featured: true,
    title: { en: 'Mobile Application Development' },
    subtitle: {
      en: 'From a clickable prototype to a store-ready iOS and Android app, designed, built and documented by our team and delivered with full source code.',
    },
    coverLabel: { en: 'Mobile Apps' },
    facts: { formats: ['source'] },
    maxQuantity: 1,
    options: [
      {
        id: 'prototype',
        label: { en: 'Discovery & prototype' },
        price: 190000,
        detail: { en: 'Specification + clickable prototype · ~2 weeks' },
      },
      {
        id: 'mvp',
        label: { en: 'MVP app' },
        price: 750000,
        detail: { en: 'iOS + Android, core features · 6–8 weeks' },
      },
      {
        id: 'full',
        label: { en: 'Full product' },
        price: 1800000,
        detail: { en: 'Complete app + back-end · 12–16 weeks' },
      },
    ],
    highlights: {
      en: [
        'Discovery workshop and written specification',
        'UX flows and high-fidelity screen designs',
        'Cross-platform build for iOS and Android',
        'Back-end, authentication and analytics set up as scoped',
        'App Store and Google Play submission',
        'Full source code, handover documentation and 30 days of post-launch support',
      ],
    },
    description: {
      en: [
        'We design and build mobile apps the way we build our own products: a clear specification first, then weekly milestones you can see and test.',
        'Choose the package that matches where you are. A prototype validates an idea before you invest in it, an MVP gets a focused first version into users’ hands, and a full product covers everything needed for a public launch. Scope and timeline are confirmed in writing before work starts.',
      ],
    },
  },
  {
    id: 'frontend-development',
    slug: 'front-end-development',
    category: 'software',
    status: 'active',
    title: { en: 'Front-end Development' },
    subtitle: {
      en: 'Fast, accessible landing pages, marketing websites and web-application interfaces, built to your design or ours.',
    },
    coverLabel: { en: 'Front-end' },
    facts: { formats: ['source'] },
    maxQuantity: 1,
    options: [
      { id: 'landing', label: { en: 'Landing page' }, price: 90000, detail: { en: 'One responsive page · ~1 week' } },
      { id: 'website', label: { en: 'Marketing website' }, price: 240000, detail: { en: 'Up to 8 pages + CMS · 3–4 weeks' } },
      { id: 'web-app', label: { en: 'Web-app front-end' }, price: 650000, detail: { en: 'Application UI on your API · 6–8 weeks' } },
    ],
    highlights: {
      en: [
        'Responsive layouts tested on modern browsers and devices',
        'Accessibility to WCAG 2.1 AA',
        'Performance budgets and Core Web Vitals checks',
        'SEO fundamentals: metadata, structured data, sitemaps',
        'Full source code and deployment guide',
      ],
    },
    description: {
      en: [
        'Front-end work that is fast, accessible and easy to maintain after we hand it over. Bring a design, or we will create one based on your brand.',
      ],
    },
  },
  {
    id: 'backend-development',
    slug: 'back-end-development',
    category: 'software',
    status: 'active',
    title: { en: 'Back-end Development' },
    subtitle: {
      en: 'APIs, databases, authentication and third-party integrations, built for production and documented for your team.',
    },
    coverLabel: { en: 'Back-end' },
    facts: { formats: ['source'] },
    maxQuantity: 1,
    options: [
      { id: 'integration', label: { en: 'Integration sprint' }, price: 120000, detail: { en: 'One third-party integration · ~1 week' } },
      { id: 'api-starter', label: { en: 'API starter' }, price: 150000, detail: { en: 'REST API + database, up to 10 endpoints · ~2 weeks' } },
      { id: 'production', label: { en: 'Production back-end' }, price: 550000, detail: { en: 'Auth, roles, background jobs, monitoring · 5–6 weeks' } },
    ],
    highlights: {
      en: [
        'Data modelling and database design',
        'Secure authentication and role-based access',
        'Payment, email and third-party API integrations',
        'Automated tests, logging and monitoring',
        'API documentation and deployment to your cloud account',
      ],
    },
    description: {
      en: [
        'The parts of your product users never see but always feel. We design back-ends that are secure, observable and straightforward to extend, and we document them so your team can take over.',
      ],
    },
  },

  // ---------------------------------------------------------------- content
  {
    id: 'ai-content-production',
    slug: 'ai-content-production',
    category: 'content',
    status: 'active',
    title: { en: 'AI Content Production' },
    subtitle: {
      en: 'Articles, social media posts and brand copy, produced with AI and edited by people to match your voice.',
    },
    coverLabel: { en: 'AI Content Production' },
    facts: { formats: ['docs'], contentLanguage: 'en' },
    options: [
      { id: 'starter', label: { en: 'Content starter' }, price: 29000, detail: { en: '8 articles (~1,200 words) · ~1 week' } },
      { id: 'social-month', label: { en: 'Social media month' }, price: 39000, detail: { en: '30 posts with captions + image briefs · ~1 week' } },
      { id: 'growth', label: { en: 'Content growth' }, price: 99000, detail: { en: '20 articles + 60 social posts · 3 weeks' } },
    ],
    highlights: {
      en: [
        'A brand-voice guide agreed before production starts',
        'SEO keyword research for articles',
        'AI-assisted drafting with human editing and fact-checking',
        'One round of revisions per piece',
        'Delivered as editable Google Docs or Word files',
      ],
    },
    description: {
      en: [
        'AI makes content fast; editing makes it good. We combine both, so you get a steady stream of on-brand material without the generic feel of unedited AI text.',
      ],
    },
  },
];
