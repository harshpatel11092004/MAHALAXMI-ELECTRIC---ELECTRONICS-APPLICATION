import { IsNumber, IsPositive, IsOptional, IsString } from 'class-validator';

export class RecordSupplierPaymentDto {
  @IsNumber()
  @IsPositive({ message: 'Payment amount must be greater than zero' })
  amount: number;

  @IsOptional()
  @IsString()
  purchaseId?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
