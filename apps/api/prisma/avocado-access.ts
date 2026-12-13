import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
async function main() {
  const [action, username] = process.argv.slice(2);
  if (!username || !['grant', 'revoke'].includes(action))
    throw new Error('Gunakan grant atau revoke diikuti username');
  const { id: userId } = await db.user.findUniqueOrThrow({
    where: { username },
    select: { id: true },
  });
  const data = { shopId: 'alpukat', userId };
  if (action === 'grant')
    await db.avocadoAccess.upsert({ where: { shopId_userId: data }, create: data, update: {} });
  else await db.avocadoAccess.deleteMany({ where: data });
  console.log(action === 'grant' ? 'Akses alpukat diberikan' : 'Akses alpukat dicabut');
}
main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
