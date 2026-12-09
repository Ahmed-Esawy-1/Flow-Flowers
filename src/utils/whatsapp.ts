import type { CartItem } from '../types';

export function normalizeWhatsAppNumber(rawNumber?: string): string {
  const digits = String(rawNumber || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0')) return `20${digits.slice(1)}`;
  if (digits.startsWith('20')) return digits;
  return digits;
}

export function buildWhatsAppLink(rawNumber: string | undefined, message: string): string {
  const normalized = normalizeWhatsAppNumber(rawNumber);
  const encoded = encodeURIComponent(message);
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

interface CartWhatsAppMessageParams {
  siteName?: string;
  orderCode?: string;
  customerName?: string;
  phone?: string;
  governorateName?: string;
  deliveryFee?: number;
  address?: string;
  notes?: string;
  paymentMethod?: 'cod' | 'whatsapp';
  items: CartItem[];
  subtotal: number;
  total: number;
}

export function formatCartWhatsAppMessage({
  siteName = 'Flow',
  orderCode,
  customerName,
  phone,
  governorateName,
  deliveryFee = 0,
  address,
  notes,
  paymentMethod,
  items,
  subtotal,
  total,
}: CartWhatsAppMessageParams): string {
  const divider = '──────────────';
  const lines: string[] = [
    `*طلب جديد من متجر ${siteName}*`,
    divider,
  ];

  const customerLines: string[] = [];
  if (orderCode) customerLines.push(`• كود الطلب: *${orderCode}*`);
  if (customerName?.trim()) customerLines.push(`• الاسم: ${customerName.trim()}`);
  if (phone?.trim()) customerLines.push(`• الهاتف: ${phone.trim()}`);
  if (governorateName?.trim()) {
    customerLines.push(
      `• المحافظة: ${governorateName.trim()}`
    );
  }
  if (address?.trim()) customerLines.push(`• العنوان: ${address.trim()}`);
  if (paymentMethod) {
    customerLines.push(
      `• طريقة الدفع: ${paymentMethod === 'whatsapp' ? 'تأكيد ودفع عبر واتساب' : 'الدفع عند الاستلام'}`
    );
  }
  if (notes?.trim()) customerLines.push(`• ملاحظات: ${notes.trim()}`);

  if (customerLines.length > 0) {
    lines.push('*بيانات العميل والتوصيل:*');
    lines.push(...customerLines);
    lines.push(divider);
  }

  lines.push('*تفاصيل الطلب:*');
  items.forEach((item, idx) => {
    const lineTotal = item.price * item.quantity;
    lines.push(`${idx + 1}. *${item.title}*`);
    if (item.selectedColor?.trim()) {
      lines.push(`   - اللون: ${item.selectedColor.trim()}`);
    }
    lines.push(
      `   - الكمية: ${item.quantity} × ${item.price.toLocaleString('en-US')} ج.م = ${lineTotal.toLocaleString('en-US')} ج.م`
    );
  });

  lines.push(divider);
  lines.push('*ملخص الفاتورة:*');
  lines.push(`• مجموع المنتجات: ${subtotal.toLocaleString('en-US')} ج.م`);
  if (governorateName?.trim()) {
    lines.push(`• الشحن (${governorateName.trim()}): ${deliveryFee.toLocaleString('en-US')} ج.م`);
  }
  lines.push(`• *الإجمالي النهائي: ${total.toLocaleString('en-US')} ج.م*`);
  lines.push(divider);
  lines.push(`شكراً لاختياركم ${siteName}`);

  return lines.join('\n');
}

export function formatSingleItemWhatsAppMessage(params: {
  siteName?: string;
  title: string;
  price: number;
  quantity?: number;
  selectedColor?: string;
  includedItems?: string[];
  isPackage?: boolean;
}): string {
  const {
    siteName = 'Flow',
    title,
    price,
    quantity = 1,
    selectedColor,
    includedItems,
    isPackage = false,
  } = params;
  const divider = '──────────────';
  const total = price * quantity;

  const lines: string[] = [
    `*طلب جديد من متجر ${siteName}*`,
    divider,
    `• ${isPackage ? 'الباقة' : 'المنتج'}: *${title}*`,
  ];

  if (selectedColor?.trim()) {
    lines.push(`• اللون المطلوب: ${selectedColor.trim()}`);
  }
  if (!isPackage) {
    lines.push(`• الكمية: ${quantity}`);
  }
  lines.push(`• السعر: ${price.toLocaleString('en-US')} ج.م`);
  if (quantity > 1) {
    lines.push(`• *الإجمالي: ${total.toLocaleString('en-US')} ج.م*`);
  }
  if (includedItems && includedItems.length > 0) {
    lines.push(`• محتويات الباقة: ${includedItems.join('، ')}`);
  }

  lines.push(divider);
  lines.push('يرجى تأكيد التوافر وتفاصيل التوصيل.');
  return lines.join('\n');
}
