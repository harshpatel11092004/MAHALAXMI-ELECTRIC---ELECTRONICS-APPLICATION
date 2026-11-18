import { IsString, IsNumber, IsArray, ValidateNested, IsOptional, IsPositive } from 'class-validator';
import { Type } from 'class-transformer';

export class PurchaseReturnItemDto {
  @IsString()
  purchaseItemId: string;

  @IsNumber()
  @IsPositive()
  qty: number;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class CreatePurchaseReturnDto {
  @IsString()
  purchaseId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PurchaseReturnItemDto)
  items: PurchaseReturnItemDto[];
}
