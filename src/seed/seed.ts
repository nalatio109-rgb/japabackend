import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { MenuCategory } from '../models/MenuCategory.js';
import { MenuItem } from '../models/MenuItem.js';
import { PromoCode } from '../models/PromoCode.js';
import { AdminUser } from '../models/AdminUser.js';
import { MENU_CATEGORIES, MENU_ITEMS, PROMO_CODES } from './menuSeedData.js';

async function seed() {
  await connectDB();

  console.log('🌱 Seeding menu categories...');
  for (let i = 0; i < MENU_CATEGORIES.length; i++) {
    const cat = MENU_CATEGORIES[i];
    await MenuCategory.findOneAndUpdate(
      { id: cat.id },
      {
        $set: {
          label: cat.label,
          jpLabel: cat.jpLabel,
          description: cat.description,
          bannerImage: cat.bannerImage,
          bannerTitle: cat.bannerTitle,
          sortOrder: i,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );
  }
  console.log(`   ✔ ${MENU_CATEGORIES.length} categories upserted.`);

  console.log('🌱 Seeding menu items...');
  for (let i = 0; i < MENU_ITEMS.length; i++) {
    const item = MENU_ITEMS[i];
    await MenuItem.findOneAndUpdate(
      { id: item.id },
      {
        $set: {
          code: item.code,
          name: item.name,
          enName: item.enName,
          jpName: item.jpName,
          category: item.category,
          price: item.price,
          image: item.image,
          shortDesc: item.shortDesc,
          story: item.story,
          portion: item.portion,
          prepTime: item.prepTime,
          tags: item.tags,
          allergens: item.allergens,
          modifiers: item.modifiers,
          isAvailable: true,
          sortOrder: i,
        },
      },
      { upsert: true, new: true }
    );
  }
  console.log(`   ✔ ${MENU_ITEMS.length} menu items upserted.`);

  console.log('🌱 Seeding promo codes...');
  const promoList = Object.values(PROMO_CODES);
  for (const promo of promoList) {
    await PromoCode.findOneAndUpdate(
      { code: promo.code },
      {
        $set: {
          label: promo.label,
          type: promo.type,
          value: promo.value,
          minOrder: promo.minOrder,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );
  }
  console.log(`   ✔ ${promoList.length} promo codes upserted.`);

  console.log('🌱 Seeding default admin user...');
  const existingAdmin = await AdminUser.findOne({ email: env.ADMIN_EMAIL.toLowerCase() });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
    await AdminUser.create({
      email: env.ADMIN_EMAIL.toLowerCase(),
      passwordHash,
      name: env.ADMIN_NAME,
      role: 'admin',
    });
    console.log(`   ✔ Created admin account: ${env.ADMIN_EMAIL}`);
  } else {
    console.log(`   ✔ Admin account already exists: ${env.ADMIN_EMAIL}`);
  }

  await disconnectDB();
  console.log('🎉 Seed completed successfully!');
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
