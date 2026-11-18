import { PrismaClient } from '@prisma/client';

const adminPrisma = new PrismaClient({
  datasources: {
    db: {
      url: 'mongodb://127.0.0.1:27018/admin?directConnection=true',
    },
  },
});

async function main() {
  console.log('Initiating replica set rs0 on port 27018...');
  try {
    const initRes = await adminPrisma.$runCommandRaw({ replSetInitiate: {} });
    console.log('✅ replSetInitiate SUCCESS:', JSON.stringify(initRes));
  } catch (err: any) {
    console.log('replSetInitiate response/status:', err.message);
  }
}

main()
  .catch((e) => {
    console.error(e);
  })
  .finally(async () => {
    await adminPrisma.$disconnect();
  });
