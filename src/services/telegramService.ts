export async function fetchTelegramStatus(): Promise<boolean> {
  try {
    const res = await fetch('/api/notifications/status');
    if (!res.ok) return false;
    const data = (await res.json()) as { telegramConfigured?: boolean };
    return Boolean(data.telegramConfigured);
  } catch {
    return false;
  }
}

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

export async function testAdminTelegramAlert(adminToken: string): Promise<boolean> {
  const res = await fetch('/api/notifications/test-admin', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminToken}`,
    },
  });
  if (!res.ok) {
    throw new Error('Failed testing Telegram alert');
  }
  const data = (await res.json()) as { sent?: boolean };
  return Boolean(data.sent);
}
