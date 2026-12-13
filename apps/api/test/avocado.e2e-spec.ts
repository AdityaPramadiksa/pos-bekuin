import { randomUUID } from 'node:crypto';
import { createTestContext } from './helpers';

it('Alpukat: akses eksplisit, retry atomik, harga historis dan isolasi Bekuin', async () => {
  const ctx = await createTestContext('alp');
  const { prisma, api } = ctx;
  const staff = await ctx.user('STAFF');
  const where = { id: 'alpukat' };
  const { price, name } = await prisma.avocadoShop.findUniqueOrThrow({ where });
  const url = '/api/v1/alpukat';
  const body = {
    mode: 'NOMINAL',
    price,
    input: 23000,
    actualGrams: 1170,
    recalculate: false,
    requestId: randomUUID(),
  };
  const post = () => staff.as(api().post(url + '/sales')).send(body);
  const history = () => staff.as(api().get(url + '/sales'));
  const snapshot = async () =>
    Promise.all([
      prisma.order.aggregate({ _sum: { total: true }, _count: true }),
      prisma.dailyCounter.findMany({
        where: { key: { startsWith: 'order:' } },
        orderBy: { key: 'asc' },
      }),
      prisma.product.findMany({ select: { id: true, stockPcs: true }, orderBy: { id: 'asc' } }),
    ]);
  try {
    await post().expect(403);
    await history().expect(403);
    await staff.as(api().patch(url)).send({ name, price }).expect(403);
    await prisma.avocadoAccess.create({ data: { shopId: 'alpukat', userId: staff.id } });
    const before = await snapshot();
    const [a, b] = await Promise.all([post().expect(201), post().expect(201)]);
    expect(a.body.number).toMatch(/^ALP-\d{8}-\d{4,}$/);
    expect(b.body).toEqual(a.body);
    expect(a.body.total).toBe(23000);
    await staff
      .as(api().patch(url))
      .send({ name: 'Uji', price: price + 1 })
      .expect(200);
    expect((await post().expect(201)).body).toEqual(a.body);
    await staff
      .as(api().post(url + '/sales'))
      .send({ ...body, requestId: randomUUID() })
      .expect(409);
    expect(
      (await history()).body.filter((s: { number: string }) => s.number === a.body.number),
    ).toEqual([a.body]);
    expect(await snapshot()).toEqual(before);
  } finally {
    await prisma.avocadoShop.update({ where, data: { name, price } });
    await prisma.avocadoSale.deleteMany({ where: { userId: staff.id } });
    await ctx.close();
  }
}, 30000);
