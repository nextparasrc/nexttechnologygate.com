// Home page copy (EN/TR). Values that depend on store rules come from
// COMMERCE so the page can never promise more than the shop does.

import { COMMERCE } from '../data/commerce.ts';
import type { Locale } from './index.ts';

const days = COMMERCE.serviceResponseBusinessDays;

export interface HomeStrings {
  title: string;
  description: string;
  meta: string;
  headline: string;
  headlineEmphasis: string;
  lede: string;
  primaryCta: string;
  secondaryCta: string;
  /** Always shown. */
  trust: string[];
  /** Shown only when card payments are live. */
  trustPayments: string;
  featuredMeta: string;
  featuredTitle: string;
  howMeta: string;
  how: { title: string; body: string }[];
  quote: string;
  quoteCite: string;
}

export const HOME_STRINGS: Record<Locale, HomeStrings> = {
  en: {
    title: 'Next Technology Gate · Software, training and digital products',
    description:
      'Next Technology Gate builds mobile and web software, teaches the skills behind it through courses and one-on-one training, and publishes practical AI toolkits.',
    meta: 'Software · Training · Digital products',
    headline: 'Learn the technology,',
    headlineEmphasis: 'or have us build it.',
    lede: 'Next Technology Gate is a technology company. We build mobile and web software for clients, teach the skills behind it through courses and one-on-one training, and publish practical AI toolkits. Every product and package is priced up front.',
    primaryCta: 'Browse products & services',
    secondaryCta: 'Talk to us',
    trust: ['Prices published up front', 'Digital products delivered by email', `Services scoped within ${days} business days`],
    trustPayments: 'Secure card payments with 3-D Secure',
    featuredMeta: 'Featured',
    featuredTitle: 'Popular right now',
    howMeta: 'How We Work',
    how: [
      {
        title: 'Clear scope, clear price.',
        body: `Every product and package is priced up front. For services, we confirm the scope and timeline in writing within ${days} business days, before any work starts — and refund in full if we can’t take a project on.`,
      },
      {
        title: 'Built by practitioners.',
        body: 'The people who write our courses are the people who build our clients’ software. What we teach is what we use every day, and what we build is documented so you can take it over.',
      },
      {
        title: 'Safe to order.',
        body: `Your email address is confirmed before anything is processed, digital products arrive by email, and questions get an answer within ${days} business days.`,
      },
    ],
    quote: 'We would rather ship work that respects the person using it than work that impresses the person building it.',
    quoteCite: 'Company principle',
  },
  tr: {
    title: 'Next Technology Gate · Yazılım, eğitim ve dijital ürünler',
    description:
      'Next Technology Gate mobil ve web yazılımları geliştirir, bunun arkasındaki becerileri kurslar ve birebir eğitimlerle öğretir ve pratik AI araç setleri yayımlar.',
    meta: 'Yazılım · Eğitim · Dijital ürünler',
    headline: 'Teknolojiyi öğrenin,',
    headlineEmphasis: 'ya da bizim için yapalım.',
    lede: 'Next Technology Gate bir teknoloji şirketidir. Müşterilerimiz için mobil ve web yazılımları geliştiriyor, bunun arkasındaki becerileri kurslar ve birebir eğitimlerle öğretiyor ve pratik AI araç setleri yayımlıyoruz. Her ürün ve paketin fiyatı baştan bellidir.',
    primaryCta: 'Ürün ve hizmetlere göz atın',
    secondaryCta: 'Bize ulaşın',
    trust: ['Fiyatlar baştan açık', 'Dijital ürünler e-postayla teslim edilir', `Hizmet kapsamı ${days} iş günü içinde onaylanır`],
    trustPayments: '3-D Secure ile güvenli kart ödemesi',
    featuredMeta: 'Öne Çıkanlar',
    featuredTitle: 'Şu an popüler',
    howMeta: 'Nasıl Çalışıyoruz',
    how: [
      {
        title: 'Net kapsam, net fiyat.',
        body: `Her ürün ve paketin fiyatı baştan bellidir. Hizmetlerde, herhangi bir çalışma başlamadan önce kapsamı ve takvimi ${days} iş günü içinde yazılı olarak onaylarız — bir projeyi üstlenemezsek ödemenin tamamını iade ederiz.`,
      },
      {
        title: 'İşi yapanlar tarafından.',
        body: 'Kurslarımızı yazanlar, müşterilerimizin yazılımlarını geliştirenlerle aynı kişilerdir. Öğrettiğimiz şey her gün kullandığımız şeydir; geliştirdiğimiz her şey devralabilmeniz için belgelenir.',
      },
      {
        title: 'Güvenle sipariş verin.',
        body: `E-posta adresiniz herhangi bir işlemden önce doğrulanır, dijital ürünler e-postayla ulaşır ve sorularınız ${days} iş günü içinde yanıtlanır.`,
      },
    ],
    quote: 'Onu yapan kişiyi etkileyen işler yerine, onu kullanan kişiye saygı gösteren işler üretmeyi tercih ederiz.',
    quoteCite: 'Şirket İlkesi',
  },
};
