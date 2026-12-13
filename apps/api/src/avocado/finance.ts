import { BadRequestException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsUUID, Max, Min, Matches, IsOptional, IsDateString } from 'class-validator';
import { avocadoPayments, avocadoKinds } from '@bekuin/shared';

export class EntryDto {
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(2147483647) grams?: number;
  @ApiPropertyOptional() @IsOptional() @Matches(/^[a-z0-9]{1,40}$/) batchId?: string;
  @ApiProperty() @IsUUID() requestId!: string;
  @ApiProperty() @IsIn(avocadoPayments) payment!: string;
  @ApiProperty() @IsIn(avocadoKinds) kind!: string;
  @ApiProperty() @IsInt() @Min(0) @Max(2147483647) amount!: number;
  @ApiProperty() @Matches(/^(?=.*\S)[^\r\n]{1,100}$/) note!: string;
}
export class RangeDto {
  @ApiProperty() @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) from!: string;
  @ApiProperty() @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) to!: string;
}
export class ProfileDto {
  @ApiPropertyOptional() @IsOptional() @Matches(/^[0-9 +()-]{0,26}$/) phone?: string;
  @ApiPropertyOptional() @IsOptional() @Matches(/^[ -~]{0,32}$/) address?: string;
  @ApiPropertyOptional() @IsOptional() @Matches(/^[ -~]{0,32}$/) footer?: string;
}
export function witaRange({ from, to }: RangeDto) {
  const gte = new Date(from + 'T00:00:00+08:00');
  const lt = new Date(new Date(to + 'T00:00:00+08:00').getTime() + 86400000);
  if (!(lt > gte) || lt.getTime() - gte.getTime() > 366 * 86400000)
    throw new BadRequestException('Pilih rentang 1–366 hari');
  return { gte, lt };
}
