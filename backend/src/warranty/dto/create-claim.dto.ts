import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CreateClaimDto {
  @IsString()
  @IsNotEmpty()
  invoiceItemId: string;

  @IsOptional()
  @IsString()
  customerId?: string;

  @IsString()
  @IsNotEmpty()
  issueDescription: string;
}
