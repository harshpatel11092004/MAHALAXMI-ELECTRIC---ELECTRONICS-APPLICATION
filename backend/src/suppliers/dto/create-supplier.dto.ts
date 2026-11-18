import {
  IsString,
  IsNotEmpty,
  IsOptional,
  Matches,
  MinLength,
  MaxLength,
} from 'class-validator';

export class CreateSupplierDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsString()
  @MinLength(10, { message: 'Phone must be at least 10 digits' })
  @MaxLength(15, { message: 'Phone must not exceed 15 digits' })
  phone: string;

  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, {
    message: 'Invalid GSTIN format. Expected: 22AAAAA0000A1Z5',
  })
  gstin?: string;

  @IsOptional()
  @IsString()
  address?: string;
}
