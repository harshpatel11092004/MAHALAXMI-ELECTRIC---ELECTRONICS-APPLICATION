import { IsNumber, IsPositive, IsOptional, IsString } from 'class-validator';

export class RecordPaymentDto {
  @IsNumber()
  @IsPositive({ message: 'Payment amount must be greater than zero' })
  amount: number;

  @IsOptional()
  @IsString()
  note?: string;
}
