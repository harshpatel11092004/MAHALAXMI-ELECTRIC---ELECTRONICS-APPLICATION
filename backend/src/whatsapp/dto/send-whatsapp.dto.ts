import { IsBoolean, IsOptional } from 'class-validator';

export class SendWhatsappDto {
  @IsOptional()
  @IsBoolean()
  force?: boolean;
}

