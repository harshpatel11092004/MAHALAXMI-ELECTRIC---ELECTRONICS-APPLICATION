import 'dotenv/config';
import { PrismaClient, Role, GstRate, MovementType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const staffPasswordHash = await bcrypt.hash('staff123', 10);
  const accountantPasswordHash = await bcrypt.hash('acc123', 10);

  // Seed Admin
  let admin = await prisma.user.findUnique({ where: { email: 'admin@mahalaxmi.com' } });
  if (!admin) {
    admin = await prisma.user.create({
      data: {
        name: 'System Admin',
        email: 'admin@mahalaxmi.com',
        phone: '+91 99999 88888',
        passwordHash: adminPasswordHash,
        role: Role.ADMIN,
        isEmailVerified: true,
        isActive: true,
      },
    });
    console.log('✔ Admin user created: admin@mahalaxmi.com / admin123');
  }

  // Seed Staff
  let staff = await prisma.user.findUnique({ where: { email: 'staff@mahalaxmi.com' } });
  if (!staff) {
    staff = await prisma.user.create({
      data: {
        name: 'Billing Staff',
        email: 'staff@mahalaxmi.com',
        phone: '+91 88888 77777',
        passwordHash: staffPasswordHash,
        role: Role.STAFF,
        isEmailVerified: true,
        isActive: true,
      },
    });
    console.log('✔ Staff user created: staff@mahalaxmi.com / staff123');
  }

  // Seed Accountant
  let accountant = await prisma.user.findUnique({ where: { email: 'accountant@mahalaxmi.com' } });
  if (!accountant) {
    accountant = await prisma.user.create({
      data: {
        name: 'Head Accountant',
        email: 'accountant@mahalaxmi.com',
        phone: '+91 77777 66666',
        passwordHash: accountantPasswordHash,
        role: Role.ACCOUNTANT,
        isEmailVerified: true,
        isActive: true,
      },
    });
    console.log('✔ Accountant user created: accountant@mahalaxmi.com / acc123');
  }

  // Seed Categories
  let groceryCat = await prisma.category.findUnique({ where: { name: 'Grocery & Essentials' } });
  if (!groceryCat) {
    groceryCat = await prisma.category.create({ data: { name: 'Grocery & Essentials' } });
  }

  let electricalsCat = await prisma.category.findUnique({ where: { name: 'Electricals & Hardware' } });
  if (!electricalsCat) {
    electricalsCat = await prisma.category.create({ data: { name: 'Electricals & Hardware' } });
  }

  let electronicsCat = await prisma.category.findUnique({ where: { name: 'Electronics & Appliances' } });
  if (!electronicsCat) {
    electronicsCat = await prisma.category.create({ data: { name: 'Electronics & Appliances' } });
  }

  // Seed Sample Product 1
  const existingP1 = await prisma.product.findFirst({ where: { name: 'Surf Excel Washing Powder 1kg' } });
  if (!existingP1) {
    const p1 = await prisma.product.create({
      data: {
        name: 'Surf Excel Washing Powder 1kg',
        categoryId: groceryCat.id,
        brand: 'Hindustan Unilever',
        hsnCode: '3402',
        purchaseUnit: 'pcs',
        sellingUnit: 'pcs',
        conversionFactor: 1,
        purchasePrice: 120,
        sellingPrice: 150,
        gstRate: GstRate.GST_18,
        currentStock: 45,
        reorderLevel: 10,
        warrantyMonths: 0,
        isActive: true,
      },
    });

    await prisma.productBarcode.create({
      data: { productId: p1.id, barcode: '8901030000001', isPrimary: true },
    });

    await prisma.stockMovement.create({
      data: {
        productId: p1.id,
        type: MovementType.OPENING_STOCK,
        qty: 45,
        note: 'Initial Seed Stock',
        createdBy: admin.id,
      },
    });
  }

  // Seed Sample Product 2
  const existingP2 = await prisma.product.findFirst({ where: { name: 'Havells Copper Wire 1.5 sq mm' } });
  if (!existingP2) {
    const p2 = await prisma.product.create({
      data: {
        name: 'Havells Copper Wire 1.5 sq mm',
        categoryId: electricalsCat.id,
        brand: 'Havells',
        hsnCode: '8544',
        purchaseUnit: 'coil',
        sellingUnit: 'meter',
        conversionFactor: 90,
        purchasePrice: 1800,
        sellingPrice: 25,
        gstRate: GstRate.GST_18,
        currentStock: 180,
        reorderLevel: 30,
        warrantyMonths: 12,
        isActive: true,
      },
    });

    await prisma.productBarcode.create({
      data: { productId: p2.id, barcode: '8901030000002', isPrimary: true },
    });

    await prisma.stockMovement.create({
      data: {
        productId: p2.id,
        type: MovementType.OPENING_STOCK,
        qty: 180,
        note: 'Initial Seed Stock',
        createdBy: admin.id,
      },
    });
  }

  console.log('✅ Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
