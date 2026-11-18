import { IsDateString, IsOptional, IsString } from 'class-validator';

export class ReportQueryDto {
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  period?: 'daily' | 'weekly' | 'monthly'; // for sales summary grouping

  @IsOptional()
  @IsString()
  format?: 'json' | 'csv' | 'pdf'; // export format
}
