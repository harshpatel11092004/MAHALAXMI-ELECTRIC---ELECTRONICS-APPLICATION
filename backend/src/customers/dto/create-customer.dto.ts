import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsNumber,
  IsPositive,
  Matches,
  MinLength,
  MaxLength,
} from 'class-validator';

export class CreateCustomerDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsString()
  @MinLength(10, { message: 'Phone number must be at least 10 digits' })
  @MaxLength(15, { message: 'Phone number must not exceed 15 digits' })
  phone: string;

  @IsOptional()
  @IsString()
  @Matches(
    /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
    {
      message:
        'Invalid GSTIN format. Expected format: 22AAAAA0000A1Z5',
    },
  )
  gstin?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive({ message: 'Credit limit must be a positive number' })
  creditLimit?: number;

  @IsOptional()
  @IsBoolean()
  whatsappOptIn?: boolean;
}
