import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  BouquetPackage,
  Category,
  Governorate,
  InternalOffer,
  Order,
  OrderStatus,
  Product,
  Review,
  SiteSettings,
  StoreColor,
  UserProfile,
  UserRole,
} from '../types';
import { sanitizeMultiline, sanitizePhone, sanitizeText, sanitizeUrl } from '../utils/sanitizer';

export const DEFAULT_LOGO_URL = '/images/flow-logo.webp';
export const DEFAULT_HERO_EYEBROW = 'اتيليه Flow لبوكيهات الزفاف والزهور الطبيعية';
export const DEFAULT_HERO_TITLE = 'بوكيه زفافك بتفاصيل تليق بليلة العمر';
export const DEFAULT_HERO_DESCRIPTION =
  'تنسيقات طبيعية مختارة بعناية من أجود الورود الموسمية، مصممة بذوق هادئ لتكمل إطلالتك في الزفاف والخطوبة والمناسبات الخاصة، مع توصيل لجميع المحافظات.';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'Flow',
  logoUrl: DEFAULT_LOGO_URL,
  whatsappNumber: '',
  seoTitle: 'Flow — متجر بوكيهات الزفاف والورود الفاخرة',
  seoDescription:
    'متجر Flow لتنسيق بوكيهات الزفاف والخطوبة والورود الطبيعية والمجففة بتصاميم فاخرة وتوصيل سريع لجميع محافظات مصر.',
  seoKeywords: 'Flow, بوكيه زفاف, مسكة عروسة, بوكيه ورد, ورد طبيعي, هدايا زهور, توصيل ورد مصر',
  ogImageUrl: DEFAULT_LOGO_URL,
  heroEyebrow: DEFAULT_HERO_EYEBROW,
  heroTitle: DEFAULT_HERO_TITLE,
  heroDescription: DEFAULT_HERO_DESCRIPTION,
};

function isLegacyLocalImage(url?: string): boolean {
  if (!url) return true;
  return (
    url === '/images/flow-logo.jpg' ||
    url.startsWith('/src/assets/images/') ||
    url.startsWith('/assets/aistudio/')
  );
}

export interface PaginatedResult<T> {
  items: T[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function fetchCollectionCount(collectionName: string): Promise<number> {
  try {
    const snap = await getCountFromServer(collection(db, collectionName));
    return snap.data().count;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

async function fetchPaginatedDocs<T>(
  collectionName: string,
  orderField: string,
  direction: 'asc' | 'desc',
  pageSize: number,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PaginatedResult<T>> {
  try {
    const safeLimit = Math.max(1, Math.min(100, pageSize));
    const constraints: QueryConstraint[] = [orderBy(orderField, direction)];
    if (cursor) {
      constraints.push(startAfter(cursor));
    }
    constraints.push(limit(safeLimit + 1));

    const q = query(collection(db, collectionName), ...constraints);
    const snap = await getDocs(q);
    const hasMore = snap.docs.length > safeLimit;
    const pageDocs = hasMore ? snap.docs.slice(0, safeLimit) : snap.docs;
    const items = pageDocs.map((d) => ({ ...(d.data() as T), id: d.id }));
    const lastDoc = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;
    return { items, lastDoc, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function fetchPublicCatalog(): Promise<{
  products: Product[];
  categories: Category[];
  colors: StoreColor[];
  packages: BouquetPackage[];
  governorates: Governorate[];
  internalOffers: InternalOffer[];
  reviews: Review[];
  settings: SiteSettings;
}> {
  try {
    const [prodSnap, catSnap, colorSnap, pkgSnap, govSnap, offerSnap, revSnap, setSnap] =
      await Promise.all([
        getDocs(query(collection(db, 'products'), orderBy('createdAt', 'desc'), limit(120))),
        getDocs(query(collection(db, 'categories'), orderBy('order', 'asc'), limit(100))),
        getDocs(query(collection(db, 'colors'), orderBy('name', 'asc'), limit(100))).catch(() => null),
        getDocs(query(collection(db, 'packages'), orderBy('order', 'asc'), limit(50))),
        getDocs(query(collection(db, 'governorates'), orderBy('nameAr', 'asc'), limit(100))),
        getDocs(query(collection(db, 'internalOffers'), limit(30))),
        getDocs(query(collection(db, 'reviews'), where('isApproved', '==', true), limit(50))),
        getDocs(query(collection(db, 'settings'), limit(5))),
      ]);

    const products = prodSnap.docs.map((d) => ({ ...(d.data() as Product), id: d.id }));

    const categories = catSnap.docs
      .map((d) => ({ ...(d.data() as Category), id: d.id }))
      .sort((a, b) => a.order - b.order);

    const colors = colorSnap
      ? colorSnap.docs
          .map((d) => ({ ...(d.data() as StoreColor), id: d.id }))
          .sort((a, b) => a.name.localeCompare(b.name, 'ar'))
      : [];

    const packages = pkgSnap.docs
      .map((d) => ({ ...(d.data() as BouquetPackage), id: d.id }))
      .sort((a, b) => a.order - b.order);

    const governorates = govSnap.docs
      .map((d) => ({ ...(d.data() as Governorate), id: d.id }))
      .sort((a, b) => a.nameAr.localeCompare(b.nameAr, 'ar'));

    const internalOffers = offerSnap.docs.map((d) => ({
      ...(d.data() as InternalOffer),
      id: d.id,
    }));

    const reviews = revSnap.docs.map((d) => ({ ...(d.data() as Review), id: d.id }));

    const settingsDoc = setSnap.docs.find((d) => d.id === 'site');
    const rawSettings = settingsDoc ? (settingsDoc.data() as SiteSettings) : null;
    const settings: SiteSettings = rawSettings
      ? {
          ...DEFAULT_SITE_SETTINGS,
          ...rawSettings,
          logoUrl: !isLegacyLocalImage(rawSettings.logoUrl)
            ? rawSettings.logoUrl
            : DEFAULT_LOGO_URL,
          ogImageUrl: !isLegacyLocalImage(rawSettings.ogImageUrl)
            ? rawSettings.ogImageUrl
            : DEFAULT_LOGO_URL,
          heroEyebrow:
            rawSettings.heroEyebrow !== undefined ? rawSettings.heroEyebrow : DEFAULT_HERO_EYEBROW,
          heroTitle:
            rawSettings.heroTitle !== undefined ? rawSettings.heroTitle : DEFAULT_HERO_TITLE,
          heroDescription:
            rawSettings.heroDescription !== undefined
              ? rawSettings.heroDescription
              : DEFAULT_HERO_DESCRIPTION,
        }
      : DEFAULT_SITE_SETTINGS;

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
  } catch (error) {
    console.warn('Failed loading Firestore catalog:', error);
    return {
      products: [],
      categories: [],
      colors: [],
      packages: [],
      governorates: [],
      internalOffers: [],
      reviews: [],
      settings: DEFAULT_SITE_SETTINGS,
    };
  }
}

export async function fetchProductsPageForAdmin(
  pageSize: number,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PaginatedResult<Product>> {
  return fetchPaginatedDocs<Product>('products', 'createdAt', 'desc', pageSize, cursor);
}

export async function fetchAllProductsForAdminSearch(maxLimit = 300): Promise<Product[]> {
  try {
    const q = query(
      collection(db, 'products'),
      orderBy('createdAt', 'desc'),
      limit(Math.max(1, Math.min(500, maxLimit)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Product), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchProductById(productId: string): Promise<Product | null> {
  try {
    const snap = await getDoc(doc(db, 'products', productId));
    if (!snap.exists()) return null;
    return { ...(snap.data() as Product), id: snap.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `products/${productId}`);
  }
}

export function sortHeroProducts(products: Product[]): Product[] {
  const heroList = products.filter((p) => p.isHero);
  return heroList
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const orderA =
        typeof a.item.heroOrder === 'number' && a.item.heroOrder > 0
          ? a.item.heroOrder
          : Number.MAX_SAFE_INTEGER;
      const orderB =
        typeof b.item.heroOrder === 'number' && b.item.heroOrder > 0
          ? b.item.heroOrder
          : Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return a.idx - b.idx;
    })
    .map((entry) => entry.item);
}

export async function saveProduct(product: Product, isNew: boolean): Promise<void> {
  const cleanId = sanitizeText(product.id, 128);
  const hasExplicitHeroOrder =
    typeof product.heroOrder === 'number' && !Number.isNaN(product.heroOrder);
  const payload = {
    id: cleanId,
    slug: sanitizeText(product.slug || cleanId, 160),
    title: sanitizeText(product.title, 160),
    description: sanitizeMultiline(product.description, 2000),
    price: Math.max(1, Number(product.price) || 0),
    discountPrice:
      product.isDiscounted && product.discountPrice && product.discountPrice > 0
        ? Number(product.discountPrice)
        : null,
    isDiscounted: Boolean(product.isDiscounted),
    categoryId: sanitizeText(product.categoryId || '', 128),
    categoryName: sanitizeText(product.categoryName || '', 120),
    colors: (product.colors || []).slice(0, 15).map((c) => sanitizeText(c, 50)).filter(Boolean),
    images: (product.images || []).slice(0, 10).map((img) => sanitizeUrl(img, 600)).filter(Boolean),
    imageShape: product.imageShape || 'auto',
    imageFit: product.imageFit || 'cover',
    isHero: Boolean(product.isHero),
    ...(hasExplicitHeroOrder
      ? { heroOrder: Math.max(1, Math.floor(Number(product.heroOrder) || 1)) }
      : product.heroOrder === null
        ? { heroOrder: null }
        : {}),
    isFeatured: Boolean(product.isFeatured),
    stock: Math.max(0, Number(product.stock) || 0),
    salesCount: Math.max(0, Number(product.salesCount) || 0),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'products', cleanId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'products', cleanId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `products/${cleanId}`);
  }
}

export async function saveHeroProductsOrder(
  orderedItems: Array<{ id: string; heroOrder: number }>
): Promise<void> {
  if (orderedItems.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const item of orderedItems) {
      const cleanId = sanitizeText(item.id, 128);
      if (!cleanId) continue;
      batch.update(doc(db, 'products', cleanId), {
        heroOrder: Math.max(1, Math.floor(Number(item.heroOrder) || 1)),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products/hero_order_batch');
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function batchUpdateProductColors(
  updates: Array<{ productId: string; colors: string[] }>
): Promise<void> {
  if (updates.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const item of updates) {
      const cleanId = sanitizeText(item.productId, 128);
      const cleanColors = item.colors
        .slice(0, 15)
        .map((c) => sanitizeText(c, 50))
        .filter(Boolean);
      batch.update(doc(db, 'products', cleanId), {
        colors: cleanColors,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products/colors_batch');
  }
}

export async function saveColor(color: StoreColor, isNew: boolean): Promise<void> {
  const cleanId = sanitizeText(color.id, 128);
  const payload = {
    id: cleanId,
    name: sanitizeText(color.name, 50),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'colors', cleanId), { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(doc(db, 'colors', cleanId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `colors/${cleanId}`);
  }
}

export async function deleteColorDoc(colorId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'colors', colorId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `colors/${colorId}`);
  }
}

export async function fetchCategoriesPageForAdmin(
  pageSize: number,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PaginatedResult<Category>> {
  return fetchPaginatedDocs<Category>('categories', 'order', 'asc', pageSize, cursor);
}

export async function saveCategory(category: Category, isNew: boolean): Promise<void> {
  const cleanId = sanitizeText(category.id, 128);
  const payload = {
    id: cleanId,
    name: sanitizeText(category.name, 100),
    slug: sanitizeText(category.slug || cleanId, 120),
    description: sanitizeMultiline(category.description || '', 400),
    order: Math.max(0, Number(category.order) || 1),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'categories', cleanId), { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(doc(db, 'categories', cleanId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `categories/${cleanId}`);
  }
}

export async function saveCategoryWithSwap(
  category: Category,
  isNew: boolean,
  swapPartner?: { id: string; nextOrder: number } | null
): Promise<void> {
  const cleanId = sanitizeText(category.id, 128);
  const payload = {
    id: cleanId,
    name: sanitizeText(category.name, 100),
    slug: sanitizeText(category.slug || cleanId, 120),
    description: sanitizeMultiline(category.description || '', 400),
    order: Math.max(1, Number(category.order) || 1),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    if (isNew) {
      batch.set(doc(db, 'categories', cleanId), { ...payload, createdAt: serverTimestamp() });
    } else {
      batch.update(doc(db, 'categories', cleanId), payload);
    }

    if (swapPartner && swapPartner.id && swapPartner.id !== cleanId) {
      const partnerId = sanitizeText(swapPartner.id, 128);
      batch.update(doc(db, 'categories', partnerId), {
        order: Math.max(1, Number(swapPartner.nextOrder) || 1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `categories/${cleanId}`);
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function fetchPackagesPageForAdmin(
  pageSize: number,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PaginatedResult<BouquetPackage>> {
  return fetchPaginatedDocs<BouquetPackage>('packages', 'order', 'asc', pageSize, cursor);
}

export async function fetchPackageById(packageId: string): Promise<BouquetPackage | null> {
  try {
    const snap = await getDoc(doc(db, 'packages', packageId));
    if (!snap.exists()) return null;
    return { ...(snap.data() as BouquetPackage), id: snap.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `packages/${packageId}`);
  }
}

export async function savePackage(pkg: BouquetPackage, isNew: boolean): Promise<void> {
  const cleanId = sanitizeText(pkg.id, 128);
  const payload = {
    id: cleanId,
    title: sanitizeText(pkg.title, 160),
    description: sanitizeMultiline(pkg.description, 1200),
    price: Math.max(1, Number(pkg.price) || 0),
    discountPrice: pkg.discountPrice && pkg.discountPrice > 0 ? Number(pkg.discountPrice) : null,
    image: sanitizeUrl(pkg.image, 600),
    imageShape: pkg.imageShape || 'auto',
    imageFit: pkg.imageFit || 'cover',
    items: (pkg.items || []).slice(0, 20).map((i) => sanitizeText(i, 120)).filter(Boolean),
    order: Math.max(0, Number(pkg.order) || 1),
    isActive: Boolean(pkg.isActive),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'packages', cleanId), { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(doc(db, 'packages', cleanId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `packages/${cleanId}`);
  }
}

export async function deletePackage(packageId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'packages', packageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `packages/${packageId}`);
  }
}

export async function fetchGovernoratesPageForAdmin(
  pageSize: number,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PaginatedResult<Governorate>> {
  return fetchPaginatedDocs<Governorate>('governorates', 'nameAr', 'asc', pageSize, cursor);
}

export async function saveGovernorate(gov: Governorate, isNew: boolean): Promise<void> {
  const cleanId = sanitizeText(gov.id, 128);
  const payload = {
    id: cleanId,
    nameAr: sanitizeText(gov.nameAr, 100),
    deliveryPrice: Math.max(0, Number(gov.deliveryPrice) || 0),
    estimatedDays: sanitizeText(gov.estimatedDays, 80),
    isActive: Boolean(gov.isActive),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'governorates', cleanId), { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(doc(db, 'governorates', cleanId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `governorates/${cleanId}`);
  }
}

export async function deleteGovernorate(govId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'governorates', govId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `governorates/${govId}`);
  }
}

export async function fetchOffersPageForAdmin(
  pageSize: number,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PaginatedResult<InternalOffer>> {
  return fetchPaginatedDocs<InternalOffer>('internalOffers', 'createdAt', 'desc', pageSize, cursor);
}

export async function fetchInternalOfferById(offerId: string): Promise<InternalOffer | null> {
  try {
    const snap = await getDoc(doc(db, 'internalOffers', offerId));
    if (!snap.exists()) return null;
    return { ...(snap.data() as InternalOffer), id: snap.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `internalOffers/${offerId}`);
  }
}

export async function saveInternalOffer(offer: InternalOffer, isNew: boolean): Promise<void> {
  const cleanId = sanitizeText(offer.id, 128);
  const payload = {
    id: cleanId,
    title: sanitizeText(offer.title, 140),
    description: sanitizeMultiline(offer.description, 600),
    image: sanitizeUrl(offer.image || '', 600),
    ctaText: sanitizeText(offer.ctaText, 60),
    targetUrl: sanitizeText(offer.targetUrl || '/shop', 200),
    triggerType: offer.triggerType === 'section' ? 'section' : 'delay',
    triggerValue: sanitizeText(offer.triggerValue, 80),
    isActive: Boolean(offer.isActive),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'internalOffers', cleanId), { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(doc(db, 'internalOffers', cleanId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `internalOffers/${cleanId}`);
  }
}

export async function deleteInternalOffer(offerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'internalOffers', offerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `internalOffers/${offerId}`);
  }
}

export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  const payload = {
    siteName: sanitizeText(settings.siteName || 'Flow', 100),
    logoUrl: sanitizeUrl(settings.logoUrl || '', 600),
    whatsappNumber: sanitizePhone(settings.whatsappNumber || ''),
    seoTitle: sanitizeText(settings.seoTitle || DEFAULT_SITE_SETTINGS.seoTitle, 140),
    seoDescription: sanitizeMultiline(
      settings.seoDescription || DEFAULT_SITE_SETTINGS.seoDescription,
      320
    ),
    seoKeywords: sanitizeText(settings.seoKeywords || '', 400),
    ogImageUrl: sanitizeUrl(settings.ogImageUrl || '', 600),
    heroEyebrow: sanitizeText(settings.heroEyebrow ?? '', 200),
    heroTitle: sanitizeText(settings.heroTitle ?? '', 220),
    heroDescription: sanitizeMultiline(settings.heroDescription ?? '', 600),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'settings', 'site'), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/site');
  }
}

export async function createOrderInFirestore(order: Omit<Order, 'createdAt' | 'updatedAt'>): Promise<void> {
  const cleanId = sanitizeText(order.id, 128);
  const payload = {
    id: cleanId,
    orderCode: sanitizeText(order.orderCode, 40),
    userId: order.userId ? sanitizeText(order.userId, 128) : null,
    customerName: sanitizeText(order.customerName, 120),
    phone: sanitizePhone(order.phone),
    governorateId: sanitizeText(order.governorateId, 128),
    governorateName: sanitizeText(order.governorateName, 100),
    deliveryFee: Math.max(0, Number(order.deliveryFee) || 0),
    address: sanitizeMultiline(order.address, 400),
    notes: sanitizeMultiline(order.notes || '', 500),
    items: order.items.slice(0, 50).map((item) => ({
      productId: sanitizeText(item.productId, 128),
      title: sanitizeText(item.title, 160),
      price: Math.max(0, Number(item.price) || 0),
      quantity: Math.max(1, Number(item.quantity) || 1),
      image: sanitizeUrl(item.image, 600),
      isPackage: Boolean(item.isPackage),
      selectedColor: sanitizeText(item.selectedColor || '', 40),
    })),
    subtotal: Math.max(0, Number(order.subtotal) || 0),
    total: Math.max(0, Number(order.total) || 0),
    paymentMethod: order.paymentMethod === 'whatsapp' ? 'whatsapp' : 'cod',
    status: 'pending' as const,
    isUnreadByAdmin: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'orders', cleanId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${cleanId}`);
  }
}

export async function fetchMyOrders(uid: string, maxLimit = 100): Promise<Order[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(Math.max(1, Math.min(200, maxLimit)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchOrdersPageForAdmin(
  pageSize: number,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PaginatedResult<Order>> {
  return fetchPaginatedDocs<Order>('orders', 'createdAt', 'desc', pageSize, cursor);
}

export async function fetchAllOrdersForAdmin(maxLimit = 300): Promise<Order[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      orderBy('createdAt', 'desc'),
      limit(Math.max(1, Math.min(500, maxLimit)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function updateOrderAdmin(
  orderId: string,
  updates: { status?: OrderStatus; isUnreadByAdmin?: boolean }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function deleteOrderAdmin(orderId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `orders/${orderId}`);
  }
}

export function subscribeUnreadOrdersForAdmin(
  onUpdate: (unreadOrders: Order[]) => void
): Unsubscribe {
  const q = query(collection(db, 'orders'), where('isUnreadByAdmin', '==', true), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id }));
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}

export async function createReviewInFirestore(review: Omit<Review, 'createdAt'>): Promise<void> {
  const cleanId = sanitizeText(review.id, 128);
  try {
    await setDoc(doc(db, 'reviews', cleanId), {
      id: cleanId,
      userId: sanitizeText(review.userId, 128),
      userName: sanitizeText(review.userName, 120),
      userPhoto: sanitizeUrl(review.userPhoto || '', 600),
      rating: Math.min(5, Math.max(1, Number(review.rating) || 5)),
      comment: sanitizeMultiline(review.comment, 800),
      isApproved: true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${cleanId}`);
  }
}

export async function fetchReviewsPageForAdmin(
  pageSize: number,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PaginatedResult<Review>> {
  return fetchPaginatedDocs<Review>('reviews', 'createdAt', 'desc', pageSize, cursor);
}

export async function fetchAllReviewsForAdmin(maxLimit = 200): Promise<Review[]> {
  try {
    const q = query(
      collection(db, 'reviews'),
      orderBy('createdAt', 'desc'),
      limit(Math.max(1, Math.min(500, maxLimit)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Review), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function toggleReviewApprovalAdmin(reviewId: string, isApproved: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'reviews', reviewId), { isApproved });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function deleteReviewAdmin(reviewId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
  }
}

export interface PaginatedUsersResult {
  users: UserProfile[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function fetchUsersCountForOwner(): Promise<number> {
  return fetchCollectionCount('users');
}

export async function fetchUsersPageForOwner(
  pageSize: number,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PaginatedUsersResult> {
  try {
    const safeLimit = Math.max(1, Math.min(100, pageSize));
    const q = cursor
      ? query(
          collection(db, 'users'),
          orderBy('createdAt', 'desc'),
          startAfter(cursor),
          limit(safeLimit + 1)
        )
      : query(
          collection(db, 'users'),
          orderBy('createdAt', 'desc'),
          limit(safeLimit + 1)
        );
    const snap = await getDocs(q);
    const hasMore = snap.docs.length > safeLimit;
    const pageDocs = hasMore ? snap.docs.slice(0, safeLimit) : snap.docs;
    const users = pageDocs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id }));
    const lastDoc = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;
    return { users, lastDoc, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchAllUsersForOwner(maxLimit = 300): Promise<UserProfile[]> {
  try {
    const q = query(
      collection(db, 'users'),
      orderBy('createdAt', 'desc'),
      limit(Math.max(1, Math.min(500, maxLimit)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserRoleByOwner(targetUid: string, newRole: Exclude<UserRole, 'owner'>): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}
