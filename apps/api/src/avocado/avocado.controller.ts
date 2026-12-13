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

const shopId = 'alpukat';
class PriceDto {
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) price!: number;
}
class ShopDto extends PriceDto {
  @ApiProperty()
  @Matches(/^(?=.*[^ ])[ -~]{1,32}$/, {
    message: 'Gunakan 1–32 karakter ASCII agar nama dapat dicetak',
  })
  name!: string;
}
class SaleDto extends PriceDto implements AvocadoInput {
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
      include: { shop: true },
    });
    return access?.shop;
  }
  private async check(id: string) {
    if (!(await this.shop(id))) throw new ForbiddenException('Tidak ada akses alpukat');
  }
  @Get()
  async settings(@CurrentUser() user: JwtPayload) {
    return { shop: (await this.shop(user.sub)) ?? null };
  }
  @Patch()
  async update(@CurrentUser() user: JwtPayload, @Body() dto: ShopDto) {
    await this.check(user.sub);
    return this.db.avocadoShop.update({
      where: { id: shopId },
      data: { name: dto.name.trim(), price: dto.price },
    });
  }
  @Get('sales')
  async history(@CurrentUser() user: JwtPayload, @Query('before') before?: string) {
    await this.check(user.sub);
    return this.db.avocadoSale.findMany({
      where: { shopId },
      ...(before ? { cursor: { number: before }, skip: 1 } : {}),
      orderBy: [{ createdAt: 'desc' }, { number: 'desc' }],
      take: 50,
    });
  }
  @Post('sales')
  async save(@CurrentUser() user: JwtPayload, @Body() dto: SaleDto) {
    const userId = user.sub;
    await this.check(userId);
    const { requestId, price, input, mode, recalculate } = dto;
    const quote = avocadoQuote(dto);
    if (!quote) throw new BadRequestException('Periksa berat dan nominal');
    return this.db.$transaction(async (tx) => {
      // Kunci satu usaha sebelum memeriksa retry, harga dan nomor.
      await tx.$queryRaw`SELECT id FROM "AvocadoShop" WHERE id=${shopId} FOR UPDATE`;
      const prior = await tx.avocadoSale.findUnique({
        where: { shopId_userId_requestId: { shopId, userId, requestId } },
      });
      if (prior) {
        if (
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
          createdAt,
          number: 'ALP-' + date + '-' + String(value).padStart(4, '0'),
        },
      });
    });
  }
}
