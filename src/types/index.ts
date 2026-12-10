export type UserRole = 'owner' | 'admin' | 'user';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  phone?: string;
  defaultAddress?: string;
  role: UserRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ImageShape = 'auto' | 'landscape' | 'square' | 'portrait' | 'wide';
export type ImageFit = 'cover' | 'contain';

export interface Product {
  id: string;
  slug: string;
  title: string;
  description: string;
  price: number;
  discountPrice?: number | null;
  isDiscounted: boolean;
  categoryId: string;
  categoryName: string;
  colors: string[];
  images: string[];
  imageShape?: ImageShape;
  imageFit?: ImageFit;
  isHero: boolean;
  heroOrder?: number;
  isFeatured?: boolean;
  stock: number;
  salesCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreColor {
  id: string;
  name: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BouquetPackage {
  id: string;
  title: string;
  description: string;
  price: number;
  discountPrice?: number | null;
  image: string;
  imageShape?: ImageShape;
  imageFit?: ImageFit;
  items: string[];
  order: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Governorate {
  id: string;
  nameAr: string;
  deliveryPrice: number;
  estimatedDays: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InternalOffer {
  id: string;
  title: string;
  description: string;
  image?: string;
  ctaText: string;
  targetUrl: string;
  triggerType: 'delay' | 'section';
  triggerValue: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  rating: number;
  comment: string;
  isApproved: boolean;
  createdAt?: unknown;
}

export interface OrderItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
  image: string;
  isPackage?: boolean;
  selectedColor?: string;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface Order {
  id: string;
  orderCode: string;
  userId: string | null;
  customerName: string;
  phone: string;
  governorateId: string;
  governorateName: string;
  deliveryFee: number;
  address: string;
  notes?: string;
  items: OrderItem[];
  subtotal: number;
  total: number;
  paymentMethod: 'cod' | 'whatsapp';
  status: OrderStatus;
  isUnreadByAdmin: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SiteSettings {
  siteName: string;
  logoUrl?: string;
  whatsappNumber: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords?: string;
  ogImageUrl?: string;
  heroEyebrow?: string;
  heroTitle?: string;
  heroDescription?: string;
  updatedAt?: unknown;
}

export interface CartItem {
  id: string;
  title: string;
  price: number;
  image: string;
  quantity: number;
  isPackage?: boolean;
  selectedColor?: string;
}
