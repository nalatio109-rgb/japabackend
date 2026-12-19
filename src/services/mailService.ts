import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { JAPA_INFO } from '../config/restaurant.js';
import type { IOrder } from '../models/Order.js';
import type { IReservation } from '../models/Reservation.js';

function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(amount) + '₫';
}

const PAYMENT_LABELS: Record<string, string> = {
  vietqr: 'Chuyển khoản VietQR (Techcombank)',
  momo: 'Ví MoMo / ZaloPay',
  card: 'Thẻ Tín dụng / ATM',
  cod: 'Tiền mặt khi nhận hàng (COD)',
};

const FULFILLMENT_LABELS: Record<string, string> = {
  delivery: 'Giao hàng tận nơi',
  pickup: 'Tự đến lấy tại quán',
  dinein: 'Phục vụ tại bàn',
};

const SEATING_LABELS: Record<string, string> = {
  'sushi-counter': 'Quầy Sushi Bar Mở',
  'main-hall': 'Sảnh Cây Phong Đỏ & BBQ',
  'moon-vip': 'Bàn Vòm Trăng VIP Nhóm',
};

function createTransporter() {
  if (!env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE || env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildOrderBillHtml(
  order: Pick<
    IOrder,
    | 'id'
    | 'createdAt'
    | 'fulfillment'
    | 'customerName'
    | 'phone'
    | 'address'
    | 'deliverySlot'
    | 'utensils'
    | 'extraGingerWasabi'
    | 'orderNote'
    | 'paymentMethod'
    | 'paymentStatus'
    | 'vietQrUrl'
    | 'items'
    | 'subtotal'
    | 'discount'
    | 'promoCode'
    | 'shippingFee'
    | 'total'
  >
): string {
  const createdTime = new Date(order.createdAt || Date.now()).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const isPaid = order.paymentStatus === 'paid';
  const statusBg = isPaid ? '#102A1E' : '#2B1F11';
  const statusColor = isPaid ? '#34D399' : '#E5A93C';
  const statusText = isPaid ? 'Đã thanh toán' : 'Chưa thanh toán';

  const extrasParts: string[] = [];
  if (order.utensils) extrasParts.push('Đũa & khăn ướt');
  if (order.extraGingerWasabi) extrasParts.push('gừng hồng & wasabi');
  const extrasLabel = extrasParts.length > 0 ? extrasParts.join(', ') : 'Không kèm thêm';

  const cleanQrUrl = `https://img.vietqr.io/image/${JAPA_INFO.bankId}-${JAPA_INFO.accountNo}-qr_only.png?amount=${Math.max(
    0,
    Math.round(order.total)
  )}&addInfo=${encodeURIComponent(order.id)}&accountName=${encodeURIComponent(
    JAPA_INFO.accountName
  )}`;

  const rowsHtml = order.items
    .map((item, idx) => {
      const isLast = idx === order.items.length - 1;
      const borderStyle = isLast ? 'none' : '1px solid #261E19';
      const subDetails = [
        ...item.selectedModifiers.map((m) => m.optionLabel),
        ...(item.note ? [item.note] : []),
      ]
        .map((t) => escapeHtml(t))
        .join(' · ');

      const qtyBadge = item.quantity > 1 ? ` ×${item.quantity}` : '';

      return `
        <tr>
          <td style="padding:14px 0;border-bottom:${borderStyle};vertical-align:top;">
            <div style="font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:600;color:#F5EFE6;line-height:1.35;">
              ${escapeHtml(item.dish.name)}${qtyBadge}
            </div>
            ${
              subDetails
                ? `<div style="margin-top:4px;font-size:12px;color:#8E7F70;line-height:1.4;">${subDetails}</div>`
                : ''
            }
          </td>
          <td align="right" style="padding:14px 0 14px 12px;border-bottom:${borderStyle};vertical-align:top;font-family:Georgia,'Times New Roman',serif;font-size:15px;color:#E2B857;white-space:nowrap;">
            ${formatVND(item.unitPrice * item.quantity)}
          </td>
        </tr>`;
    })
    .join('');

  const extraFeesRows = `
    ${
      order.discount > 0
        ? `<tr>
            <td align="left" style="padding:4px 0;font-size:13px;color:#34D399;">Giảm giá${
              order.promoCode ? ` (${escapeHtml(order.promoCode)})` : ''
            }</td>
            <td align="right" style="padding:4px 0;font-size:13px;color:#34D399;white-space:nowrap;">-${formatVND(
              order.discount
            )}</td>
          </tr>`
        : ''
    }
    ${
      order.shippingFee > 0
        ? `<tr>
            <td align="left" style="padding:4px 0;font-size:13px;color:#9C8E7E;">Phí giao hàng</td>
            <td align="right" style="padding:4px 0;font-size:13px;color:#F5EFE6;white-space:nowrap;">${formatVND(
              order.shippingFee
            )}</td>
          </tr>`
        : ''
    }`;

  const qrBlock =
    order.paymentMethod === 'vietqr'
      ? `
        <tr>
          <td style="padding:24px 28px;border-bottom:1px solid #261E19;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td width="152" valign="middle" style="padding-right:20px;">
                  <div style="background:#FFFFFF;padding:10px;border-radius:10px;display:inline-block;">
                    <img src="${cleanQrUrl}" alt="QR ${escapeHtml(
                      order.id
                    )}" width="128" height="128" style="display:block;border:0;" />
                  </div>
                </td>
                <td valign="middle">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;line-height:1.75;">
                    <tr>
                      <td width="78" style="color:#8E7F70;vertical-align:top;padding:2px 0;">Ngân hàng</td>
                      <td style="color:#F5EFE6;font-weight:500;padding:2px 0;">${JAPA_INFO.bankName}</td>
                    </tr>
                    <tr>
                      <td width="78" style="color:#8E7F70;vertical-align:top;padding:2px 0;">Chủ TK</td>
                      <td style="color:#F5EFE6;font-weight:500;padding:2px 0;">${JAPA_INFO.accountName}</td>
                    </tr>
                    <tr>
                      <td width="78" style="color:#8E7F70;vertical-align:top;padding:2px 0;">Số TK</td>
                      <td style="color:#F5EFE6;font-weight:600;font-family:Consolas,monospace;padding:2px 0;">${JAPA_INFO.accountNo}</td>
                    </tr>
                    <tr>
                      <td width="78" style="color:#8E7F70;vertical-align:top;padding:2px 0;">Nội dung</td>
                      <td style="color:#F5EFE6;font-weight:600;font-family:Consolas,monospace;padding:2px 0;">${escapeHtml(
                        order.id
                      )}</td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>`
      : '';

  return `
  <!DOCTYPE html>
  <html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Hóa đơn JAPA #${escapeHtml(order.id)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#0B0806;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0B0806;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;background-color:#15100D;border:1px solid #2A201A;border-top:2px solid #991B1B;border-radius:12px;overflow:hidden;">
            <!-- HEADER -->
            <tr>
              <td align="center" style="padding:28px 28px 24px;border-bottom:1px solid #261E19;">
                <div style="font-family:Georgia,'Times New Roman',serif;font-size:25px;font-weight:600;letter-spacing:5px;color:#E2B857;">
                  JAPA RESTAURANT
                </div>
                <div style="margin-top:8px;font-size:13px;color:#9C8E7E;">
                  Đơn <strong style="color:#F5EFE6;">#${escapeHtml(order.id)}</strong> &middot; ${createdTime}
                </div>
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:16px;">
                  <tr>
                    <td align="center" style="background-color:${statusBg};border-radius:999px;padding:6px 16px;font-size:12px;font-weight:600;color:${statusColor};">
                      &#9679;&nbsp; ${statusText}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- CUSTOMER INFO -->
            <tr>
              <td style="padding:22px 28px;border-bottom:1px solid #261E19;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13.5px;line-height:1.8;">
                  <tr>
                    <td width="104" style="color:#8E7F70;vertical-align:top;padding:3px 0;">Khách hàng</td>
                    <td style="color:#F5EFE6;font-weight:500;padding:3px 0;">${escapeHtml(
                      order.customerName
                    )} &middot; ${escapeHtml(order.phone)}</td>
                  </tr>
                  <tr>
                    <td width="104" style="color:#8E7F70;vertical-align:top;padding:3px 0;">${
                      order.fulfillment === 'delivery' ? 'Giao đến' : 'Địa điểm'
                    }</td>
                    <td style="color:#F5EFE6;font-weight:500;padding:3px 0;">${escapeHtml(
                      order.address || JAPA_INFO.shortAddress
                    )}</td>
                  </tr>
                  <tr>
                    <td width="104" style="color:#8E7F70;vertical-align:top;padding:3px 0;">${
                      order.fulfillment === 'delivery' ? 'Giao hàng' : 'Thời gian'
                    }</td>
                    <td style="color:#F5EFE6;font-weight:500;padding:3px 0;">${escapeHtml(
                      order.deliverySlot
                    )}</td>
                  </tr>
                  <tr>
                    <td width="104" style="color:#8E7F70;vertical-align:top;padding:3px 0;">Kèm theo</td>
                    <td style="color:#F5EFE6;font-weight:500;padding:3px 0;">${extrasLabel}</td>
                  </tr>
                  ${
                    order.paymentMethod !== 'vietqr'
                      ? `<tr>
                          <td width="104" style="color:#8E7F70;vertical-align:top;padding:3px 0;">Thanh toán</td>
                          <td style="color:#F5EFE6;font-weight:500;padding:3px 0;">${
                            PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod
                          }</td>
                        </tr>`
                      : ''
                  }
                  ${
                    order.orderNote
                      ? `<tr>
                          <td width="104" style="color:#8E7F70;vertical-align:top;padding:3px 0;">Ghi chú</td>
                          <td style="color:#E5A93C;padding:3px 0;">${escapeHtml(order.orderNote)}</td>
                        </tr>`
                      : ''
                  }
                </table>
              </td>
            </tr>

            <!-- ITEMS & TOTAL -->
            <tr>
              <td style="padding:12px 28px 22px;border-bottom:1px solid #261E19;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  ${rowsHtml}
                </table>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px;border-top:1px solid #C89B3C;padding-top:14px;">
                  ${extraFeesRows}
                  <tr>
                    <td align="left" style="padding-top:4px;font-size:14px;color:#A89A8B;">
                      Tổng thanh toán
                    </td>
                    <td align="right" style="padding-top:4px;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:700;color:#E2B857;white-space:nowrap;">
                      ${formatVND(order.total)}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- VIETQR -->
            ${qrBlock}

            <!-- FOOTER -->
            <tr>
              <td align="center" style="padding:18px 28px;font-size:12px;color:#8E7F70;">
                Hotline &amp; Zalo ${JAPA_INFO.phoneDigits} &middot; Mở cửa ${JAPA_INFO.shortHours}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>`;
}

export async function sendOrderBillEmail(
  order: IOrder,
  overrideTo?: string
): Promise<{ sent: boolean; reason?: string; messageId?: string }> {
  const transporter = createTransporter();
  const recipient = overrideTo || env.MAIL_TO;

  if (!transporter) {
    console.warn(
      `⚠️ Email chưa gửi được cho đơn #${order.id}: chưa cấu hình SMTP_USER / SMTP_PASS trong .env`
    );
    return { sent: false, reason: 'Chưa cấu hình SMTP_USER và SMTP_PASS trong .env' };
  }

  const info = await transporter.sendMail({
    from: env.MAIL_FROM || env.SMTP_USER,
    to: recipient,
    subject: `[JAPA Bill #${order.id}] ${order.customerName} — ${formatVND(order.total)}`,
    html: buildOrderBillHtml(order),
  });

  console.log(`📧 Đã gửi bill đơn #${order.id} tới ${recipient} (messageId: ${info.messageId})`);
  return { sent: true, messageId: info.messageId };
}

export async function sendReservationEmail(
  reservation: IReservation
): Promise<{ sent: boolean; reason?: string }> {
  const transporter = createTransporter();
  if (!transporter) {
    return { sent: false, reason: 'Chưa cấu hình SMTP_USER và SMTP_PASS trong .env' };
  }

  const recipients = [env.MAIL_TO];
  if (reservation.email && !recipients.includes(reservation.email)) {
    recipients.push(reservation.email);
  }

  const cleanPhoneHref = reservation.phone.replace(/[^\d+]/g, '');

  const html = `
  <!DOCTYPE html>
  <html lang="vi">
  <head><meta charset="UTF-8" /></head>
  <body style="margin:0;padding:0;background-color:#F2ECE1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F2ECE1;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;background:#FFFFFF;border-radius:10px;overflow:hidden;border:1px solid #DFC9A1;">
            <tr>
              <td align="center" style="background:#140C09;padding:26px 24px;border-bottom:3px solid #D49B27;">
                <div style="font-size:11px;letter-spacing:3px;color:#F7D774;">ご予約 &bull; JAPA RESTAURANT ĐÀ NẴNG</div>
                <div style="margin-top:8px;font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:700;color:#FFFFFF;">
                  XÁC NHẬN ĐẶT BÀN #${escapeHtml(reservation.id)}
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 26px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF7F1;border:1px solid #EAE0CF;border-radius:8px;font-size:13px;line-height:1.7;">
                  <tr>
                    <td style="padding:16px 18px;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td width="130" style="color:#847666;padding:3px 0;">Khách hàng</td>
                          <td style="color:#1A130F;font-weight:700;padding:3px 0;">${escapeHtml(reservation.customerName)}</td>
                        </tr>
                        <tr>
                          <td width="130" style="color:#847666;padding:3px 0;">Số điện thoại</td>
                          <td style="padding:3px 0;">
                            <a href="tel:${cleanPhoneHref}" style="color:#B91C1C;font-weight:700;text-decoration:none;">${escapeHtml(reservation.phone)}</a>
                          </td>
                        </tr>
                        <tr>
                          <td width="130" style="color:#847666;padding:3px 0;">Ngày &amp; Giờ</td>
                          <td style="color:#1A130F;font-weight:700;padding:3px 0;">${escapeHtml(reservation.time)} &bull; ${escapeHtml(reservation.date)}</td>
                        </tr>
                        <tr>
                          <td width="130" style="color:#847666;padding:3px 0;">Số lượng khách</td>
                          <td style="color:#1A130F;font-weight:700;padding:3px 0;">${reservation.guests} khách</td>
                        </tr>
                        <tr>
                          <td width="130" style="color:#847666;padding:3px 0;">Khu vực</td>
                          <td style="color:#1A130F;padding:3px 0;">${SEATING_LABELS[reservation.seating] ?? reservation.seating}</td>
                        </tr>
                        <tr>
                          <td width="130" style="color:#847666;padding:3px 0;">Dịp đặc biệt</td>
                          <td style="color:#1A130F;padding:3px 0;">${escapeHtml(reservation.occasion)}</td>
                        </tr>
                        ${
                          reservation.specialRequest
                            ? `<tr>
                                <td width="130" style="color:#9A3412;font-weight:700;padding:6px 0 0;vertical-align:top;">Ghi chú</td>
                                <td style="color:#9A3412;padding:6px 0 0;">${escapeHtml(reservation.specialRequest)}</td>
                              </tr>`
                            : ''
                        }
                      </table>
                    </td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;background:#ECFDF5;border:1px solid #6EE7B7;border-radius:6px;">
                  <tr>
                    <td style="padding:12px 16px;font-size:13px;color:#065F46;">
                      🎁 Ưu đãi <strong>Tặng Hàu Nướng đặt trước</strong> đã được ghi nhận cho bàn của quý khách!
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" style="background:#140C09;padding:16px 24px;font-size:11px;color:#A69A8A;">
                ${JAPA_INFO.brandName} &bull; ${JAPA_INFO.shortAddress} &bull; Hotline: ${JAPA_INFO.phone}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>`;

  await transporter.sendMail({
    from: env.MAIL_FROM || env.SMTP_USER,
    to: recipients.join(', '),
    subject: `[JAPA Đặt Bàn #${reservation.id}] ${reservation.customerName} (${reservation.guests} khách — ${reservation.time} ${reservation.date})`,
    html,
  });

  console.log(`📧 Đã gửi email đặt bàn #${reservation.id} tới ${recipients.join(', ')}`);
  return { sent: true };
}
