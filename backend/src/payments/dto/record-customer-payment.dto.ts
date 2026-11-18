import { IsNumber, IsOptional, IsString, IsArray, ValidateNested, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CustomerPaymentSplitDto {
  @IsString()
  mode: string;

  @IsNumber()
  @Min(0.01)
  amount: number;
}

export class RecordCustomerPaymentDto {
  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CustomerPaymentSplitDto)
  splits: CustomerPaymentSplitDto[];

  @IsOptional()
  @IsString()
  invoiceId?: string;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  date?: string;
}
