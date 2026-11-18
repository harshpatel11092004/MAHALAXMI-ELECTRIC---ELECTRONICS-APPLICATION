import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { ExpenseQueryDto } from './dto/expense-query.dto';
import { ExpenseCategory } from '@prisma/client';

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateExpenseDto, userId: string) {
    if (dto.amount <= 0) {
      throw new BadRequestException('Expense amount must be greater than zero');
    }

    const expenseDate = dto.date ? new Date(dto.date) : new Date();

    return this.prisma.expense.create({
      data: {
        category: dto.category,
        customCategory: dto.customCategory || null,
        amount: dto.amount,
        date: expenseDate,
        note: dto.note || null,
        createdBy: userId,
      },
    });
  }

  async findAll(query: ExpenseQueryDto) {
    const page = query.page ? Number(query.page) : 1;
    const limit = query.limit ? Number(query.limit) : 20;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (query.category) {
      where.category = query.category;
    }

    if (query.startDate || query.endDate) {
      where.date = {};
      if (query.startDate) {
        where.date.gte = new Date(query.startDate);
      }
      if (query.endDate) {
        where.date.lte = new Date(new Date(query.endDate).setHours(23, 59, 59, 999));
      }
    }

    const [items, total] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        orderBy: { date: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.expense.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string) {
    const expense = await this.prisma.expense.findUnique({
      where: { id },
    });

    if (!expense) {
      throw new NotFoundException(`Expense with ID ${id} not found`);
    }

    return expense;
  }

  async update(id: string, dto: Partial<CreateExpenseDto>) {
    await this.findOne(id);

    const updateData: any = {};
    if (dto.category !== undefined) updateData.category = dto.category;
    if (dto.customCategory !== undefined) updateData.customCategory = dto.customCategory;
    if (dto.amount !== undefined) {
      if (dto.amount <= 0) {
        throw new BadRequestException('Expense amount must be greater than zero');
      }
      updateData.amount = dto.amount;
    }
    if (dto.date !== undefined) updateData.date = new Date(dto.date);
    if (dto.note !== undefined) updateData.note = dto.note;

    return this.prisma.expense.update({
      where: { id },
      data: updateData,
    });
  }

  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.expense.delete({
      where: { id },
    });
  }

  async getSummary(startDate?: string, endDate?: string) {
    const where: any = {};
    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate);
      }
      if (endDate) {
        where.date.lte = new Date(new Date(endDate).setHours(23, 59, 59, 999));
      }
    }

    const expenses = await this.prisma.expense.findMany({
      where,
      select: {
        category: true,
        customCategory: true,
        amount: true,
      },
    });

    const totalExpense = expenses.reduce((sum, item) => sum + item.amount, 0);

    const byCategory: Record<string, number> = {};
    Object.values(ExpenseCategory).forEach((cat) => {
      byCategory[cat] = 0;
    });

    for (const exp of expenses) {
      const catKey = exp.category;
      byCategory[catKey] = (byCategory[catKey] || 0) + exp.amount;
    }

    return {
      totalExpense,
      byCategory,
      count: expenses.length,
    };
  }
}
