// UI strings for the shop (catalogue, product pages, cart, checkout).
// Product copy lives in src/data/catalog; this file is only the chrome
// around it. Values that depend on store rules are functions of COMMERCE
// so the copy can never disagree with the config.

import { COMMERCE } from '../data/commerce.ts';
import type { DeliveryFormat, Level, ProductKind } from '../data/catalog/index.ts';
import type { Locale } from './index.ts';
import type { Plural } from './plural.ts';

const days = COMMERCE.serviceResponseBusinessDays;
const linkDays = COMMERCE.downloadLinkTtlDays;
const verifyHours = COMMERCE.verificationLinkTtlHours;
const unpaidHours = COMMERCE.unpaidOrderTtlHours;

export interface ShopStrings {
  catalogue: {
    title: string;
    meta: string;
    headline: string;
    headlineEmphasis: string;
    lede: string;
    kindLabel: Record<ProductKind, string>;
    sectionNote: Record<ProductKind, string>;
    metaDescription: string;
  };
  footer: {
    salesTerms: string;
  };
  home: {
    meta: string;
    headline: string;
    lede: string;
    browseAll: string;
    count: (n: number, kind: ProductKind) => string;
  };
  nav: {
    cart: string;
    cartWithCount: Plural;
    viewAll: string;
    productsLink: string;
  };
  product: {
    breadcrumbRoot: string;
    from: string;
    oneTime: string;
    addToCart: string;
    added: string;
    inCart: string;
    viewCart: string;
    buyNow: string;
    choose: Record<'option' | 'package', string>;
    quantity: string;
    maxReached: (n: number) => string;
    chooseOption: string;
    learn: string;
    included: string;
    curriculum: string;
    curriculumSummary: (modules: number, lessons: number) => string;
    lessons: (n: number) => string;
    requirements: string;
    description: string;
    audience: string;
    howItWorks: string;
    howItWorksSteps: string[];
    deliveryTerms: string;
    facts: { level: string; format: string; length: string; language: string };
    pages: (n: number) => string;
    levels: Record<Level, string>;
    formats: Record<DeliveryFormat, string>;
    languages: Record<Locale, string>;
    assurance: Record<ProductKind, string[]>;
    noscript: string;
  };
  cart: {
    title: string;
    meta: string;
    items: Plural;
    empty: string;
    emptyCta: string;
    continue: string;
    remove: string;
    oneCopy: string;
    subtotal: string;
    taxes: string;
    taxesNote: string;
    total: string;
    checkout: string;
    decrease: string;
    increase: string;
    pruned: string;
  };
  confirm: {
    title: string;
    meta: string;
    headline: string;
    body: string;
    button: string;
    working: string;
    successMeta: string;
    successTitle: string;
    successBody: string;
    reference: string;
    expiredTitle: string;
    expiredBody: string;
    invalidTitle: string;
    invalidBody: string;
    restart: string;
    rateLimited: string;
    error: (email: string) => string;
    noscript: string;
    redirecting: string;
    paidTitle: string;
    paidBody: string;
  };
  complete: {
    title: string;
    successMeta: string;
    successTitle: string;
    successBody: string;
    reference: string;
    cancelledMeta: string;
    cancelledTitle: string;
    cancelledBody: string;
    backToProducts: string;
  };
  download: {
    title: string;
    meta: string;
    headline: string;
    body: string;
    button: string;
    working: string;
    started: string;
    remaining: Plural;
    expiredTitle: string;
    expiredBody: string;
    usedUpTitle: string;
    usedUpBody: string;
    unavailableTitle: string;
    unavailableBody: string;
    invalidTitle: string;
    invalidBody: string;
    resend: string;
    resending: string;
    resent: string;
    tooSoon: string;
    limit: string;
    rateLimited: string;
    error: (email: string) => string;
    noscript: string;
  };
  checkout: {
    title: string;
    meta: string;
    headline: string;
    enquiryNoticeTitle: string;
    enquiryNotice: string;
    closedTitle: string;
    closedBody: string;
    fields: {
      countryPlaceholder: string;
      name: string;
      email: string;
      emailHint: string;
      emailConfirm: string;
      country: string;
      company: string;
      notes: string;
      notesPlaceholder: string;
    };
    optional: string;
    submit: Record<'enquiry' | 'live', string>;
    submitting: string;
    summary: string;
    summaryDigital: string;
    summaryService: string;
    errors: {
      required: string;
      invalid: string;
      email: string;
      emailMismatch: string;
      consent: string;
      priceChanged: string;
      stale: string;
      reload: string;
      rateLimited: string;
      unavailable: string;
      generic: (email: string) => string;
    };
    sent: {
      meta: string;
      title: string;
      body: (email: string) => string;
      reference: string;
      total: string;
      spam: string;
    };
  };
}

export const SHOP_STRINGS: Record<Locale, ShopStrings> = {
  en: {
    catalogue: {
      title: 'Products & Services · Next Technology Gate',
      meta: 'Products & Services',
      headline: 'Everything we offer,',
      headlineEmphasis: 'priced up front.',
      lede: `Digital products are delivered by email as PDF, e-book or ZIP files. For services, we confirm scope and timeline by email within ${days} business days of your order.`,
      kindLabel: { digital: 'Digital', service: 'Service' },
      sectionNote: {
        digital: 'Delivered by email',
        service: `Scope confirmed within ${days} business days`,
      },
      metaDescription:
        'Courses, e-books, prompt packs, one-on-one training, software development and AI content production from Next Technology Gate.',
    },
    footer: { salesTerms: 'Sales Terms' },
    home: {
      meta: 'Products & Services',
      headline: 'Learn it, or have us build it.',
      lede: 'Self-paced courses and digital toolkits, private training, fixed-scope software development and AI content production, all available to order online.',
      browseAll: 'Browse all products',
      count: (n, kind) =>
        kind === 'digital' ? `${n} ${n === 1 ? 'product' : 'products'}` : `${n} ${n === 1 ? 'service' : 'services'}`,
    },
    nav: {
      cart: 'Cart',
      cartWithCount: { one: 'Cart, {n} item', other: 'Cart, {n} items' },
      viewAll: 'View all products & services',
      productsLink: 'Products & Services',
    },
    product: {
      breadcrumbRoot: 'Products',
      from: 'From',
      oneTime: `One-time purchase · ${COMMERCE.currency}`,
      addToCart: 'Add to cart',
      added: 'Added to cart',
      inCart: 'In cart',
      viewCart: 'View cart',
      buyNow: 'Buy now',
      choose: { option: 'Choose an option', package: 'Choose a package' },
      quantity: 'Quantity',
      maxReached: (n) => `You can order up to ${n} of this item.`,
      chooseOption: 'Choose option',
      learn: 'What you’ll learn',
      included: 'What’s included',
      curriculum: 'Course content',
      curriculumSummary: (m, l) => `${m} modules · ${l} lessons`,
      lessons: (n) => `${n} ${n === 1 ? 'lesson' : 'lessons'}`,
      requirements: 'Requirements',
      description: 'Description',
      audience: 'Who this is for',
      howItWorks: 'How it works',
      howItWorksSteps: [
        'Place your order and tell us about your project',
        `We confirm scope and timeline by email within ${days} business days`,
        'Work begins once you approve the scope',
        'Delivery, review and handover',
      ],
      deliveryTerms: 'Delivery & refunds',
      facts: { level: 'Level', format: 'Format', length: 'Length', language: 'Language' },
      pages: (n) => `~${n} pages`,
      levels: { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', all: 'All levels' },
      formats: {
        pdf: 'PDF',
        epub: 'EPUB',
        zip: 'ZIP',
        code: 'Code (ZIP)',
        mp4: 'MP4',
        templates: 'Editable templates',
        live: 'Live online',
        source: 'Source code',
        docs: 'Google Docs / Word',
      },
      languages: { en: 'English', tr: 'Turkish' },
      assurance: {
        digital: [
          'Delivered to your email after payment',
          `Download links stay valid for ${linkDays} days`,
          'Keep the files forever',
        ],
        service: [
          `Scope confirmed by email within ${days} business days`,
          'Work starts only after you approve the scope',
          'Full refund if we can’t take the project on',
        ],
      },
      noscript: 'Ordering needs JavaScript. Please enable it, or email us to order.',
    },
    cart: {
      title: 'Cart · Next Technology Gate',
      meta: 'Your Cart',
      items: { one: '{n} item', other: '{n} items' },
      empty: 'Your cart is empty.',
      emptyCta: 'Browse products',
      continue: '← Continue browsing',
      remove: 'Remove',
      oneCopy: '1 copy',
      subtotal: 'Subtotal',
      taxes: 'Taxes',
      taxesNote: 'Confirmed before payment',
      total: 'Total',
      checkout: 'Proceed to checkout',
      decrease: 'Decrease quantity',
      increase: 'Increase quantity',
      pruned: 'Some items are no longer available and were removed from your cart.',
    },
    confirm: {
      title: 'Confirm your email · Next Technology Gate',
      meta: 'One last step',
      headline: 'Confirm your email',
      body: 'Press the button below to confirm your email address and send your order.',
      button: 'Confirm my email',
      working: 'Confirming…',
      successMeta: 'Confirmed',
      successTitle: 'Order request received',
      successBody: `Thank you. Your email is confirmed and we’ve sent you a copy of your order. We’ll reply within ${days} business days to confirm it and arrange payment. Nothing has been charged.`,
      reference: 'Order reference',
      expiredTitle: 'This link has expired',
      expiredBody: `Confirmation links are valid for ${verifyHours} hours. Please place your order again; your cart is still saved in the browser you used.`,
      invalidTitle: 'This link isn’t valid',
      invalidBody: 'It may have been copied incompletely or replaced by a newer link. Please use the most recent email we sent, or place your order again.',
      restart: 'Go to cart',
      rateLimited: 'Too many attempts. Please wait a few minutes and try again.',
      error: (email) => `Something went wrong. Please try again, or email ${email}.`,
      noscript: 'Confirming your email needs JavaScript. Please enable it and reload this page.',
      redirecting: 'Taking you to secure payment…',
      paidTitle: 'This order is already paid',
      paidBody: 'Thank you. Your receipt and any digital files were emailed to you. If something is missing, reply to that email.',
    },
    complete: {
      title: 'Order complete · Next Technology Gate',
      successMeta: 'Payment received',
      successTitle: 'Thank you.',
      successBody: `Your receipt and any digital files are on their way to your inbox, usually within a minute. For services, we’ll email you within ${days} business days to confirm the scope.`,
      reference: 'Order reference',
      cancelledMeta: 'Payment not completed',
      cancelledTitle: 'Your order is saved',
      cancelledBody: `Nothing was charged. To pay, use the “Confirm my email” link in the email we sent you. It works for the next ${unpaidHours} hours.`,
      backToProducts: 'Back to products',
    },
    download: {
      title: 'Download · Next Technology Gate',
      meta: 'Your purchase',
      headline: 'Your download is ready',
      body: 'Press the button to download your file.',
      button: 'Download',
      working: 'Preparing…',
      started: 'Your download has started.',
      remaining: { one: '{n} download left on this link.', other: '{n} downloads left on this link.' },
      expiredTitle: 'This link has expired',
      expiredBody: `Download links are valid for ${linkDays} days. We can email fresh links to the address on your order.`,
      usedUpTitle: 'This link has been used up',
      usedUpBody: `Each link allows ${COMMERCE.downloadLinkMaxUses} downloads. We can email fresh links to the address on your order.`,
      unavailableTitle: 'This download is no longer available',
      unavailableBody: 'This order has been refunded or is not yet complete. Please contact us if you think this is a mistake.',
      invalidTitle: 'This link isn’t valid',
      invalidBody: 'It may have been copied incompletely. Please use the link from your email.',
      resend: 'Email me new links',
      resending: 'Sending…',
      resent: 'Done. New links are on their way to {email}.',
      tooSoon: 'We sent links recently. Please check your inbox (and spam folder), or try again in a few minutes.',
      limit: 'We can’t send more links automatically. Please contact us and we’ll help.',
      rateLimited: 'Too many attempts. Please wait a few minutes and try again.',
      error: (email) => `Something went wrong. Please try again, or email ${email}.`,
      noscript: 'Downloading needs JavaScript. Please enable it and reload this page.',
    },
    checkout: {
      title: 'Checkout · Next Technology Gate',
      meta: 'Checkout',
      headline: 'Your details',
      enquiryNoticeTitle: 'Online payment opens soon.',
      enquiryNotice: `For now, your order is saved as a request. We’ll email you within ${days} business days to confirm it and arrange payment. Nothing is charged today.`,
      closedTitle: 'Checkout is not open yet.',
      closedBody: 'You can keep items in your cart. To order now, email us with the products you need.',
      fields: {
        countryPlaceholder: 'Select your country',
        name: 'Full name',
        email: 'Email',
        emailHint: 'Your order and products are delivered to this address.',
        emailConfirm: 'Confirm email',
        country: 'Country',
        company: 'Company',
        notes: 'Project notes',
        notesPlaceholder: 'Your brief, links, preferred dates…',
      },
      optional: 'optional',
      submit: { enquiry: 'Place order request', live: 'Verify email & continue to payment' },
      submitting: 'Sending…',
      summary: 'Order summary',
      summaryDigital: 'Digital items: emailed after payment.',
      summaryService: `Services: scope confirmed within ${days} business days.`,
      errors: {
        required: 'Please fill in this field.',
        invalid: 'Please check this field.',
        email: 'That email address doesn’t look right.',
        emailMismatch: 'The two email addresses don’t match.',
        consent: 'Please tick this box to continue.',
        priceChanged: 'Prices have changed since this page was loaded. Please reload to see the current total.',
        stale: 'This page is out of date. Please reload it and try again.',
        reload: 'Reload',
        rateLimited: 'Too many attempts. Please wait a few minutes and try again.',
        unavailable: 'Some items in your cart are no longer available. Please review your cart.',
        generic: (email) => `Something went wrong and your order was not sent. Please try again, or email ${email}.`,
      },
      sent: {
        meta: 'One more step',
        title: 'Check your inbox',
        body: (email) =>
          `We sent a confirmation link to ${email}. Open it to verify your email address and complete your order. The link expires in ${verifyHours} hours.`,
        reference: 'Order reference',
        total: 'Total',
        spam: 'Nothing arrived after a few minutes? Check your spam folder.',
      },
    },
  },

  tr: {
    catalogue: {
      title: 'Ürünler ve Hizmetler · Next Technology Gate',
      meta: 'Ürünler ve Hizmetler',
      headline: 'Sunduğumuz her şey,',
      headlineEmphasis: 'fiyatlarıyla birlikte.',
      lede: `Dijital ürünler PDF, e-kitap veya ZIP dosyası olarak e-postayla teslim edilir. Hizmetlerde kapsam ve takvimi siparişinizden sonraki ${days} iş günü içinde e-postayla onaylarız.`,
      kindLabel: { digital: 'Dijital', service: 'Hizmet' },
      sectionNote: {
        digital: 'E-postayla teslim edilir',
        service: `Kapsam ${days} iş günü içinde onaylanır`,
      },
      metaDescription:
        'Next Technology Gate’ten kurslar, e-kitaplar, prompt paketleri, birebir eğitim, yazılım geliştirme ve AI içerik üretimi.',
    },
    footer: { salesTerms: 'Satış Koşulları' },
    home: {
      meta: 'Ürünler ve Hizmetler',
      headline: 'Öğrenin ya da bizim için yapalım.',
      lede: 'Kendi hızınızda ilerleyebileceğiniz kurslar ve dijital araçlar, birebir eğitim, sabit kapsamlı yazılım geliştirme ve AI içerik üretimi; hepsi çevrim içi sipariş edilebilir.',
      browseAll: 'Tüm ürünlere göz atın',
      count: (n, kind) => (kind === 'digital' ? `${n} ürün` : `${n} hizmet`),
    },
    nav: {
      cart: 'Sepet',
      cartWithCount: { one: 'Sepet, {n} ürün', other: 'Sepet, {n} ürün' },
      viewAll: 'Tüm ürün ve hizmetleri gör',
      productsLink: 'Ürünler ve Hizmetler',
    },
    product: {
      breadcrumbRoot: 'Ürünler',
      from: 'Başlangıç',
      oneTime: `Tek seferlik satın alma · ${COMMERCE.currency}`,
      addToCart: 'Sepete ekle',
      added: 'Sepete eklendi',
      inCart: 'Sepette',
      viewCart: 'Sepeti görüntüle',
      buyNow: 'Hemen satın al',
      choose: { option: 'Bir seçenek belirleyin', package: 'Bir paket seçin' },
      quantity: 'Adet',
      maxReached: (n) => `Bu üründen en fazla ${n} adet sipariş edebilirsiniz.`,
      chooseOption: 'Seçenek belirle',
      learn: 'Neler öğreneceksiniz',
      included: 'Neler dahil',
      curriculum: 'Kurs içeriği',
      curriculumSummary: (m, l) => `${m} modül · ${l} ders`,
      lessons: (n) => `${n} ders`,
      requirements: 'Gereksinimler',
      description: 'Açıklama',
      audience: 'Kimler için',
      howItWorks: 'Nasıl çalışır',
      howItWorksSteps: [
        'Siparişinizi verin ve projenizi anlatın',
        `Kapsam ve takvimi ${days} iş günü içinde e-postayla onaylarız`,
        'Kapsamı onayladığınızda çalışma başlar',
        'Teslimat, inceleme ve devir',
      ],
      deliveryTerms: 'Teslimat ve iadeler',
      facts: { level: 'Seviye', format: 'Format', length: 'Uzunluk', language: 'Dil' },
      pages: (n) => `~${n} sayfa`,
      levels: { beginner: 'Başlangıç', intermediate: 'Orta', advanced: 'İleri', all: 'Tüm seviyeler' },
      formats: {
        pdf: 'PDF',
        epub: 'EPUB',
        zip: 'ZIP',
        code: 'Kod (ZIP)',
        mp4: 'MP4',
        templates: 'Düzenlenebilir şablonlar',
        live: 'Canlı çevrim içi',
        source: 'Kaynak kod',
        docs: 'Google Docs / Word',
      },
      languages: { en: 'İngilizce', tr: 'Türkçe' },
      assurance: {
        digital: [
          'Ödemeden sonra e-postanıza teslim edilir',
          `İndirme bağlantıları ${linkDays} gün geçerlidir`,
          'Dosyalar süresiz olarak sizindir',
        ],
        service: [
          `Kapsam ${days} iş günü içinde e-postayla onaylanır`,
          'Çalışma yalnızca kapsamı onaylamanızdan sonra başlar',
          'Projeyi üstlenemezsek tam iade',
        ],
      },
      noscript: 'Sipariş vermek için JavaScript gerekir. Lütfen etkinleştirin veya sipariş için bize e-posta gönderin.',
    },
    cart: {
      title: 'Sepet · Next Technology Gate',
      meta: 'Sepetiniz',
      items: { one: '{n} ürün', other: '{n} ürün' },
      empty: 'Sepetiniz boş.',
      emptyCta: 'Ürünlere göz atın',
      continue: '← Alışverişe devam et',
      remove: 'Kaldır',
      oneCopy: '1 kopya',
      subtotal: 'Ara toplam',
      taxes: 'Vergiler',
      taxesNote: 'Ödemeden önce onaylanır',
      total: 'Toplam',
      checkout: 'Ödeme adımına geç',
      decrease: 'Adedi azalt',
      increase: 'Adedi artır',
      pruned: 'Bazı ürünler artık mevcut değil ve sepetinizden kaldırıldı.',
    },
    confirm: {
      title: 'E-postanızı doğrulayın · Next Technology Gate',
      meta: 'Son adım',
      headline: 'E-postanızı doğrulayın',
      body: 'E-posta adresinizi doğrulamak ve siparişinizi göndermek için aşağıdaki düğmeye basın.',
      button: 'E-postamı doğrula',
      working: 'Doğrulanıyor…',
      successMeta: 'Doğrulandı',
      successTitle: 'Sipariş talebiniz alındı',
      successBody: `Teşekkürler. E-postanız doğrulandı ve siparişinizin bir kopyasını size gönderdik. Siparişinizi onaylamak ve ödemeyi ayarlamak için ${days} iş günü içinde size dönüş yapacağız. Herhangi bir ücret alınmadı.`,
      reference: 'Sipariş numarası',
      expiredTitle: 'Bu bağlantının süresi doldu',
      expiredBody: `Doğrulama bağlantıları ${verifyHours} saat geçerlidir. Lütfen siparişinizi yeniden verin; sepetiniz kullandığınız tarayıcıda kayıtlı.`,
      invalidTitle: 'Bu bağlantı geçerli değil',
      invalidBody: 'Eksik kopyalanmış veya daha yeni bir bağlantıyla değiştirilmiş olabilir. Lütfen gönderdiğimiz en son e-postayı kullanın veya siparişinizi yeniden verin.',
      restart: 'Sepete git',
      rateLimited: 'Çok fazla deneme yapıldı. Lütfen birkaç dakika bekleyip tekrar deneyin.',
      error: (email) => `Bir sorun oluştu. Lütfen tekrar deneyin veya ${email} adresine e-posta gönderin.`,
      noscript: 'E-postanızı doğrulamak için JavaScript gerekir. Lütfen etkinleştirip sayfayı yenileyin.',
      redirecting: 'Güvenli ödeme sayfasına yönlendiriliyorsunuz…',
      paidTitle: 'Bu siparişin ödemesi zaten yapıldı',
      paidBody: 'Teşekkürler. Makbuzunuz ve dijital dosyalarınız e-postanıza gönderildi. Eksik bir şey varsa o e-postayı yanıtlayın.',
    },
    complete: {
      title: 'Sipariş tamamlandı · Next Technology Gate',
      successMeta: 'Ödeme alındı',
      successTitle: 'Teşekkürler.',
      successBody: `Makbuzunuz ve dijital dosyalarınız genellikle bir dakika içinde e-postanıza ulaşır. Hizmetlerde kapsamı onaylamak için ${days} iş günü içinde size e-posta göndeririz.`,
      reference: 'Sipariş numarası',
      cancelledMeta: 'Ödeme tamamlanmadı',
      cancelledTitle: 'Siparişiniz kayıtlı',
      cancelledBody: `Herhangi bir ücret alınmadı. Ödeme yapmak için size gönderdiğimiz e-postadaki “E-postamı doğrula” bağlantısını kullanın. Bağlantı ${unpaidHours} saat boyunca çalışır.`,
      backToProducts: 'Ürünlere dön',
    },
    download: {
      title: 'İndirme · Next Technology Gate',
      meta: 'Satın aldığınız ürün',
      headline: 'İndirmeniz hazır',
      body: 'Dosyanızı indirmek için düğmeye basın.',
      button: 'İndir',
      working: 'Hazırlanıyor…',
      started: 'İndirmeniz başladı.',
      remaining: { one: 'Bu bağlantıda {n} indirme hakkı kaldı.', other: 'Bu bağlantıda {n} indirme hakkı kaldı.' },
      expiredTitle: 'Bu bağlantının süresi doldu',
      expiredBody: `İndirme bağlantıları ${linkDays} gün geçerlidir. Siparişinizdeki adrese yeni bağlantılar gönderebiliriz.`,
      usedUpTitle: 'Bu bağlantının indirme hakkı doldu',
      usedUpBody: `Her bağlantı ${COMMERCE.downloadLinkMaxUses} indirme hakkı verir. Siparişinizdeki adrese yeni bağlantılar gönderebiliriz.`,
      unavailableTitle: 'Bu indirme artık mevcut değil',
      unavailableBody: 'Bu sipariş iade edildi veya henüz tamamlanmadı. Bir hata olduğunu düşünüyorsanız lütfen bize ulaşın.',
      invalidTitle: 'Bu bağlantı geçerli değil',
      invalidBody: 'Eksik kopyalanmış olabilir. Lütfen e-postanızdaki bağlantıyı kullanın.',
      resend: 'Bana yeni bağlantılar gönder',
      resending: 'Gönderiliyor…',
      resent: 'Tamam. Yeni bağlantılar {email} adresine gönderiliyor.',
      tooSoon: 'Kısa süre önce bağlantı gönderdik. Lütfen gelen kutunuzu (ve spam klasörünü) kontrol edin veya birkaç dakika sonra tekrar deneyin.',
      limit: 'Otomatik olarak daha fazla bağlantı gönderemiyoruz. Lütfen bize ulaşın, yardımcı olalım.',
      rateLimited: 'Çok fazla deneme yapıldı. Lütfen birkaç dakika bekleyip tekrar deneyin.',
      error: (email) => `Bir sorun oluştu. Lütfen tekrar deneyin veya ${email} adresine e-posta gönderin.`,
      noscript: 'İndirmek için JavaScript gerekir. Lütfen etkinleştirip sayfayı yenileyin.',
    },
    checkout: {
      title: 'Ödeme · Next Technology Gate',
      meta: 'Ödeme',
      headline: 'Bilgileriniz',
      enquiryNoticeTitle: 'Çevrim içi ödeme yakında açılıyor.',
      enquiryNotice: `Şimdilik siparişiniz talep olarak kaydedilir. Onaylamak ve ödemeyi ayarlamak için ${days} iş günü içinde size e-posta göndeririz. Bugün herhangi bir ücret alınmaz.`,
      closedTitle: 'Ödeme henüz açık değil.',
      closedBody: 'Ürünleri sepetinizde tutabilirsiniz. Şimdi sipariş vermek için ihtiyacınız olan ürünleri bize e-postayla iletin.',
      fields: {
        countryPlaceholder: 'Ülkenizi seçin',
        name: 'Ad soyad',
        email: 'E-posta',
        emailHint: 'Siparişiniz ve ürünleriniz bu adrese teslim edilir.',
        emailConfirm: 'E-postayı doğrulayın',
        country: 'Ülke',
        company: 'Şirket',
        notes: 'Proje notları',
        notesPlaceholder: 'Brif, bağlantılar, tercih ettiğiniz tarihler…',
      },
      optional: 'isteğe bağlı',
      submit: { enquiry: 'Sipariş talebi gönder', live: 'E-postayı doğrula ve ödemeye geç' },
      submitting: 'Gönderiliyor…',
      summary: 'Sipariş özeti',
      summaryDigital: 'Dijital ürünler: ödemeden sonra e-postayla gönderilir.',
      summaryService: `Hizmetler: kapsam ${days} iş günü içinde onaylanır.`,
      errors: {
        required: 'Lütfen bu alanı doldurun.',
        invalid: 'Lütfen bu alanı kontrol edin.',
        email: 'Bu e-posta adresi doğru görünmüyor.',
        emailMismatch: 'İki e-posta adresi eşleşmiyor.',
        consent: 'Devam etmek için lütfen bu kutuyu işaretleyin.',
        priceChanged: 'Sayfa yüklendikten sonra fiyatlar değişti. Güncel toplamı görmek için lütfen sayfayı yenileyin.',
        stale: 'Bu sayfa güncel değil. Lütfen sayfayı yenileyip tekrar deneyin.',
        reload: 'Yenile',
        rateLimited: 'Çok fazla deneme yapıldı. Lütfen birkaç dakika bekleyip tekrar deneyin.',
        unavailable: 'Sepetinizdeki bazı ürünler artık mevcut değil. Lütfen sepetinizi kontrol edin.',
        generic: (email) => `Bir sorun oluştu ve siparişiniz gönderilmedi. Lütfen tekrar deneyin veya ${email} adresine e-posta gönderin.`,
      },
      sent: {
        meta: 'Son bir adım',
        title: 'Gelen kutunuzu kontrol edin',
        body: (email) =>
          `${email} adresine bir doğrulama bağlantısı gönderdik. E-posta adresinizi doğrulamak ve siparişinizi tamamlamak için bağlantıyı açın. Bağlantı ${verifyHours} saat geçerlidir.`,
        reference: 'Sipariş numarası',
        total: 'Toplam',
        spam: 'Birkaç dakika içinde bir şey gelmedi mi? Spam klasörünüzü kontrol edin.',
      },
    },
  },
};
