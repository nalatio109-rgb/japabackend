import { env } from '../config/env.js';
import { buildVietQrUrl } from '../config/restaurant.js';
import type { IOrder } from '../models/Order.js';
import { sendOrderBillEmail } from '../services/mailService.js';

async function run() {
  const targetEmail = process.argv[2] || env.MAIL_TO || 'na.laito109@gmail.com';
  const orderId = 'JAPA-TEST';
  const total = 1180000;

  const sampleOrder = {
    id: orderId,
    createdAt: new Date(),
    fulfillment: 'delivery',
    customerName: 'Khách Test JAPA',
    phone: '0357752290',
    address: '187 Đường 30/4, Hải Châu, Đà Nẵng',
    deliverySlot: 'Giao ngay (30–45 phút)',
    utensils: true,
    extraGingerWasabi: true,
    orderNote: 'Email test hóa đơn tự động từ hệ thống JAPA Backend',
    paymentMethod: 'vietqr',
    vietQrUrl: buildVietQrUrl(total, orderId),
    items: [
      {
        cartItemId: 'j90',
        dish: {
          id: 'j90',
          code: '90',
          name: 'Wagyu A5 Steak (200g)',
          enName: 'Wagyu A5 Steak',
          jpName: 'A5和牛ステーキ',
          category: 'wagyu-bbq',
          price: 890000,
          image: '/assets/dishes/wagyu-a5-steak.jpg',
          shortDesc: '',
          story: '',
          portion: '200g',
          prepTime: '15 phút',
          tags: ['premium'],
          allergens: [],
        },
        quantity: 1,
        selectedModifiers: [
          {
            groupId: 'doneness',
            groupTitle: 'Độ chín',
            optionId: 'medium-rare',
            optionLabel: 'Medium Rare',
            priceDelta: 0,
          },
        ],
        note: '',
        unitPrice: 890000,
      },
      {
        cartItemId: 'j40',
        dish: {
          id: 'j40',
          code: '40',
          name: 'Natsu Bowl',
          enName: 'Natsu Bowl',
          jpName: '夏丼',
          category: 'japa-bowl',
          price: 290000,
          image: '/assets/dishes/natsu-bowl.jpg',
          shortDesc: '',
          story: '',
          portion: '1 tô',
          prepTime: '10 phút',
          tags: ['bestseller'],
          allergens: [],
        },
        quantity: 1,
        selectedModifiers: [],
        note: 'Ít hành lá',
        unitPrice: 290000,
      },
    ],
    subtotal: 1180000,
    discount: 0,
    shippingFee: 0,
    total,
  } as unknown as IOrder;

  console.log(`📨 Đang gửi bill mẫu tới ${targetEmail}...`);
  const result = await sendOrderBillEmail(sampleOrder, targetEmail);
  if (!result.sent) {
    console.error(`❌ Chưa gửi được: ${result.reason}`);
    process.exit(1);
  }
  console.log(`✅ Gửi thành công! Hãy kiểm tra hộp thư ${targetEmail}.`);
}

run().catch((err) => {
  console.error('❌ Lỗi khi gửi email test:', err);
  process.exit(1);
});
