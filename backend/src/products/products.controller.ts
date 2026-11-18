import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
  Delete,
  UseGuards,
  Req,
  ForbiddenException,
  Res,
  Header,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { AddBarcodeDto } from './dto/add-barcode.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { Response } from 'express';

@Controller('products')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get('low-stock')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  getLowStockProducts() {
    return this.productsService.getLowStockProducts();
  }

  @Get('csv-template')
  @Roles(Role.ADMIN)
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="products_template.csv"')
  getCsvTemplate(@Res() res: Response) {
    const csv = this.productsService.getCsvTemplate();
    return res.send(csv);
  }

  @Get('search')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  search(@Query('q') q: string) {
    return this.productsService.search(q);
  }

  @Get('barcode/:barcode')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  findByBarcode(@Param('barcode') barcode: string) {
    return this.productsService.findByBarcode(barcode);
  }

  @Post()
  @Roles(Role.ADMIN, Role.STAFF)
  create(@Body() dto: CreateProductDto, @Req() req: any) {
    return this.productsService.create(dto, req.user.userId);
  }

  @Get()
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  findAll(
    @Query('search') search?: string,
    @Query('categoryId') categoryId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('activeOnly') activeOnly?: string,
    @Query('lowStockOnly') lowStockOnly?: string,
  ) {
    return this.productsService.findAll({
      search,
      categoryId,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
      activeOnly: activeOnly === 'true',
      lowStockOnly: lowStockOnly === 'true',
    });
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.STAFF)
  update(@Param('id') id: string, @Body() dto: UpdateProductDto, @Req() req: any) {
    const userRole: Role = req.user.role;
    // STAFF restrictions: cannot alter sellingPrice, purchasePrice, or gstRate
    if (userRole === Role.STAFF) {
      if (
        dto.sellingPrice !== undefined ||
        dto.purchasePrice !== undefined ||
        dto.gstRate !== undefined
      ) {
        throw new ForbiddenException(
          'Staff members are not authorized to alter selling price, purchase price, or GST rate',
        );
      }
    }
    return this.productsService.update(id, dto, req.user.userId);
  }

  @Post(':id/deactivate')
  @Roles(Role.ADMIN)
  deactivate(@Param('id') id: string) {
    return this.productsService.deactivate(id);
  }

  @Post(':id/reactivate')
  @Roles(Role.ADMIN)
  reactivate(@Param('id') id: string) {
    return this.productsService.reactivate(id);
  }

  @Get(':id/barcodes')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  getBarcodes(@Param('id') productId: string) {
    return this.productsService.getBarcodes(productId);
  }

  @Post(':id/barcodes')
  @Roles(Role.ADMIN, Role.STAFF)
  addBarcode(@Param('id') productId: string, @Body() dto: AddBarcodeDto) {
    return this.productsService.addBarcode(productId, dto);
  }

  @Delete(':id/barcodes/:bid')
  @Roles(Role.ADMIN)
  removeBarcode(@Param('id') productId: string, @Param('bid') barcodeId: string) {
    return this.productsService.removeBarcode(productId, barcodeId);
  }

  @Post(':id/adjust')
  @Roles(Role.ADMIN)
  adjustStock(@Param('id') productId: string, @Body() dto: AdjustStockDto, @Req() req: any) {
    return this.productsService.adjustStock(productId, dto, req.user.userId);
  }

  @Get(':id/movements')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  getStockMovements(
    @Param('id') productId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.productsService.getStockMovements(productId, {
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Post('bulk-import')
  @Roles(Role.ADMIN)
  async bulkImport(
    @Body() body: { csvData: string; confirm?: boolean },
    @Req() req: any,
  ) {
    if (!body.csvData) {
      throw new ForbiddenException('csvData string field is required');
    }
    const { validRows, invalidRows } = await this.productsService.parseAndValidateCsv(body.csvData);

    if (body.confirm) {
      const result = await this.productsService.executeBulkImport(validRows, req.user.userId);
      return { ...result, invalidRows };
    }

    return { validRows, invalidRows };
  }

  @Post('reconcile/:id')
  @Roles(Role.ADMIN)
  reconcileStock(@Param('id') id: string) {
    return this.productsService.reconcileStock(id);
  }
}
