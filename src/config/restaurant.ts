export const JAPA_INFO = {
  brandName: 'JAPA RESTAURANT',
  subtitle: 'Sushi Fusion & Lẩu Nướng BBQ',
  tagline: 'Thưởng Thức Trọn Vẹn Hương Vị Nhật Bản',
  stampKanji: '食文化',
  address: '187 Đường 30/4, Phường Hòa Cường Bắc, Quận Hải Châu, TP. Đà Nẵng',
  shortAddress: '187 Đường 30/4, Hòa Cường, Đà Nẵng',
  phone: '035 775 2290',
  phoneDigits: '0357752290',
  phoneHref: 'tel:0357752290',
  zaloUrl: 'https://zalo.me/0357752290',
  facebookUrl: 'https://www.facebook.com/japarestaurantdanang',
  tiktokUrl: 'https://www.tiktok.com/@japadanang.com',
  messengerUrl: 'https://m.me/japarestaurantdanang',
  email: 'japavn2025@gmail.com',
  website: 'https://japarestaurant.com/',
  hours: '10:00 – 22:00 (Mở cửa tất cả các ngày trong tuần)',
  shortHours: '10:00 – 22:00',
  bankId: 'TCB',
  bankName: 'Techcombank',
  accountNo: '11007788',
  accountName: 'CONG TY TNHH JAPA HOLDINGS',
  fallbackQrImage: '/assets/qr-japa-techcombank.jpg',
};

export const FREE_SHIPPING_THRESHOLD = 400000;
export const STANDARD_SHIPPING_FEE = 25000;

export function buildVietQrUrl(amount: number, memo: string): string {
  const cleanAmount = Math.max(0, Math.round(amount));
  const addInfo = encodeURIComponent(memo);
  const accName = encodeURIComponent(JAPA_INFO.accountName);
  return `https://img.vietqr.io/image/${JAPA_INFO.bankId}-${JAPA_INFO.accountNo}-compact2.jpg?amount=${cleanAmount}&addInfo=${addInfo}&accountName=${accName}`;
}
