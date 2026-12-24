export type Photo = { url: string; alt: string | null; cutout: boolean };

export type Product = {
  slug: string;
  name: string;
  variant: string | null;
  category: string;
  size: string;
  potIncluded: boolean;
  price: number;
  description: string | null;
  stock: number;
  images: Photo[];
  updatedAt: string | null;
};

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
  paymentUrl: string | null;
  firstName: string;
  city: string;
  estimatedDelivery: string | null;
  createdAt: string;
  subtotal: number;
  couponDiscount: number;
  deliveryFee: number;
  total: number;
  items: { name: string; slug: string; image: string; size: string; price: number; qty: number }[];
};
