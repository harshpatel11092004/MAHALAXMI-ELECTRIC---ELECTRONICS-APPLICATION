import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ClaimStatus } from '@prisma/client';

export class UpdateClaimDto {
  @IsEnum(ClaimStatus)
  status: ClaimStatus;

  @IsOptional()
  @IsString()
  resolutionNote?: string;
}
