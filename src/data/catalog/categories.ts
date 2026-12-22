import type { CategoryConfig } from './types.ts';

// Display order on /products, the home page and the nav follows the
// order of this array.
export const CATEGORIES: CategoryConfig[] = [
  {
    id: 'courses',
    kind: 'digital',
    icon: 'book',
    tone: 'blue',
    highlightsLabel: 'learn',
    chooseLabel: 'option',
    title: {
      en: 'Courses & E-books',
      tr: 'Kurslar ve E-kitaplar',
    },
    summary: {
      en: 'Self-paced training packages in PDF and e-book format, delivered by email.',
      tr: 'Kendi hızınızda ilerleyebileceğiniz, e-postayla teslim edilen PDF ve e-kitap eğitim paketleri.',
    },
  },
  {
    id: 'digital',
    kind: 'digital',
    icon: 'package',
    tone: 'purple',
    highlightsLabel: 'included',
    chooseLabel: 'option',
    title: {
      en: 'Prompt Packs & Templates',
      tr: 'Prompt Paketleri ve Şablonlar',
    },
    summary: {
      en: 'Ready-to-use AI prompt libraries and editable video templates.',
      tr: 'Kullanıma hazır AI prompt kütüphaneleri ve düzenlenebilir video şablonları.',
    },
  },
  {
    id: 'training',
    kind: 'service',
    icon: 'user',
    tone: 'green',
    highlightsLabel: 'included',
    chooseLabel: 'option',
    title: {
      en: 'One-on-One Training',
      tr: 'Birebir Eğitim',
    },
    summary: {
      en: 'Private online sessions with a practitioner, tailored to your goals.',
      tr: 'Hedeflerinize göre uyarlanan, bir uzmanla özel çevrim içi oturumlar.',
    },
  },
  {
    id: 'software',
    kind: 'service',
    icon: 'code',
    tone: 'blue',
    highlightsLabel: 'included',
    chooseLabel: 'package',
    title: {
      en: 'Software Development',
      tr: 'Yazılım Geliştirme',
    },
    summary: {
      en: 'Mobile apps, front-end and back-end development, delivered as fixed-scope packages.',
      tr: 'Sabit kapsamlı paketler hâlinde mobil uygulama, ön yüz ve arka yüz geliştirme.',
    },
  },
  {
    id: 'content',
    kind: 'service',
    icon: 'sparkles',
    tone: 'amber',
    highlightsLabel: 'included',
    chooseLabel: 'package',
    title: {
      en: 'AI Content Production',
      tr: 'AI İçerik Üretimi',
    },
    summary: {
      en: 'AI-assisted articles, social media posts and brand copy, edited by people.',
      tr: 'İnsanlar tarafından düzenlenen, AI destekli makaleler, sosyal medya gönderileri ve marka metinleri.',
    },
  },
  {
    // Video production is planned for a later release. Its products are
    // kept in config with `status: 'hidden'`, which also hides this
    // category. Set them to 'active' to launch.
    id: 'video',
    kind: 'service',
    icon: 'video',
    tone: 'purple',
    highlightsLabel: 'included',
    chooseLabel: 'option',
    title: {
      en: 'Video Production',
      tr: 'Video Prodüksiyon',
    },
    summary: {
      en: 'AI-powered videos, commercials, promotional videos and short films — from 5 seconds to 60 minutes.',
      tr: 'AI destekli videolar, reklam filmleri, tanıtım videoları ve kısa filmler — 5 saniyeden 60 dakikaya.',
    },
  },
];
