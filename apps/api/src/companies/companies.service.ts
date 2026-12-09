import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCompanyDto, UpdateCompanyDto } from './dto/company.dto';

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, search?: string) {
    return this.prisma.company.findMany({
      where: {
        userId,
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { location: { contains: search, mode: 'insensitive' } },
                { industry: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        _count: { select: { applications: true, contacts: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(userId: string, id: string) {
    const company = await this.prisma.company.findFirst({
      where: { id, userId },
      include: {
        applications: { orderBy: { applicationDate: 'desc' } },
        contacts: { orderBy: { name: 'asc' } },
      },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  async create(userId: string, dto: CreateCompanyDto) {
    const existing = await this.prisma.company.findFirst({
      where: { userId, name: { equals: dto.name.trim(), mode: 'insensitive' } },
    });
    if (existing) {
      throw new ConflictException(`Company "${dto.name}" already exists`);
    }

    return this.prisma.company.create({
      data: {
        userId,
        name: dto.name.trim(),
        website: dto.website?.trim(),
        location: dto.location?.trim(),
        industry: dto.industry?.trim(),
        notes: dto.notes,
      },
      include: {
        _count: { select: { applications: true, contacts: true } },
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateCompanyDto) {
    await this.findOne(userId, id);
    return this.prisma.company.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.website !== undefined ? { website: dto.website.trim() || null } : {}),
        ...(dto.location !== undefined ? { location: dto.location.trim() || null } : {}),
        ...(dto.industry !== undefined ? { industry: dto.industry.trim() || null } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      },
      include: {
        _count: { select: { applications: true, contacts: true } },
      },
    });
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id);
    await this.prisma.company.delete({ where: { id } });
    return { deleted: true };
  }
}
