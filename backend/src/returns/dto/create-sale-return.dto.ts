import { IsString, IsNumber, IsArray, ValidateNested, IsOptional, IsPositive, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class SaleReturnItemDto {
  @IsString()
  invoiceItemId: string;

  @IsNumber()
  @IsPositive()
  qty: number;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class CreateSaleReturnDto {
  @IsString()
  invoiceId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaleReturnItemDto)
  items: SaleReturnItemDto[];

  @IsOptional()
  @IsString()
  refundMode?: string; // CASH, UPI, CREDIT
}
