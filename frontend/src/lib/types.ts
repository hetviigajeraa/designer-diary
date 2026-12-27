export interface Category { id: string; name: string; slug: string; description: string | null; image_url: string | null }
export interface ProductSummary {
  id: string; name: string; slug: string; description: string; sku: string;
  price: number; sale_price: number | null; effective_price: number;
  is_featured: boolean; is_new_arrival: boolean; is_bestseller: boolean;
  category_slug: string; category_name: string; image_url: string | null; hover_image_url: string | null;
  sizes: string[]; colors: string[]; total_stock: number;
}
export interface Variant { id: string; sku: string; size: string | null; color: string | null; color_hex: string | null; stock: number }
export interface ProductDetail extends ProductSummary {
  images: { url: string; alt: string | null; color: string | null }[];
  variants: Variant[]; related: ProductSummary[];
}
export interface Settings {
  announcement: string | null; shippingFee: number; freeShippingThreshold: number | null; codEnabled: boolean;
  paymentInstructions: string; contactEmail: string | null; contactPhone: string | null; contactAddress: string | null;
  instagramUrl: string | null; facebookUrl: string | null; pinterestUrl: string | null;
  returnPolicy: string | null; whatsappNumber: string | null;
}
export interface CartItem { variantId: string; quantity: number }
export interface QuoteLine extends CartItem {
  available: boolean; issue: string | null;
  name?: string; slug?: string; image?: string | null; variant?: string | null;
  listPrice?: number; unitPrice?: number; stock?: number;
}
export interface Quote { lines: QuoteLine[]; subtotal: number; discount: number; shipping: number; total: number; valid: boolean }
export interface Order {
  orderNumber: string; createdAt: string; status: string; paymentStatus: string; paymentMethod: string;
  customerName: string; phone: string; email: string | null; address: string; instructions: string | null;
  items: { name: string; variant: string | null; image: string | null; quantity: number; unitPrice: number; lineTotal: number }[];
  subtotal: number; discount: number; shipping: number; total: number;
  timeline: { event: string; at: string }[]; paymentInstructions: string; whatsappUrl: string | null;
}
export interface Address {
  id: string; full_name: string; phone: string; line1: string; line2: string | null;
  city: string; state: string; pincode: string; is_default: boolean;
}
