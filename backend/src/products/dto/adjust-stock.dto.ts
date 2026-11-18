import { IsNotEmpty, IsNumber, IsString, MinLength, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class AdjustStockDto {
  @Type(() => Number)
  @IsNumber()
  qty: number;

  @IsNotEmpty()
  @IsString()
  @MinLength(5, { message: 'Reason must be at least 5 characters long' })
  reason: string;

  @IsOptional()
  @IsString()
  movementDate?: string;
}
