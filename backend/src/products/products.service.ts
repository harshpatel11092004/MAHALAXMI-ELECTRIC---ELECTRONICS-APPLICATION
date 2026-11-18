import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { AddBarcodeDto } from './dto/add-barcode.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { GstRate, MovementType } from '@prisma/client';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Create ───────────────────────────────────────────────────────────────────

  async create(dto: CreateProductDto, userId: string) {
    let warning: string | undefined = undefined;

    // 1. Check duplicate barcode if supplied
    if (dto.barcode && dto.barcode.trim()) {
      const barcodeClean = dto.barcode.trim();
      const existingBarcode = await this.prisma.productBarcode.findUnique({
        where: { barcode: barcodeClean },
        include: { product: { select: { name: true } } },
      });
      if (existingBarcode) {
        throw new ConflictException(
          `A product with barcode "${barcodeClean}" already exists (${existingBarcode.product.name})`,
        );
      }
    }

    // 2. Soft warn on same name + brand
    const nameClean = dto.name.trim();
    if (dto.brand && dto.brand.trim()) {
      const dupBrand = await this.prisma.product.findFirst({
        where: {
          name: { equals: nameClean, mode: 'insensitive' },
          brand: { equals: dto.brand.trim(), mode: 'insensitive' },
          isActive: true,
        },
      });
      if (dupBrand) {
        warning = `A product with the same name "${nameClean}" and brand "${dto.brand.trim()}" already exists`;
      }
    }

    // 3. Check selling price < purchase price soft warn
    const pPrice = dto.purchasePrice ?? 0;
    if (dto.sellingPrice < pPrice) {
      const priceWarn = `Selling price (₹${dto.sellingPrice}) is below purchase price (₹${pPrice})`;
      warning = warning ? `${warning}. ${priceWarn}` : priceWarn;
    }

    const openingStockQty = dto.openingStock ?? 0;

    const result = await this.prisma.$transaction(async (tx) => {
      // Create Product
      const product = await tx.product.create({
        data: {
          name: nameClean,
          categoryId: dto.categoryId || null,
          brand: dto.brand?.trim() || null,
          hsnCode: dto.hsnCode?.trim() || null,
          purchaseUnit: dto.purchaseUnit ?? 'pcs',
          sellingUnit: dto.sellingUnit ?? 'pcs',
          conversionFactor: dto.conversionFactor ?? 1,
          purchasePrice: pPrice,
          sellingPrice: dto.sellingPrice,
          gstRate: dto.gstRate ?? GstRate.GST_0,
          currentStock: openingStockQty,
          reorderLevel: dto.reorderLevel ?? 0,
          warrantyMonths: dto.warrantyMonths ?? 0,
          parentProductId: dto.parentProductId || null,
          isActive: dto.isActive ?? true,
        },
      });

      // Create Barcode if provided
      if (dto.barcode && dto.barcode.trim()) {
        await tx.productBarcode.create({
          data: {
            productId: product.id,
            barcode: dto.barcode.trim(),
            isPrimary: true,
          },
        });
      }

      // Create Opening Stock Movement if > 0 or < 0
      if (openingStockQty !== 0) {
        await tx.stockMovement.create({
          data: {
            productId: product.id,
            type: MovementType.OPENING_STOCK,
            qty: openingStockQty,
            movementDate: dto.openingStockDate ? new Date(dto.openingStockDate) : new Date(),
            note: 'Initial Opening Stock',
            createdBy: userId,
          },
        });
      }

      return product;
    });

    const fullProduct = await this.findOne(result.id);
    return { product: fullProduct.product, warning };
  }

  // ── List / Search ─────────────────────────────────────────────────────────────

  async findAll(query: {
    search?: string;
    categoryId?: string;
    page?: number;
    limit?: number;
    activeOnly?: boolean;
    lowStockOnly?: boolean;
  }) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (query.activeOnly) {
      where.isActive = true;
    }

    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }

    if (query.search && query.search.trim()) {
      const q = query.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { brand: { contains: q, mode: 'insensitive' } },
        { hsnCode: { contains: q, mode: 'insensitive' } },
        { barcodes: { some: { barcode: { contains: q } } } },
      ];
    }

    let products = await this.prisma.product.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        category: true,
        barcodes: true,
        _count: { select: { movements: true } },
      },
    });

    // Filter low stock if requested
    if (query.lowStockOnly) {
      products = products.filter((p) => p.currentStock <= p.reorderLevel);
    }

    const total = products.length;
    const paginated = products.slice(skip, skip + limit);

    return {
      products: paginated,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  // Quick-lookup by name, brand, or barcode
  async search(q: string) {
    if (!q || q.trim().length < 1) return { products: [] };
    const term = q.trim();

    const products = await this.prisma.product.findMany({
      where: {
        isActive: true,
        OR: [
          { name: { contains: term, mode: 'insensitive' } },
          { brand: { contains: term, mode: 'insensitive' } },
          { barcodes: { some: { barcode: { contains: term } } } },
        ],
      },
      take: 12,
      orderBy: { name: 'asc' },
      include: {
        barcodes: true,
        category: { select: { id: true, name: true } },
      },
    });

    return { products };
  }

  // Lookup by exact barcode
  async findByBarcode(barcode: string) {
    if (!barcode) return { product: null };
    const barcodeRecord = await this.prisma.productBarcode.findUnique({
      where: { barcode: barcode.trim() },
      include: {
        product: {
          include: {
            category: true,
            barcodes: true,
          },
        },
      },
    });

    return { product: barcodeRecord?.product || null };
  }

  // ── Find One ─────────────────────────────────────────────────────────────────

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        barcodes: { orderBy: { isPrimary: 'desc' } },
        parentProduct: { select: { id: true, name: true } },
        variants: { select: { id: true, name: true, currentStock: true } },
        movements: {
          take: 5,
          orderBy: { movementDate: 'desc' },
        },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    return { product };
  }

  // ── Update ───────────────────────────────────────────────────────────────────

  async update(id: string, dto: UpdateProductDto, userId: string) {
    const { product: existing } = await this.findOne(id);
    let warning: string | undefined = undefined;

    const newPurchasePrice = dto.purchasePrice ?? existing.purchasePrice;
    const newSellingPrice = dto.sellingPrice ?? existing.sellingPrice;

    if (newSellingPrice < newPurchasePrice) {
      warning = `Selling price (₹${newSellingPrice}) is below purchase price (₹${newPurchasePrice})`;
    }

    const nameClean = dto.name !== undefined ? dto.name.trim() : existing.name;

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: nameClean }),
        ...(dto.categoryId !== undefined && { categoryId: dto.categoryId || null }),
        ...(dto.brand !== undefined && { brand: dto.brand?.trim() || null }),
        ...(dto.hsnCode !== undefined && { hsnCode: dto.hsnCode?.trim() || null }),
        ...(dto.purchaseUnit !== undefined && { purchaseUnit: dto.purchaseUnit }),
        ...(dto.sellingUnit !== undefined && { sellingUnit: dto.sellingUnit }),
        ...(dto.conversionFactor !== undefined && { conversionFactor: dto.conversionFactor }),
        ...(dto.purchasePrice !== undefined && { purchasePrice: dto.purchasePrice }),
        ...(dto.sellingPrice !== undefined && { sellingPrice: dto.sellingPrice }),
        ...(dto.gstRate !== undefined && { gstRate: dto.gstRate }),
        ...(dto.reorderLevel !== undefined && { reorderLevel: dto.reorderLevel }),
        ...(dto.warrantyMonths !== undefined && { warrantyMonths: dto.warrantyMonths }),
        ...(dto.parentProductId !== undefined && { parentProductId: dto.parentProductId || null }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });

    const fullProduct = await this.findOne(updated.id);
    return { product: fullProduct.product, warning };
  }

  // ── Deactivate / Reactivate ──────────────────────────────────────────────────

  async deactivate(id: string) {
    const { product } = await this.findOne(id);
    let warning: string | undefined = undefined;

    if (product.currentStock > 0) {
      warning = `Product has non-zero stock (${product.currentStock} ${product.sellingUnit}). Deactivating will hide it from billing and purchase search.`;
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: { isActive: false },
    });

    return { product: updated, warning };
  }

  async reactivate(id: string) {
    await this.findOne(id);
    const updated = await this.prisma.product.update({
      where: { id },
      data: { isActive: true },
    });
    return { product: updated, message: 'Product reactivated successfully' };
  }

  // ── Barcodes ──────────────────────────────────────────────────────────────────

  async getBarcodes(productId: string) {
    await this.findOne(productId);
    const barcodes = await this.prisma.productBarcode.findMany({
      where: { productId },
      orderBy: { isPrimary: 'desc' },
    });
    return { barcodes };
  }

  async addBarcode(productId: string, dto: AddBarcodeDto) {
    await this.findOne(productId);
    const barcodeClean = dto.barcode.trim();

    const existing = await this.prisma.productBarcode.findUnique({
      where: { barcode: barcodeClean },
      include: { product: { select: { name: true } } },
    });

    if (existing) {
      throw new ConflictException(
        `Barcode "${barcodeClean}" is already assigned to product "${existing.product.name}"`,
      );
    }

    if (dto.isPrimary) {
      // Unset current primary barcodes for this product
      await this.prisma.productBarcode.updateMany({
        where: { productId, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    const barcode = await this.prisma.productBarcode.create({
      data: {
        productId,
        barcode: barcodeClean,
        isPrimary: dto.isPrimary ?? false,
      },
    });

    return { barcode };
  }

  async removeBarcode(productId: string, barcodeId: string) {
    const barcode = await this.prisma.productBarcode.findUnique({
      where: { id: barcodeId },
    });
    if (!barcode || barcode.productId !== productId) {
      throw new NotFoundException(`Barcode with ID ${barcodeId} not found for this product`);
    }

    await this.prisma.productBarcode.delete({ where: { id: barcodeId } });
    return { message: 'Barcode removed successfully' };
  }

  // ── Stock Adjustments ─────────────────────────────────────────────────────────

  async adjustStock(productId: string, dto: AdjustStockDto, userId: string) {
    const { product } = await this.findOne(productId);

    if (dto.qty === 0) {
      throw new BadRequestException('Adjustment quantity must be non-zero (+ or -)');
    }

    const newStock = product.currentStock + dto.qty;

    const result = await this.prisma.$transaction(async (tx) => {
      // Record adjustment movement
      const movement = await tx.stockMovement.create({
        data: {
          productId,
          type: MovementType.ADJUSTMENT,
          qty: dto.qty,
          note: dto.reason,
          movementDate: dto.movementDate ? new Date(dto.movementDate) : new Date(),
          createdBy: userId,
        },
      });

      // Update product current stock
      const updatedProduct = await tx.product.update({
        where: { id: productId },
        data: { currentStock: newStock },
      });

      return { movement, updatedProduct };
    });

    const isLowStock = result.updatedProduct.currentStock <= result.updatedProduct.reorderLevel;

    return {
      product: result.updatedProduct,
      movement: result.movement,
      isLowStock,
      message: `Stock adjusted by ${dto.qty > 0 ? '+' : ''}${dto.qty}. New stock: ${newStock} ${product.sellingUnit}`,
    };
  }

  // ── Stock Movements & Running Balance ─────────────────────────────────────────

  async getStockMovements(productId: string, query: { page?: number; limit?: number }) {
    await this.findOne(productId);

    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const skip = (page - 1) * limit;

    // Fetch all movements ordered ascending to compute cumulative running balance
    const allMovements = await this.prisma.stockMovement.findMany({
      where: { productId },
      orderBy: [{ movementDate: 'asc' }, { createdAt: 'asc' }],
    });

    let cumulative = 0;
    const movementsWithBalance = allMovements.map((m) => {
      cumulative += m.qty;
      return {
        ...m,
        runningBalance: cumulative,
      };
    });

    // Reverse for displaying latest first
    const reversed = movementsWithBalance.reverse();

    const total = reversed.length;
    const paginated = reversed.slice(skip, skip + limit);

    return {
      movements: paginated,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  // ── Low Stock Products ────────────────────────────────────────────────────────

  async getLowStockProducts() {
    const activeProducts = await this.prisma.product.findMany({
      where: { isActive: true },
      include: {
        category: true,
        barcodes: true,
      },
    });

    const lowStock = activeProducts.filter((p) => p.currentStock <= p.reorderLevel);

    // Sort most critical first (ratio currentStock / (reorderLevel || 1))
    lowStock.sort((a, b) => {
      const ratioA = a.reorderLevel > 0 ? a.currentStock / a.reorderLevel : a.currentStock;
      const ratioB = b.reorderLevel > 0 ? b.currentStock / b.reorderLevel : b.currentStock;
      return ratioA - ratioB;
    });

    return { products: lowStock, count: lowStock.length };
  }

  // ── Bulk CSV Import ───────────────────────────────────────────────────────────

  getCsvTemplate(): string {
    return [
      'name,category,brand,hsnCode,purchaseUnit,sellingUnit,conversionFactor,purchasePrice,sellingPrice,gstRate,reorderLevel,warrantyMonths,openingStock,barcode',
      'Surf Excel 1kg,Grocery,Unilever,3402,pcs,pcs,1,120,150,GST_18,10,0,50,8901030000001',
      'Copper Wire 90m,Electricals,Havells,8544,coil,meter,90,1800,25,GST_18,5,12,10,8901030000002',
    ].join('\n');
  }

  async parseAndValidateCsv(csvContent: string) {
    const lines = csvContent.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      throw new BadRequestException('CSV file is empty or missing data rows');
    }

    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());

    const validRows: any[] = [];
    const invalidRows: { row: number; data: any; reason: string }[] = [];

    const existingBarcodes = new Set(
      (await this.prisma.productBarcode.findMany({ select: { barcode: true } })).map((b) => b.barcode),
    );
    const existingCategories = new Map(
      (await this.prisma.category.findMany()).map((c) => [c.name.toLowerCase(), c.id]),
    );

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim());
      if (cols.length < 2) continue; // Skip blank lines

      const rowObj: any = {};
      headers.forEach((h, idx) => {
        rowObj[h] = cols[idx] || '';
      });

      const name = rowObj['name'];
      const barcode = rowObj['barcode'];
      const sellingPrice = parseFloat(rowObj['sellingprice'] || '0');

      if (!name) {
        invalidRows.push({ row: i + 1, data: rowObj, reason: 'Product name is required' });
        continue;
      }

      if (isNaN(sellingPrice) || sellingPrice < 0) {
        invalidRows.push({ row: i + 1, data: rowObj, reason: 'Valid sellingPrice is required' });
        continue;
      }

      if (barcode && existingBarcodes.has(barcode)) {
        invalidRows.push({ row: i + 1, data: rowObj, reason: `Barcode "${barcode}" already exists in database` });
        continue;
      }

      // Check category
      let categoryId: string | undefined = undefined;
      const catName = rowObj['category'];
      if (catName) {
        categoryId = existingCategories.get(catName.toLowerCase());
      }

      const validRow = {
        name,
        categoryId,
        categoryName: catName || null,
        brand: rowObj['brand'] || null,
        hsnCode: rowObj['hsncode'] || null,
        purchaseUnit: rowObj['purchaseunit'] || 'pcs',
        sellingUnit: rowObj['sellingunit'] || 'pcs',
        conversionFactor: parseFloat(rowObj['conversionfactor'] || '1') || 1,
        purchasePrice: parseFloat(rowObj['purchaseprice'] || '0') || 0,
        sellingPrice,
        gstRate: (['GST_0', 'GST_5', 'GST_12', 'GST_18', 'GST_28'].includes(rowObj['gstrate']?.toUpperCase())
          ? rowObj['gstrate'].toUpperCase()
          : 'GST_0') as GstRate,
        reorderLevel: parseFloat(rowObj['reorderlevel'] || '0') || 0,
        warrantyMonths: parseInt(rowObj['warrantymonths'] || '0') || 0,
        openingStock: parseFloat(rowObj['openingstock'] || '0') || 0,
        barcode: barcode || null,
      };

      if (barcode) existingBarcodes.add(barcode);
      validRows.push(validRow);
    }

    return { validRows, invalidRows };
  }

  async executeBulkImport(validRows: any[], userId: string) {
    let importedCount = 0;

    for (const row of validRows) {
      // Auto-create category if needed
      let catId = row.categoryId;
      if (!catId && row.categoryName) {
        const cat = await this.prisma.category.upsert({
          where: { name: row.categoryName },
          update: {},
          create: { name: row.categoryName },
        });
        catId = cat.id;
      }

      await this.prisma.$transaction(async (tx) => {
        const product = await tx.product.create({
          data: {
            name: row.name,
            categoryId: catId || null,
            brand: row.brand,
            hsnCode: row.hsnCode,
            purchaseUnit: row.purchaseUnit,
            sellingUnit: row.sellingUnit,
            conversionFactor: row.conversionFactor,
            purchasePrice: row.purchasePrice,
            sellingPrice: row.sellingPrice,
            gstRate: row.gstRate,
            currentStock: row.openingStock,
            reorderLevel: row.reorderLevel,
            warrantyMonths: row.warrantyMonths,
          },
        });

        if (row.barcode) {
          await tx.productBarcode.create({
            data: {
              productId: product.id,
              barcode: row.barcode,
              isPrimary: true,
            },
          });
        }

        if (row.openingStock !== 0) {
          await tx.stockMovement.create({
            data: {
              productId: product.id,
              type: MovementType.OPENING_STOCK,
              qty: row.openingStock,
              note: 'CSV Bulk Import Opening Stock',
              createdBy: userId,
            },
          });
        }
      });

      importedCount++;
    }

    return { message: `Successfully imported ${importedCount} products`, importedCount };
  }

  // ── Stock Reconciliation ──────────────────────────────────────────────────────

  async reconcileStock(productId: string) {
    const { product } = await this.findOne(productId);

    const movements = await this.prisma.stockMovement.findMany({
      where: { productId },
    });

    const calculatedSum = movements.reduce((acc, m) => acc + m.qty, 0);

    const drift = calculatedSum - product.currentStock;

    if (drift !== 0) {
      await this.prisma.product.update({
        where: { id: productId },
        data: { currentStock: calculatedSum },
      });
    }

    return {
      productId,
      productName: product.name,
      previousStock: product.currentStock,
      reconciledStock: calculatedSum,
      drift,
      message: drift === 0 ? 'Stock is perfectly in sync' : `Corrected stock drift of ${drift}`,
    };
  }
}
