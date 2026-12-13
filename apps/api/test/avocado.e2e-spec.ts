import { randomUUID } from 'node:crypto';
import { createTestContext } from './helpers';

it('Alpukat: akses eksplisit, retry atomik, harga historis dan isolasi Bekuin', async () => {
  const ctx = await createTestContext('alp');
  const { prisma, api } = ctx;
  const staff = await ctx.user('STAFF');
  const admin = await ctx.user('ADMIN');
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
    await staff.as(api().get(url + '/ledger')).expect(403);
    await staff.as(api().patch(url)).send({ name: 'Uji', price }).expect(403);
    await prisma.avocadoAccess.create({ data: { shopId: 'alpukat', userId: admin.id } });
    const purchase = {
      requestId: randomUUID(),
      kind: 'Beli buah',
      grams: 1000,
      amount: 10000,
      note: 'Batch A',
      payment: 'Tunai',
    };
    const entry = () => admin.as(api().post(url + '/entries'));
    const first = await entry().send(purchase).expect(201);
    expect((await entry().send(purchase)).body.id).toBe(first.body.id);
    const second = await entry()
      .send({ ...purchase, requestId: randomUUID(), note: 'Batch B', amount: 15000 })
      .expect(201);
    // Letakkan fixture paling awal agar pengujian tidak memotong stok lokal.
    for (const [i, row] of [first, second].entries())
      await prisma.avocadoEntry.update({
        where: { id: row.body.id },
        data: { createdAt: new Date(i + 1) },
      });
    const loss = {
      kind: 'Rusak',
      requestId: randomUUID(),
      batchId: first.body.id,
      grams: 100,
      note: 'Busuk',
      payment: 'Tunai',
      amount: 0,
    };
    expect((await entry().send(loss).expect(201)).body.amount).toBe(1000);
    await entry()
      .send({ ...loss, requestId: randomUUID(), grams: 1001 })
      .expect(409);
    const before = await snapshot();
    const [a, b] = await Promise.all([post().expect(201), post().expect(201)]);
    expect(a.body.number).toMatch(/^ALP-\d{8}-\d{4,}$/);
    expect(b.body).toEqual(a.body);
    expect(a.body.total).toBe(23000);
    const sold = await prisma.avocadoSale.findUniqueOrThrow({ where: { number: a.body.number } });
    expect(sold.cost).toBe(13050);
    expect(sold.allocations).toEqual([
      { batchId: first.body.id, grams: 900, cost: 9000 },
      { batchId: second.body.id, grams: 270, cost: 4050 },
    ]);
    expect(
      (await prisma.avocadoEntry.findUniqueOrThrow({ where: { id: second.body.id } })).remaining,
    ).toBe(730);
    await admin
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
    await prisma.avocadoEntry.deleteMany({ where: { userId: admin.id } });
    await ctx.close();
  }
}, 30000);
