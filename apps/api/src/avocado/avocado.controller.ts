import { consume, recordEntry, valueLeft } from './stock';
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsUUID, Matches, Max, Min, ValidateIf } from 'class-validator';
import { avocadoQuote, businessDateKey, type AvocadoInput } from '@bekuin/shared';
import { CurrentUser, type JwtPayload } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';

import { avocadoPayments } from '@bekuin/shared';
import { EntryDto, RangeDto, ProfileDto, witaRange } from './finance';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AvocadoSale } from '@prisma/client';

function receipt(s: AvocadoSale) {
  const {
    number,
    name,
    phone,
    address,
    footer,
    payment,
    tendered,
    mode,
    input,
    actualGrams,
    targetGrams,
    recalculate,
    price,
    total,
    createdAt,
  } = s;
  return {
    number,
    name,
    phone,
    address,
    footer,
    payment,
    tendered,
    mode,
    input,
    actualGrams,
    targetGrams,
    recalculate,
    price,
    total,
    createdAt,
  };
}

const shopId = 'alpukat';
class PriceDto {
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) price!: number;
}
class ShopDto extends ProfileDto {
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) price!: number;
  @ApiProperty()
  @Matches(/^(?=.*[^ ])[ -~]{1,32}$/, {
    message: 'Gunakan 1–32 karakter ASCII agar nama dapat dicetak',
  })
  name!: string;
}
class SaleDto extends PriceDto implements AvocadoInput {
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(avocadoPayments)
  payment?: string;
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  tendered?: number;
  @ApiProperty() @IsUUID() requestId!: string;
  @ApiProperty() @IsIn(['KG', 'GRAM', 'NOMINAL']) mode!: AvocadoInput['mode'];
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) input!: number;
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  actualGrams?: number;
  @ApiProperty() @IsBoolean() recalculate!: boolean;
}

@ApiTags('Alpukat')
@ApiBearerAuth()
@Controller('alpukat')
export class AvocadoController {
  constructor(private readonly db: PrismaService) {}
  private async shop(userId: string) {
    const access = await this.db.avocadoAccess.findFirst({
      where: { shopId, userId, user: { isActive: true, mustChangePassword: false } },
      include: { shop: true, user: { select: { role: true } } },
    });
    return access ? { ...access.shop, manager: access.user.role === 'ADMIN' } : undefined;
  }
  private async check(id: string) {
    if (!(await this.shop(id))) throw new ForbiddenException('Tidak ada akses alpukat');
  }
  @Get()
  async settings(@CurrentUser() user: JwtPayload) {
    const shop = await this.shop(user.sub);
    return { shop: shop ?? null };
  }
  private async manager(id: string) {
    if (!(await this.shop(id))?.manager) throw new ForbiddenException('Hanya admin alpukat');
  }
  @Roles('ADMIN')
  @Get('ledger')
  async ledger(@CurrentUser() user: JwtPayload, @Query() range: RangeDto) {
    await this.manager(user.sub);
    const where = { shopId, createdAt: witaRange(range) };
    const [sales, entries] = await this.db.$transaction([
      this.db.avocadoSale.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          number: true,
          createdAt: true,
          total: true,
          cost: true,
          payment: true,
          actualGrams: true,
          targetGrams: true,
        },
      }),
      this.db.avocadoEntry.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          batchId: true,
          grams: true,
          createdAt: true,
          kind: true,
          amount: true,
          payment: true,
          note: true,
        },
      }),
    ]);
    return { sales, entries };
  }
  @Roles('ADMIN')
  @Post('entries')
  async record(@CurrentUser() user: JwtPayload, @Body() dto: EntryDto) {
    return this.db.$transaction((tx) => recordEntry(tx, shopId, user.sub, dto));
  }
  @Get('stock')
  async stock(@CurrentUser() user: JwtPayload) {
    const shop = await this.shop(user.sub);
    if (!shop) throw new ForbiddenException();
    const rows = await this.db.avocadoEntry.findMany({
      where: { shopId, remaining: { gt: 0 } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const grams = rows.reduce((n, r) => n + (r.remaining ?? 0), 0);
    const tracked =
      !!grams ||
      !!(await this.db.avocadoEntry.findFirst({ where: { shopId, remaining: { not: null } } }));
    return {
      tracked,
      grams,
      batches: shop.manager
        ? rows.map((r) => ({
            id: r.id,
            note: r.note,
            createdAt: r.createdAt,
            grams: r.grams,
            remaining: r.remaining,
            value: valueLeft(r, r.remaining ?? 0),
          }))
        : [],
    };
  }
  @Patch()
  async update(@CurrentUser() user: JwtPayload, @Body() dto: ShopDto) {
    const shop = await this.shop(user.sub);
    if (
      !shop ||
      (!shop.manager &&
        (dto.name !== shop.name ||
          dto.address !== undefined ||
          dto.phone !== undefined ||
          dto.footer !== undefined))
    )
      throw new ForbiddenException('Profil hanya untuk admin');
    const updated = await this.db.avocadoShop.update({
      where: { id: shopId },
      data: {
        price: dto.price,
        ...(shop.manager
          ? {
              name: dto.name.trim(),
              phone: dto.phone ?? undefined,
              address: dto.address ?? undefined,
              footer: dto.footer ?? undefined,
            }
          : {}),
      },
    });
    return updated;
  }
  @Get('sales')
  async history(
    @CurrentUser() user: JwtPayload,
    @Query('before') before?: string,
    @Query('search') search?: string,
    @Query('payment') payment?: string,
  ) {
    await this.check(user.sub);
    const rows = await this.db.avocadoSale.findMany({
      where: { shopId, number: { contains: search?.trim().toUpperCase() }, payment },
      ...(before ? { cursor: { number: before }, skip: 1 } : {}),
      orderBy: [{ createdAt: 'desc' }, { number: 'desc' }],
      take: 50,
    });
    return rows.map(receipt);
  }
  @Post('sales')
  async save(@CurrentUser() user: JwtPayload, @Body() dto: SaleDto) {
    const userId = user.sub;
    await this.check(userId);
    const { requestId, price, input, mode, recalculate } = dto;
    const quote = avocadoQuote(dto);
    if (!quote) throw new BadRequestException('Periksa berat dan nominal');
    const payment = dto.payment ?? null;
    const tendered = dto.tendered ?? null;
    if (tendered !== null && (payment !== 'Tunai' || tendered < quote.total))
      throw new BadRequestException('Periksa uang tunai');
    const result = await this.db.$transaction(async (tx) => {
      // Kunci satu usaha sebelum memeriksa retry, harga dan nomor.
      await tx.$queryRaw`SELECT id FROM "AvocadoShop" WHERE id=${shopId} FOR UPDATE`;
      const prior = await tx.avocadoSale.findUnique({
        where: { shopId_userId_requestId: { shopId, userId, requestId } },
      });
      if (prior) {
        if (
          prior.payment !== payment ||
          prior.tendered !== tendered ||
          prior.mode !== mode ||
          prior.input !== input ||
          prior.price !== price ||
          prior.recalculate !== recalculate ||
          prior.actualGrams !== quote.actualGrams
        )
          throw new ConflictException('Transaksi sudah tersimpan dengan data berbeda');
        return prior;
      }
      const shop = await tx.avocadoShop.findUniqueOrThrow({ where: { id: shopId } });
      if (shop.price !== price)
        throw new ConflictException('Harga berubah. Periksa total baru sebelum menyimpan.');
      const stock = await consume(tx, shopId, quote.actualGrams ?? quote.targetGrams ?? 0);
      const createdAt = new Date();
      const date = businessDateKey(createdAt).replaceAll('-', '');
      const key = shopId + ':' + date;
      const { value } = await tx.dailyCounter.upsert({
        where: { key },
        create: { key, value: 1 },
        update: { value: { increment: 1 } },
      });
      return tx.avocadoSale.create({
        data: {
          shopId,
          userId,
          requestId,
          price,
          input,
          mode,
          recalculate,
          ...quote,
          name: shop.name,
          phone: shop.phone,
          address: shop.address,
          footer: shop.footer,
          payment,
          tendered,
          ...stock,
          createdAt,
          number: 'ALP-' + date + '-' + String(value).padStart(4, '0'),
        },
      });
    });
    return receipt(result);
  }
}
