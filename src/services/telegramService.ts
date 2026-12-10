export async function triggerNewOrderTelegramAlert(order: {
  orderCode: string;
  customerName: string;
  phone: string;
  governorateName: string;
  total: number;
  itemCount: number;
  paymentMethod: 'cod' | 'whatsapp';
}): Promise<void> {
  try {
    await fetch('/api/notifications/new-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order),
    });
  } catch {
    // Non-blocking order alert
  }
}
