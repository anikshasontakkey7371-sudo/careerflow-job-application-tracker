import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateContactDto, UpdateContactDto } from './dto/contact.dto';

@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, search?: string, companyId?: string) {
    return this.prisma.contact.findMany({
      where: {
        userId,
        ...(companyId ? { companyId } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { designation: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { company: { select: { id: true, name: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(userId: string, id: string) {
    const contact = await this.prisma.contact.findFirst({
      where: { id, userId },
      include: { company: true },
    });
    if (!contact) throw new NotFoundException('Contact not found');
    return contact;
  }

  async create(userId: string, dto: CreateContactDto) {
    if (dto.companyId) {
      const company = await this.prisma.company.findFirst({
        where: { id: dto.companyId, userId },
      });
      if (!company) throw new NotFoundException('Company not found');
    }

    return this.prisma.contact.create({
      data: {
        userId,
        name: dto.name.trim(),
        email: dto.email?.trim() || null,
        phone: dto.phone?.trim() || null,
        designation: dto.designation?.trim() || null,
        companyId: dto.companyId || null,
        linkedinUrl: dto.linkedinUrl?.trim() || null,
        notes: dto.notes,
      },
      include: { company: { select: { id: true, name: true } } },
    });
  }

  async update(userId: string, id: string, dto: UpdateContactDto) {
    await this.findOne(userId, id);
    if (dto.companyId) {
      const company = await this.prisma.company.findFirst({
        where: { id: dto.companyId, userId },
      });
      if (!company) throw new NotFoundException('Company not found');
    }

    return this.prisma.contact.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.email !== undefined ? { email: dto.email?.trim() || null } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
        ...(dto.designation !== undefined ? { designation: dto.designation?.trim() || null } : {}),
        ...(dto.companyId !== undefined ? { companyId: dto.companyId || null } : {}),
        ...(dto.linkedinUrl !== undefined ? { linkedinUrl: dto.linkedinUrl?.trim() || null } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      },
      include: { company: { select: { id: true, name: true } } },
    });
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id);
    await this.prisma.contact.delete({ where: { id } });
    return { deleted: true };
  }
}
