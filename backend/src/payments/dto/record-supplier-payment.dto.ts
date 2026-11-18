import { IsNumber, IsOptional, IsString, IsArray, ValidateNested, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class SupplierPaymentSplitDto {
  @IsString()
  mode: string;

  @IsNumber()
  @Min(0.01)
  amount: number;
}

export class RecordSupplierPaymentDto {
  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupplierPaymentSplitDto)
  splits: SupplierPaymentSplitDto[];

  @IsOptional()
  @IsString()
  purchaseId?: string;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  date?: string;
}
