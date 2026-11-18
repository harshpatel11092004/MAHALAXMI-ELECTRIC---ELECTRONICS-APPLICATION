import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Fetching users...');
  const users = await prisma.user.findMany();
  console.log('Users found:', users.length);
}

main()
  .catch((err) => console.error('DB ERR:', err))
  .finally(() => prisma.$disconnect());
