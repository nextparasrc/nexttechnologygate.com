import type { Locale } from '../../i18n';
import type { IconName } from '../../components/icon-types';

/**
 * A value per site locale. English is required; other locales are
 * optional and fall back to English (see `text()` in src/lib/catalog.ts),
 * so product copy can ship in English and be translated later.
 */
export type Localized<T = string> = { en: T } & Partial<Record<Exclude<Locale, 'en'>, T>>;

/**
 * `digital` — a file the customer receives by email (PDF, EPUB, ZIP).
 *             One copy per order; the cancellation-waiver consent applies.
 * `service` — work we carry out after purchase (development, video,
 *             training). Quantity is allowed; scope is confirmed by email.
 */
export type ProductKind = 'digital' | 'service';

export type Tone = 'blue' | 'green' | 'purple' | 'amber';

export type CategoryId = 'courses' | 'digital' | 'training' | 'software' | 'content' | 'video';

/** Which heading the product's highlight list sits under. */
export type HighlightsLabel = 'learn' | 'included';

export type Level = 'beginner' | 'intermediate' | 'advanced' | 'all';

export type DeliveryFormat =
  | 'pdf'
  | 'epub'
  | 'zip'
  | 'code'
  | 'mp4'
  | 'templates'
  | 'live'
  | 'source'
  | 'docs';

/**
 * A category is shown only while it has at least one `active` product,
 * so hiding every product in a category hides the category too (nav,
 * home page, /products). No separate category switch to keep in sync.
 */
export interface CategoryConfig {
  id: CategoryId;
  kind: ProductKind;
  icon: IconName;
  tone: Tone;
  highlightsLabel: HighlightsLabel;
  /** Heading above a product's options: "Choose an option" / "Choose a package". */
  chooseLabel: 'option' | 'package';
  title: Localized;
  summary: Localized;
}

/** A file delivered for a digital product. */
export interface Deliverable {
  /** Stable key, unique within the product. Recorded with each download. */
  key: string;
  label: Localized;
  /**
   * Path relative to the server's DELIVERABLES_DIR (never served by
   * nginx; streamed by the download API after checks).
   */
  file: string;
}

export interface ProductOption {
  /** Stable — stored in customers' carts. Never rename once live. */
  id: string;
  label: Localized;
  /** Integer minor units of COMMERCE.currency (cents for USD). */
  price: number;
  /** One-line clarification, e.g. turnaround or what the tier adds. */
  detail?: Localized;
}

export interface CurriculumModule {
  title: Localized;
  lessons: number;
}

export interface ProductFacts {
  level?: Level;
  formats?: DeliveryFormat[];
  /** Approximate page count for e-books. */
  pages?: number;
  /** Language the deliverable itself is written / recorded in. */
  contentLanguage?: Locale;
}

export interface ProductConfig {
  /** Stable — stored in customers' carts. Never rename once live. */
  id: string;
  /** URL segment under /products/. */
  slug: string;
  category: CategoryId;
  /** `hidden` keeps a product in config without building its page. */
  status: 'active' | 'hidden';
  /** Shown in "Popular right now" on the home page. */
  featured?: boolean;
  title: Localized;
  subtitle: Localized;
  /** Short label printed on the generated cover art. */
  coverLabel: Localized;
  facts: ProductFacts;
  /** At least one. A single option renders as a fixed price. */
  options: ProductOption[];
  /**
   * Most units of one option per order. Digital products are always 1.
   * Services default to COMMERCE.maxLineQuantity; set 1 for scoped
   * projects where buying several is almost certainly a mistake.
   */
  maxQuantity?: number;
  /** Digital products only: the files the customer receives. */
  deliverables?: Deliverable[];
  highlights: Localized<string[]>;
  curriculum?: CurriculumModule[];
  requirements?: Localized<string[]>;
  audience?: Localized<string[]>;
  description: Localized<string[]>;
}
