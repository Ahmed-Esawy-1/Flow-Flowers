import firebaseConfig from '../../../firebase-applet-config.json';
import { stripRichFormatting } from '../../components/common/RichDescriptionView';
import type {
  BouquetPackage,
  Category,
  Governorate,
  InternalOffer,
  Product,
  Review,
  SiteSettings,
  StoreColor,
} from '../../types';

const DEFAULT_SEO_LOGO = '/images/flow-logo.webp';
const DEFAULT_HERO_EYEBROW = 'اتيليه Flow لبوكيهات الزفاف والزهور الطبيعية';
const DEFAULT_HERO_TITLE = 'بوكيه زفافك بتفاصيل تليق بليلة العمر';
const DEFAULT_HERO_DESCRIPTION =
  'تنسيقات طبيعية مختارة بعناية من أجود الورود الموسمية، مصممة بذوق هادئ لتكمل إطلالتك في الزفاف والخطوبة والمناسبات الخاصة، مع توصيل لجميع المحافظات.';

export interface InitialStoreCatalog {
  products: Product[];
  categories: Category[];
  colors: StoreColor[];
  packages: BouquetPackage[];
  governorates: Governorate[];
  internalOffers: InternalOffer[];
  reviews: Review[];
  settings: SiteSettings;
}

export const DEFAULT_SERVER_SITE_SETTINGS: SiteSettings = {
  siteName: 'Flow',
  logoUrl: DEFAULT_SEO_LOGO,
  whatsappNumber: '201000000000',
  seoTitle: 'Flow — متجر بوكيهات الزفاف والورود الفاخرة',
  seoDescription:
    'اكتشف تشكيلة Flow الفاخرة من بوكيهات الزفاف والخطوبة والورود الطبيعية والمجففة مع توصيل سريع لجميع محافظات مصر والدفع عند الاستلام.',
  seoKeywords:
    'Flow, بوكيه زفاف, مسكة عروسة, بوكيه ورد, ورد طبيعي, هدايا زهور, توصيل ورد مصر',
  ogImageUrl: DEFAULT_SEO_LOGO,
  heroEyebrow: DEFAULT_HERO_EYEBROW,
  heroTitle: DEFAULT_HERO_TITLE,
  heroDescription: DEFAULT_HERO_DESCRIPTION,
};

export function getSiteUrl(): string {
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : '';
  const vercelUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '';

  const raw =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    vercelProd ||
    vercelUrl ||
    'http://localhost:3000';

  const cleaned = raw.trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(cleaned) ? cleaned : 'http://localhost:3000';
}

export function buildAbsoluteAssetUrl(assetUrl?: string, siteUrl?: string): string {
  const base = siteUrl || getSiteUrl();
  const clean = (assetUrl || '').trim();
  if (!clean) return `${base}${DEFAULT_SEO_LOGO}`;
  if (/^https?:\/\//i.test(clean)) return clean;
  if (clean.startsWith('/')) return `${base}${clean}`;
  return `${base}/${clean}`;
}

export function toPlainMetaDescription(raw: string, maxLength = 158): string {
  const plain = stripRichFormatting(raw).replace(/\s+/g, ' ').trim();
  if (!plain) return DEFAULT_SERVER_SITE_SETTINGS.seoDescription;
  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 1).trimEnd()}…`;
}

interface FirestoreRestValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
  nullValue?: null;
  arrayValue?: { values?: FirestoreRestValue[] };
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
}

interface FirestoreRestDocument {
  name: string;
  fields?: Record<string, FirestoreRestValue>;
  updateTime?: string;
}

function parseRestValue(val?: FirestoreRestValue): unknown {
  if (!val) return undefined;
  if (val.stringValue !== undefined) return val.stringValue;
  if (val.integerValue !== undefined) return Number(val.integerValue);
  if (val.doubleValue !== undefined) return Number(val.doubleValue);
  if (val.booleanValue !== undefined) return Boolean(val.booleanValue);
  if (val.timestampValue !== undefined) return val.timestampValue;
  if ('nullValue' in val) return null;
  if (val.arrayValue) {
    return (val.arrayValue.values || []).map((entry) => parseRestValue(entry));
  }
  if (val.mapValue) {
    const obj: Record<string, unknown> = {};
    const fields = val.mapValue.fields || {};
    for (const key of Object.keys(fields)) {
      obj[key] = parseRestValue(fields[key]);
    }
    return obj;
  }
  return undefined;
}

function parseRestDoc<T>(docData: FirestoreRestDocument): T & { _docUpdateTime?: string } {
  const out: Record<string, unknown> = {};
  const fields = docData.fields || {};
  for (const key of Object.keys(fields)) {
    out[key] = parseRestValue(fields[key]);
  }
  const docId = docData.name.split('/').pop() || '';
  if (!out.id && docId) out.id = docId;
  if (docData.updateTime) out._docUpdateTime = docData.updateTime;
  return out as T & { _docUpdateTime?: string };
}

function stripInternalDocMeta<T extends { _docUpdateTime?: string }>(item: T): Omit<T, '_docUpdateTime'> {
  const { _docUpdateTime: _ignored, ...rest } = item;
  return rest;
}

function isLegacyLocalImageServer(url?: string): boolean {
  if (!url) return true;
  return (
    url === '/images/flow-logo.jpg' ||
    url.startsWith('/src/assets/images/') ||
    url.startsWith('/assets/aistudio/')
  );
}

function firestoreDocBaseUrl(): string {
  const projectId = firebaseConfig.projectId;
  const dbId =
    firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
      ? firebaseConfig.firestoreDatabaseId
      : '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(dbId)}/documents`;
}

async function fetchCollectionRest<T>(
  collectionName: string,
  options?: { pageSize?: number; revalidate?: number; fresh?: boolean }
): Promise<Array<T & { _docUpdateTime?: string }>> {
  const pageSize = options?.pageSize ?? 120;
  const revalidate = options?.revalidate ?? 120;
  const url = new URL(`${firestoreDocBaseUrl()}/${collectionName}`);
  url.searchParams.set('pageSize', String(pageSize));

  try {
    const res = await fetch(
      url.toString(),
      options?.fresh ? { cache: 'no-store' } : { next: { revalidate } }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { documents?: FirestoreRestDocument[] };
    return (json.documents || []).map((docItem) => parseRestDoc<T>(docItem));
  } catch {
    return [];
  }
}

export async function fetchSiteSettingsServer(): Promise<SiteSettings> {
  try {
    const res = await fetch(`${firestoreDocBaseUrl()}/settings/site`, {
      next: { revalidate: 120 },
    });
    if (!res.ok) return DEFAULT_SERVER_SITE_SETTINGS;
    const json = (await res.json()) as FirestoreRestDocument;
    if (!json.fields) return DEFAULT_SERVER_SITE_SETTINGS;
    const raw = stripInternalDocMeta(parseRestDoc<Partial<SiteSettings>>(json));

    return {
      ...DEFAULT_SERVER_SITE_SETTINGS,
      ...raw,
      siteName: raw.siteName?.trim() || DEFAULT_SERVER_SITE_SETTINGS.siteName,
      seoTitle: raw.seoTitle?.trim() || DEFAULT_SERVER_SITE_SETTINGS.seoTitle,
      seoDescription:
        raw.seoDescription?.trim() || DEFAULT_SERVER_SITE_SETTINGS.seoDescription,
      logoUrl: !isLegacyLocalImageServer(raw.logoUrl)
        ? raw.logoUrl
        : DEFAULT_SEO_LOGO,
      ogImageUrl: !isLegacyLocalImageServer(raw.ogImageUrl)
        ? raw.ogImageUrl
        : DEFAULT_SEO_LOGO,
      heroEyebrow:
        raw.heroEyebrow !== undefined ? raw.heroEyebrow : DEFAULT_HERO_EYEBROW,
      heroTitle: raw.heroTitle !== undefined ? raw.heroTitle : DEFAULT_HERO_TITLE,
      heroDescription:
        raw.heroDescription !== undefined ? raw.heroDescription : DEFAULT_HERO_DESCRIPTION,
    };
  } catch {
    return DEFAULT_SERVER_SITE_SETTINGS;
  }
}

export async function fetchPublicProductsServer(options?: {
  fresh?: boolean;
  maxCount?: number;
}): Promise<Array<Product & { _docUpdateTime?: string }>> {
  const fresh = Boolean(options?.fresh);
  const maxCount = options?.maxCount ?? 500;
  const results: Array<Product & { _docUpdateTime?: string }> = [];
  let pageToken = '';

  try {
    while (results.length < maxCount) {
      const url = new URL(`${firestoreDocBaseUrl()}/products`);
      url.searchParams.set('pageSize', String(Math.min(300, maxCount - results.length)));
      if (pageToken) url.searchParams.set('pageToken', pageToken);

      const res = await fetch(
        url.toString(),
        fresh ? { cache: 'no-store' } : { next: { revalidate: 120 } }
      );
      if (!res.ok) break;
      const json = (await res.json()) as {
        documents?: FirestoreRestDocument[];
        nextPageToken?: string;
      };
      const docs = json.documents || [];
      for (const docItem of docs) {
        const parsed = parseRestDoc<Product>(docItem);
        if (parsed.id && parsed.title) {
          results.push(parsed);
        }
      }
      if (!json.nextPageToken || docs.length === 0) break;
      pageToken = json.nextPageToken;
    }
  } catch {
    return results;
  }

  return results;
}

export async function fetchPublicProductByIdServer(
  productId: string
): Promise<(Product & { _docUpdateTime?: string }) | null> {
  if (!productId || !/^[a-zA-Z0-9_\-]+$/.test(productId)) return null;
  try {
    const res = await fetch(
      `${firestoreDocBaseUrl()}/products/${encodeURIComponent(productId)}`,
      { next: { revalidate: 120 } }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as FirestoreRestDocument;
    if (!json.fields) return null;
    return parseRestDoc<Product>(json);
  } catch {
    return null;
  }
}

function getTimestampMillis(val: unknown): number {
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    return Number.isNaN(ms) ? 0 : ms;
  }
  if (typeof val === 'number') return val;
  return 0;
}

export async function fetchPublicCatalogServer(): Promise<InitialStoreCatalog> {
  const [
    rawProducts,
    rawCategories,
    rawColors,
    rawPackages,
    rawGovernorates,
    rawOffers,
    rawReviews,
    settings,
  ] = await Promise.all([
    fetchPublicProductsServer({ maxCount: 150 }),
    fetchCollectionRest<Category>('categories', { pageSize: 100 }),
    fetchCollectionRest<StoreColor>('colors', { pageSize: 100 }),
    fetchCollectionRest<BouquetPackage>('packages', { pageSize: 50 }),
    fetchCollectionRest<Governorate>('governorates', { pageSize: 100 }),
    fetchCollectionRest<InternalOffer>('internalOffers', { pageSize: 30 }),
    fetchCollectionRest<Review>('reviews', { pageSize: 50 }),
    fetchSiteSettingsServer(),
  ]);

  const products: Product[] = rawProducts
    .map((p) => {
      const clean = stripInternalDocMeta(p);
      return {
        ...clean,
        colors: Array.isArray(clean.colors) ? clean.colors : [],
        images: Array.isArray(clean.images) ? clean.images : [],
      };
    })
    .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));

  const categories: Category[] = rawCategories
    .map((c) => stripInternalDocMeta(c))
    .filter((c) => Boolean(c.id && c.name))
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

  const colors: StoreColor[] = rawColors
    .map((c) => stripInternalDocMeta(c))
    .filter((c) => Boolean(c.id && c.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'ar'));

  const packages: BouquetPackage[] = rawPackages
    .map((pkg) => ({
      ...stripInternalDocMeta(pkg),
      items: Array.isArray(pkg.items) ? pkg.items : [],
    }))
    .filter((pkg) => Boolean(pkg.id && pkg.title))
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

  const governorates: Governorate[] = rawGovernorates
    .map((gov) => stripInternalDocMeta(gov))
    .filter((gov) => Boolean(gov.id && gov.nameAr))
    .sort((a, b) => a.nameAr.localeCompare(b.nameAr, 'ar'));

  const internalOffers: InternalOffer[] = rawOffers
    .map((offer) => stripInternalDocMeta(offer))
    .filter((offer) => Boolean(offer.id && offer.title));

  const reviews: Review[] = rawReviews
    .map((rev) => stripInternalDocMeta(rev))
    .filter((rev) => Boolean(rev.id && rev.isApproved === true));

  return {
    products,
    categories,
    colors,
    packages,
    governorates,
    internalOffers,
    reviews,
    settings,
  };
}
