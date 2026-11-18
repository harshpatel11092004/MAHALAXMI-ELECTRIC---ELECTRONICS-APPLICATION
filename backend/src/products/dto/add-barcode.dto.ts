import { IsNotEmpty, IsString, IsOptional, IsBoolean } from 'class-validator';

export class AddBarcodeDto {
  @IsNotEmpty()
  @IsString()
  barcode: string;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}
