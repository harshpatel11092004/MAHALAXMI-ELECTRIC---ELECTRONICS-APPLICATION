import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClaimDto } from './dto/create-claim.dto';
import { UpdateClaimDto } from './dto/update-claim.dto';
import { ClaimStatus } from '@prisma/client';

@Injectable()
export class WarrantyService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Search invoice items by serial_number, customer phone, or invoiceNo.
   * Dynamically calculates live warranty status (`withinWarranty`).
   */
  async lookup(q: string) {
    if (!q || !q.trim()) {
      throw new BadRequestException('Search query is required');
    }

    const searchTerm = q.trim();

    // Query InvoiceItems matching serial number OR invoiceNo OR customer phone
    const items = await this.prisma.invoiceItem.findMany({
      where: {
        OR: [
          { serialNumber: { equals: searchTerm, mode: 'insensitive' } },
          { invoice: { invoiceNo: { contains: searchTerm, mode: 'insensitive' } } },
          { invoice: { customerPhone: { contains: searchTerm, mode: 'insensitive' } } },
        ],
      },
      include: {
        invoice: {
          select: {
            id: true,
            invoiceNo: true,
            date: true,
            customerName: true,
            customerPhone: true,
            customerId: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
            brand: true,
            hsnCode: true,
            warrantyMonths: true,
          },
        },
        warrantyClaims: {
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const now = new Date();

    return items.map((item) => {
      const withinWarranty = item.warrantyEndDate
        ? now <= new Date(item.warrantyEndDate)
        : false;

      return {
        id: item.id,
        invoiceId: item.invoiceId,
        invoiceNo: item.invoice.invoiceNo,
        invoiceDate: item.invoice.date,
        customerName: item.invoice.customerName,
        customerPhone: item.invoice.customerPhone,
        customerId: item.invoice.customerId,
        productId: item.productId,
        productName: item.productName,
        brand: item.product?.brand,
        qty: item.qty,
        rate: item.rate,
        serialNumber: item.serialNumber,
        warrantyStartDate: item.warrantyStartDate,
        warrantyEndDate: item.warrantyEndDate,
        withinWarranty,
        claims: item.warrantyClaims,
      };
    });
  }

  async createClaim(dto: CreateClaimDto, userId: string) {
    const invoiceItem = await this.prisma.invoiceItem.findUnique({
      where: { id: dto.invoiceItemId },
      include: { invoice: true },
    });

    if (!invoiceItem) {
      throw new NotFoundException(`Invoice item with ID ${dto.invoiceItemId} not found`);
    }

    const customerId = dto.customerId || invoiceItem.invoice.customerId || null;

    return this.prisma.warrantyClaim.create({
      data: {
        invoiceItemId: dto.invoiceItemId,
        customerId,
        issueDescription: dto.issueDescription,
        status: ClaimStatus.OPEN,
        createdBy: userId,
      },
      include: {
        invoiceItem: {
          include: {
            invoice: { select: { invoiceNo: true, customerName: true, customerPhone: true } },
            product: { select: { name: true, brand: true } },
          },
        },
        customer: { select: { name: true, phone: true } },
      },
    });
  }

  async findAllClaims(status?: ClaimStatus, customerId?: string) {
    const where: any = {};
    if (status) where.status = status;
    if (customerId) where.customerId = customerId;

    return this.prisma.warrantyClaim.findMany({
      where,
      include: {
        invoiceItem: {
          include: {
            invoice: {
              select: {
                id: true,
                invoiceNo: true,
                date: true,
                customerName: true,
                customerPhone: true,
              },
            },
            product: {
              select: {
                id: true,
                name: true,
                brand: true,
                warrantyMonths: true,
              },
            },
          },
        },
        customer: { select: { id: true, name: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOneClaim(id: string) {
    const claim = await this.prisma.warrantyClaim.findUnique({
      where: { id },
      include: {
        invoiceItem: {
          include: {
            invoice: true,
            product: true,
          },
        },
        customer: true,
      },
    });

    if (!claim) {
      throw new NotFoundException(`Warranty claim with ID ${id} not found`);
    }

    const withinWarranty = claim.invoiceItem.warrantyEndDate
      ? new Date() <= new Date(claim.invoiceItem.warrantyEndDate)
      : false;

    return {
      ...claim,
      withinWarranty,
    };
  }

  async updateClaimStatus(id: string, dto: UpdateClaimDto) {
    const claim = await this.prisma.warrantyClaim.findUnique({ where: { id } });
    if (!claim) {
      throw new NotFoundException(`Warranty claim with ID ${id} not found`);
    }

    return this.prisma.warrantyClaim.update({
      where: { id },
      data: {
        status: dto.status,
        resolutionNote: dto.resolutionNote !== undefined ? dto.resolutionNote : claim.resolutionNote,
      },
      include: {
        invoiceItem: {
          include: {
            invoice: { select: { invoiceNo: true, customerName: true, customerPhone: true } },
            product: { select: { name: true } },
          },
        },
      },
    });
  }
}
