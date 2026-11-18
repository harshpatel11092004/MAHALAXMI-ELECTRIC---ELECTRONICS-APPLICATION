import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetCurrentUser } from '../auth/decorators/get-current-user.decorator';
import { WarrantyService } from './warranty.service';
import { CreateClaimDto } from './dto/create-claim.dto';
import { UpdateClaimDto } from './dto/update-claim.dto';
import { ClaimStatus } from '@prisma/client';

@Controller('warranty')
@UseGuards(JwtAuthGuard)
export class WarrantyController {
  constructor(private readonly warrantyService: WarrantyService) {}

  @Get('lookup')
  async lookup(@Query('q') q: string) {
    return this.warrantyService.lookup(q);
  }

  @Post('claims')
  async createClaim(
    @Body() dto: CreateClaimDto,
    @GetCurrentUser('id') userId: string,
  ) {
    return this.warrantyService.createClaim(dto, userId);
  }

  @Get('claims')
  async findAllClaims(
    @Query('status') status?: ClaimStatus,
    @Query('customerId') customerId?: string,
  ) {
    return this.warrantyService.findAllClaims(status, customerId);
  }

  @Get('claims/:id')
  async findOneClaim(@Param('id') id: string) {
    return this.warrantyService.findOneClaim(id);
  }

  @Patch('claims/:id/status')
  async updateClaimStatus(
    @Param('id') id: string,
    @Body() dto: UpdateClaimDto,
  ) {
    return this.warrantyService.updateClaimStatus(id, dto);
  }
}
