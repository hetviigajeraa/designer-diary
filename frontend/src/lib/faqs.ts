import { inr } from './format';
import { useStore } from '../context/Store';

/** Shared by the homepage and the FAQ page. Answers follow the admin settings. */
export function useFaqs(): [string, string][] {
  const { settings } = useStore();
  return [
    ['How do I place an order?', 'Add pieces to your bag, enter your delivery details at checkout and press “Place order via WhatsApp”. Send the prepared message so we can confirm.'],
    ['How do I pay?', settings?.paymentInstructions ?? 'We share payment details on WhatsApp after confirming your order.'],
    ['Is Cash on Delivery available?', settings?.codEnabled ? 'Yes, you can select it at checkout.' : 'Cash on Delivery is not available at the moment.'],
    ['What are the shipping charges?', settings ? `${inr(settings.shippingFee)} per order${settings.freeShippingThreshold != null ? `, free from ${inr(settings.freeShippingThreshold)}` : ''}.` : 'Shown at checkout.'],
    ['How long is my order held?', 'Stock is reserved while your order awaits confirmation. Unconfirmed, unpaid orders may be cancelled after the reservation window.'],
    ['Do I need an account?', 'No. An account lets you track orders, save addresses and keep your bag and wishlist across devices.'],
  ];
}
