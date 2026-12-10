export interface TelegramEnvConfig {
  telegramBotToken?: string;
  telegramChatId?: string;
  appUrl?: string;
}

export interface OrderAlertInput {
  orderCode: string;
  customerName: string;
  phone: string;
  governorateName: string;
  total: number;
  itemCount: number;
  paymentMethod?: string;
}

export function cleanAlertText(input: unknown, maxLen: number): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[\u0000-\u001F\u007F<>]/g, "")
    .trim()
    .slice(0, maxLen);
}

export function readTelegramEnv(): TelegramEnvConfig {
  return {
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN?.trim() || "",
    telegramChatId: process.env.TELEGRAM_CHAT_ID?.trim() || "",
    appUrl: (
      process.env.APP_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      ""
    ).trim(),
  };
}

export function isTelegramConfigured(env: TelegramEnvConfig): boolean {
  return Boolean(env.telegramBotToken?.trim() && env.telegramChatId?.trim());
}

export async function sendTelegramOrderAlert(
  env: TelegramEnvConfig,
  order: OrderAlertInput,
  fallbackOrigin?: string,
): Promise<{ sent: boolean; reason?: string }> {
  const botToken = env.telegramBotToken?.trim() || "";
  const chatId = env.telegramChatId?.trim() || "";
  if (!botToken || !chatId) {
    return { sent: false, reason: "telegram_not_configured" };
  }

  const safeCode = cleanAlertText(order.orderCode, 40) || "FLW-NEW";
  const safeName = cleanAlertText(order.customerName, 80) || "عميل";
  const safePhone = cleanAlertText(order.phone, 30);
  const safeGov = cleanAlertText(order.governorateName, 60) || "غير محددة";
  const safeTotal = Math.max(0, Number(order.total) || 0);
  const safeItems = Math.max(1, Number(order.itemCount) || 1);
  const methodLabel =
    order.paymentMethod === "whatsapp" ? "واتساب" : "الدفع عند الاستلام";

  const baseSiteUrl =
    env.appUrl && /^https?:\/\//i.test(env.appUrl.trim())
      ? env.appUrl.trim().replace(/\/+$/, "")
      : (fallbackOrigin || "").replace(/\/+$/, "");
  const adminOrdersUrl = baseSiteUrl ? `${baseSiteUrl}/admin/orders` : "";

  const messageText = [
    `طلب جديد في Flow (${safeCode})`,
    `العميل: ${safeName}`,
    safePhone ? `الهاتف: ${safePhone}` : "",
    `المحافظة: ${safeGov}`,
    `عدد العناصر: ${safeItems} · الطريقة: ${methodLabel}`,
    `الإجمالي: ${safeTotal.toLocaleString("en-US")} ج.م`,
    adminOrdersUrl ? `عرض الطلبات: ${adminOrdersUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: messageText,
        }),
      },
    );
    return { sent: res.ok };
  } catch {
    return { sent: false, reason: "request_failed" };
  }
}

const ipWindowMap = new Map<string, { count: number; resetAt: number }>();
const recentOrderCodes = new Map<string, number>();

export function checkNewOrderAlertRateLimit(
  ip: string,
  orderCode: string,
): boolean {
  const now = Date.now();
  for (const [k, exp] of recentOrderCodes.entries()) {
    if (exp <= now) recentOrderCodes.delete(k);
  }
  const cleanCode = cleanAlertText(orderCode, 40);
  if (cleanCode && recentOrderCodes.has(cleanCode)) {
    return false;
  }

  const key = ip || "unknown";
  const entry = ipWindowMap.get(key);
  if (!entry || entry.resetAt <= now) {
    ipWindowMap.set(key, { count: 1, resetAt: now + 5 * 60 * 1000 });
  } else {
    if (entry.count >= 12) return false;
    entry.count += 1;
  }

  if (cleanCode) {
    recentOrderCodes.set(cleanCode, now + 5 * 60 * 1000);
  }
  return true;
}
