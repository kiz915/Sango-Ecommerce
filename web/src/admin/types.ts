import type { Product } from "@/lib/types";

export type AdminProduct = Product & { id: string; active: boolean };

export type AdminOrder = {
  id: string;
  orderId: string;
  status: string;
  paymentStatus: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  shippingAddress: string;
  landmark: string | null;
  pincode: string;
  city: string;
  state: string;
  gstin: string | null;
  subtotal: number;
  couponCode: string | null;
  couponDiscount: number | null;
  deliveryFee: number;
  gstAmount: number | null;
  netTotal: number;
  txnId: string | null;
  estDeliveryDate: string | null;
  trackingNotes: string | null;
  courier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  refundedAmount: number | null;
  refundId: string | null;
  paidAt: string | null;
  createdAt: string;
  items: { id: string; productName: string; productSlug: string; productImage: string; productVariant: string | null; size: string; price: number; qty: number }[];
};

export type Dashboard = {
  days: { date: string; sales: number; orders: number }[];
  bestSellers: { name: string; size: string; qty: number }[];
  lowStock: { id: string; name: string; size: string; stock: number }[];
  toPack: number;
  packed: number;
  shipped: number;
  paymentProblems: number;
  newReviews: number;
  newMessages: number;
  emailReady: boolean;
};

export type Coupon = {
  id: string;
  code: string;
  percent: number;
  label: string;
  minSubtotal: number | null;
  usageLimit: number | null;
  timesUsed: number | null;
  expiresAt: string | null;
  firstTimeOnly: boolean | null;
  isActive: boolean;
};

export type Enquiry = { id: string; name: string; email: string; phone: string | null; message: string; isResolved: boolean; createdAt: string };

export type Review = {
  id: string;
  product: string;
  slug: string | null;
  orderId: string;
  name: string;
  rating: number;
  body: string;
  reply: string | null;
  status: "PENDING" | "PUBLISHED" | "HIDDEN";
  createdAt: string;
};

export type Backup = { daily: boolean; last: string | null; copies: number; problem: string | null };
export type SitePage = { slug: string; title: string; body: string };
export type Activity = { id: string; actor: string; action: string; detail: string | null; createdAt: string };
