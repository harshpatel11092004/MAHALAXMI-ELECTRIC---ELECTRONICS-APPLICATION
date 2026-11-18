import { IsNumber, IsOptional, IsString, IsArray, ValidateNested, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class PaymentSplitDto {
  @IsString()
  mode: string; // CASH, UPI, CARD, CREDIT

  @IsNumber()
  @Min(0.01)
  amount: number;
}

export class RecordInvoicePaymentDto {
  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentSplitDto)
  splits: PaymentSplitDto[];

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  date?: string;
}
