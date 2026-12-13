import { BadRequestException, ConflictException } from '@nestjs/common';
import type { AvocadoEntry, Prisma } from '@prisma/client';
import type { EntryDto } from './finance';

export function valueLeft(batch: Pick<AvocadoEntry, 'amount' | 'grams'>, grams: number) {
  if (!batch.grams) throw new BadRequestException('Batch tidak valid');
  // Pembulatan saldo kumulatif mencegah sisa rupiah ketika batch habis.
  const weight = BigInt(batch.grams);
  return Number((BigInt(batch.amount) * BigInt(grams) + weight / 2n) / weight);
}
async function take(tx: Prisma.TransactionClient, batch: AvocadoEntry, grams: number) {
  const remaining = (batch.remaining ?? 0) - grams;
  if (remaining < 0) throw new ConflictException('Berat melebihi sisa batch');
  await tx.avocadoEntry.update({ where: { id: batch.id }, data: { remaining } });
  return valueLeft(batch, remaining + grams) - valueLeft(batch, remaining);
}
export async function consume(tx: Prisma.TransactionClient, shopId: string, grams: number) {
  const batches = await tx.avocadoEntry.findMany({
    where: { shopId, remaining: { gt: 0 } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  if (
    !batches.length &&
    !(await tx.avocadoEntry.findFirst({ where: { shopId, remaining: { not: null } } }))
  )
    return { cost: null };
  let cost = 0;
  const allocations = [];
  for (const batch of batches) {
    const used = Math.min(batch.remaining ?? 0, grams);
    const amount = await take(tx, batch, used);
    allocations.push({ batchId: batch.id, grams: used, cost: amount });
    cost += amount;
    grams -= used;
    if (!grams) break;
  }
  if (grams) throw new ConflictException('Stok kurang. Catat pembelian buah dahulu.');
  if (cost > 2147483647) throw new BadRequestException('Modal melebihi batas');
  return { cost, allocations };
}
export async function recordEntry(
  tx: Prisma.TransactionClient,
  shopId: string,
  userId: string,
  dto: EntryDto,
) {
  await tx.$queryRaw`SELECT id FROM "AvocadoShop" WHERE id=${shopId} FOR UPDATE`;
  const { requestId, kind, note, payment } = dto;
  const grams = dto.grams ?? null;
  const batchId = dto.batchId ?? null;
  const stock = kind === 'Beli buah' || kind === 'Stok awal';
  const loss = kind === 'Rusak';
  if ((stock || loss) !== !!grams || loss !== !!batchId || (loss ? dto.amount !== 0 : !dto.amount))
    throw new BadRequestException('Periksa nilai dan berat catatan');
  const key = { shopId, userId, requestId };
  const prior = await tx.avocadoEntry.findUnique({ where: { shopId_userId_requestId: key } });
  if (prior) {
    if (
      prior.kind !== kind ||
      (!loss && prior.amount !== dto.amount) ||
      prior.payment !== payment ||
      prior.note !== note ||
      prior.grams !== grams ||
      prior.batchId !== batchId
    )
      throw new ConflictException('Catatan sudah tersimpan');
    return prior;
  }
  let amount = dto.amount;
  if (batchId && grams) {
    const batch = await tx.avocadoEntry.findFirst({
      where: { shopId, id: batchId, remaining: { gt: 0 } },
    });
    if (!batch) throw new ConflictException('Batch tidak tersedia');
    amount = await take(tx, batch, grams);
  }
  return tx.avocadoEntry.create({
    data: {
      ...key,
      kind,
      note,
      payment,
      grams,
      batchId,
      amount,
      remaining: stock ? grams : null,
      createdAt: new Date(),
    },
  });
}
