import { IsString, IsOptional, IsNumber, IsArray, ValidateNested, IsEnum, Min, IsPositive } from 'class-validator';
import { Type } from 'class-transformer';

export class CartItemDto {
  @IsString()
  productId: string;

  @IsNumber()
  @IsPositive()
  qty: number;

  @IsNumber()
  @Min(0)
  rate: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  discount?: number; // per-item discount amount in ₹

  @IsNumber()
  @Min(0)
  @IsOptional()
  gstRate?: number; // optional custom/edited GST rate numeric e.g. 0, 5, 12, 18, 28

  @IsOptional()
  @IsString()
  serialNumber?: string;
}

export enum PaymentModeDto {
  CASH = 'CASH',
  UPI = 'UPI',
  CARD = 'CARD',
  CREDIT = 'CREDIT',
}

export enum InvoiceTypeDto {
  TAX_INVOICE = 'TAX_INVOICE',
  BILL_OF_SUPPLY = 'BILL_OF_SUPPLY',
}

export class ConfirmSaleDto {
  @IsOptional()
  @IsEnum(InvoiceTypeDto)
  invoiceType?: InvoiceTypeDto;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CartItemDto)
  items: CartItemDto[];

  @IsOptional()
  @IsString()
  customerId?: string;

  // Walk-in customer snapshot (when customerId not provided)
  @IsOptional()
  @IsString()
  customerName?: string;

  @IsOptional()
  @IsString()
  customerPhone?: string;

  @IsEnum(PaymentModeDto)
  paymentMode: PaymentModeDto;

  @IsNumber()
  @Min(0)
  @IsOptional()
  billDiscount?: number; // whole-bill discount in ₹

  @IsOptional()
  @IsString()
  notes?: string;
}
