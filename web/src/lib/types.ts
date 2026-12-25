export type Photo = { url: string; alt: string | null; cutout: boolean; kind: "IMAGE" | "VIDEO" };

export type Product = {
  slug: string;
  name: string;
  variant: string | null;
  category: string;
  size: string;
  potIncluded: boolean;
  price: number;
  comparePrice: number | null;
  description: string | null;
  stock: number;
  images: Photo[];
  rating: number | null;
  reviewCount: number;
  updatedAt: string | null;
};

export type Review = { name: string; rating: number; body: string; reply: string | null; createdAt: string };
export type PageLink = { slug: string; title: string };
export type TextPage = PageLink & { body: string; updatedAt: string | null };

export type Shop = {
  name: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  instagram: string | null;
  deliveryFee: number;
  freeDeliveryAbove: number;
  deliveryDays: number;
  gstPercent: number;
};

export type CartItem = { slug: string; qty: number };

export type Quote = {
  lines: { slug: string; name: string; size: string; image: string; price: number; qty: number; available: number }[];
  subtotal: number;
  couponCode: string | null;
  couponDiscount: number;
  couponMessage: string | null;
  deliveryFee: number;
  freeDeliveryAbove: number;
  gstIncluded: number;
  total: number;
};

export type Order = {
  id: string;
  orderId: string;
  status: string;
  paymentStatus: string;
  /** Only while the order can still be paid. Amount is in paise. */
  payment: { key: string; razorpayOrderId: string; amount: number; secondsLeft: number } | null;
  firstName: string;
  city: string;
  estimatedDelivery: string | null;
  createdAt: string;
  subtotal: number;
  couponDiscount: number;
  deliveryFee: number;
  total: number;
  refunded: number;
  courier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  /** Slugs of the plants this customer has already reviewed */
  reviewed: string[];
  items: { name: string; slug: string; image: string; size: string; price: number; qty: number }[];
};
