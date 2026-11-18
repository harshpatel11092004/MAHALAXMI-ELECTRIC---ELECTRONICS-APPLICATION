import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const categories = await this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { products: true } },
      },
    });
    return { categories };
  }

  async findOne(id: string) {
    const category = await this.prisma.category.findUnique({
      where: { id },
      include: {
        _count: { select: { products: true } },
      },
    });
    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }
    return { category };
  }

  async create(dto: CreateCategoryDto) {
    const nameTrimmed = dto.name.trim();
    const existing = await this.prisma.category.findFirst({
      where: { name: { equals: nameTrimmed, mode: 'insensitive' } },
    });
    if (existing) {
      throw new ConflictException(`Category "${nameTrimmed}" already exists`);
    }

    const category = await this.prisma.category.create({
      data: { name: nameTrimmed },
    });
    return { category };
  }

  async update(id: string, dto: UpdateCategoryDto) {
    await this.findOne(id);
    const nameTrimmed = dto.name?.trim();

    if (nameTrimmed) {
      const dup = await this.prisma.category.findFirst({
        where: { name: { equals: nameTrimmed, mode: 'insensitive' }, NOT: { id } },
      });
      if (dup) {
        throw new ConflictException(`Another category with name "${nameTrimmed}" already exists`);
      }
    }

    const category = await this.prisma.category.update({
      where: { id },
      data: {
        ...(nameTrimmed && { name: nameTrimmed }),
      },
    });
    return { category };
  }

  async remove(id: string) {
    const { category } = await this.findOne(id);
    if (category._count.products > 0) {
      throw new BadRequestException(
        `Cannot delete category "${category.name}" because it has ${category._count.products} assigned products. Reassign or delete products first.`,
      );
    }

    await this.prisma.category.delete({ where: { id } });
    return { message: `Category "${category.name}" deleted successfully` };
  }
}
