import { Injectable, NotFoundException } from '@nestjs/common';
import { ApplicationStage, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateApplicationDto,
  QueryApplicationsDto,
  QuickExtractDto,
  UpdateApplicationDto,
  UpdateStageDto,
} from './dto/application.dto';

const RESPONSE_STAGES: ApplicationStage[] = [
  ApplicationStage.ONLINE_ASSESSMENT,
  ApplicationStage.HR_SCREENING,
  ApplicationStage.TECHNICAL_INTERVIEW,
  ApplicationStage.HIRING_MANAGER,
  ApplicationStage.OFFER,
  ApplicationStage.REJECTED,
  ApplicationStage.ACCEPTED,
];

const KNOWN_SKILLS = [
  'TypeScript',
  'JavaScript',
  'Python',
  'Java',
  'Go',
  'Rust',
  'C++',
  'React',
  'Next.js',
  'Node.js',
  'NestJS',
  'Express',
  'FastAPI',
  'Django',
  'PostgreSQL',
  'MySQL',
  'MongoDB',
  'Redis',
  'Docker',
  'Kubernetes',
  'AWS',
  'GCP',
  'Azure',
  'GraphQL',
  'REST',
  'Tailwind CSS',
  'Prisma',
  'Git',
  'CI/CD',
];

@Injectable()
export class ApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, query: QueryApplicationsDto) {
    const page = query.page || 1;
    const limit = query.limit || 50;
    const skip = (page - 1) * limit;

    const where: Prisma.ApplicationWhereInput = {
      userId,
      ...(query.stage ? { stage: query.stage } : {}),
      ...(query.company
        ? { companyName: { contains: query.company, mode: 'insensitive' } }
        : {}),
      ...(query.location
        ? { location: { contains: query.location, mode: 'insensitive' } }
        : {}),
      ...(query.search
        ? {
            OR: [
              { companyName: { contains: query.search, mode: 'insensitive' } },
              { roleTitle: { contains: query.search, mode: 'insensitive' } },
              { location: { contains: query.search, mode: 'insensitive' } },
              { statusNotes: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            applicationDate: {
              ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
              ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
            },
          }
        : {}),
    };

    const allowedSorts = ['applicationDate', 'companyName', 'roleTitle', 'stage', 'updatedAt'];
    const sortBy = query.sortBy && allowedSorts.includes(query.sortBy) ? query.sortBy : 'applicationDate';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [items, total] = await Promise.all([
      this.prisma.application.findMany({
        where,
        include: {
          company: { select: { id: true, name: true, website: true } },
          _count: { select: { tasks: true, notes: true, documents: true } },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      this.prisma.application.count({ where }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async findOne(userId: string, id: string) {
    const application = await this.prisma.application.findFirst({
      where: { id, userId },
      include: {
        company: true,
        tasks: { orderBy: [{ completed: 'asc' }, { dueDate: 'asc' }] },
        notes: { orderBy: { createdAt: 'desc' } },
        documents: { orderBy: { createdAt: 'desc' } },
        reminders: { orderBy: { remindAt: 'asc' } },
        activities: { orderBy: { createdAt: 'desc' }, take: 50 },
      },
    });
    if (!application) throw new NotFoundException('Application not found');
    return application;
  }

  async create(userId: string, dto: CreateApplicationDto) {
    let companyId = dto.companyId || null;
    const companyName = dto.companyName.trim();

    if (!companyId) {
      const existingCompany = await this.prisma.company.findFirst({
        where: { userId, name: { equals: companyName, mode: 'insensitive' } },
      });
      if (existingCompany) {
        companyId = existingCompany.id;
      } else {
        const createdCompany = await this.prisma.company.create({
          data: {
            userId,
            name: companyName,
            location: dto.location?.trim(),
          },
        });
        companyId = createdCompany.id;
      }
    }

    const stage = dto.stage || ApplicationStage.SAVED;
    const extractedSkills =
      dto.extractedSkills && dto.extractedSkills.length > 0
        ? dto.extractedSkills
        : this.extractSkillsFromText(dto.jobDescription || '');

    const application = await this.prisma.application.create({
      data: {
        userId,
        companyId,
        companyName,
        roleTitle: dto.roleTitle.trim(),
        location: dto.location?.trim() || null,
        jobUrl: dto.jobUrl?.trim() || null,
        source: dto.source?.trim() || null,
        salaryInfo: dto.salaryInfo?.trim() || null,
        jobDescription: dto.jobDescription || null,
        applicationDate: dto.applicationDate ? new Date(dto.applicationDate) : new Date(),
        stage,
        statusNotes: dto.statusNotes || null,
        extractedSkills,
        matchScore: dto.matchScore ?? null,
      },
      include: {
        company: { select: { id: true, name: true } },
      },
    });

    await this.prisma.activity.create({
      data: {
        userId,
        applicationId: application.id,
        action: 'APPLICATION_CREATED',
        description: `Created application for ${application.companyName} - ${application.roleTitle} (${stage})`,
      },
    });

    return application;
  }

  async update(userId: string, id: string, dto: UpdateApplicationDto) {
    const existing = await this.findOne(userId, id);

    const nextStage = dto.stage ?? existing.stage;
    const stageChanged = dto.stage !== undefined && dto.stage !== existing.stage;
    const shouldSetFirstResponse =
      !existing.firstResponseDate && RESPONSE_STAGES.includes(nextStage);

    const updated = await this.prisma.application.update({
      where: { id },
      data: {
        ...(dto.companyName !== undefined ? { companyName: dto.companyName.trim() } : {}),
        ...(dto.companyId !== undefined ? { companyId: dto.companyId } : {}),
        ...(dto.roleTitle !== undefined ? { roleTitle: dto.roleTitle.trim() } : {}),
        ...(dto.location !== undefined ? { location: dto.location?.trim() || null } : {}),
        ...(dto.jobUrl !== undefined ? { jobUrl: dto.jobUrl?.trim() || null } : {}),
        ...(dto.source !== undefined ? { source: dto.source?.trim() || null } : {}),
        ...(dto.salaryInfo !== undefined ? { salaryInfo: dto.salaryInfo?.trim() || null } : {}),
        ...(dto.jobDescription !== undefined ? { jobDescription: dto.jobDescription } : {}),
        ...(dto.applicationDate !== undefined
          ? { applicationDate: new Date(dto.applicationDate) }
          : {}),
        ...(dto.stage !== undefined ? { stage: dto.stage } : {}),
        ...(dto.statusNotes !== undefined ? { statusNotes: dto.statusNotes } : {}),
        ...(dto.extractedSkills !== undefined ? { extractedSkills: dto.extractedSkills } : {}),
        ...(dto.matchScore !== undefined ? { matchScore: dto.matchScore } : {}),
        ...(shouldSetFirstResponse ? { firstResponseDate: new Date() } : {}),
      },
      include: {
        company: { select: { id: true, name: true } },
      },
    });

    if (stageChanged) {
      await this.prisma.activity.create({
        data: {
          userId,
          applicationId: id,
          action: 'STAGE_CHANGED',
          description: `Moved ${updated.companyName} - ${updated.roleTitle} from ${existing.stage} to ${nextStage}`,
          metadata: { from: existing.stage, to: nextStage },
        },
      });
    } else {
      await this.prisma.activity.create({
        data: {
          userId,
          applicationId: id,
          action: 'APPLICATION_UPDATED',
          description: `Updated details for ${updated.companyName} - ${updated.roleTitle}`,
        },
      });
    }

    return updated;
  }

  async updateStage(userId: string, id: string, dto: UpdateStageDto) {
    const existing = await this.findOne(userId, id);
    const shouldSetFirstResponse =
      !existing.firstResponseDate && RESPONSE_STAGES.includes(dto.stage);

    const updated = await this.prisma.application.update({
      where: { id },
      data: {
        stage: dto.stage,
        ...(dto.position !== undefined ? { position: dto.position } : {}),
        ...(shouldSetFirstResponse ? { firstResponseDate: new Date() } : {}),
      },
    });

    if (existing.stage !== dto.stage) {
      await this.prisma.activity.create({
        data: {
          userId,
          applicationId: id,
          action: 'STAGE_CHANGED',
          description: `Moved ${updated.companyName} - ${updated.roleTitle} from ${existing.stage} to ${dto.stage}`,
          metadata: { from: existing.stage, to: dto.stage },
        },
      });
    }

    return updated;
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id);
    await this.prisma.application.delete({ where: { id } });
    return { deleted: true };
  }

  quickExtract(dto: QuickExtractDto) {
    const text = dto.rawText.trim();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    let companyName = '';
    let roleTitle = '';
    let location = '';

    // Safe heuristic extraction from user-provided text & URL
    if (dto.jobUrl) {
      try {
        const parsed = new URL(dto.jobUrl);
        const hostParts = parsed.hostname.replace(/^www\./, '').split('.');
        if (hostParts.length >= 2) {
          const domain = hostParts[0];
          if (!['linkedin', 'indeed', 'greenhouse', 'lever', 'workday', 'ashbyhq'].includes(domain)) {
            companyName = domain.charAt(0).toUpperCase() + domain.slice(1);
          } else if (parsed.pathname.split('/').filter(Boolean).length > 0) {
            const slug = parsed.pathname.split('/').filter(Boolean)[0];
            if (slug && !['jobs', 'view', 'apply'].includes(slug.toLowerCase())) {
              companyName = slug.charAt(0).toUpperCase() + slug.slice(1);
            }
          }
        }
      } catch {
        // Ignore invalid URL
      }
    }

    for (const line of lines.slice(0, 8)) {
      const companyMatch = line.match(/^(?:company|organization|employer)\s*[:\-]\s*(.+)$/i);
      if (companyMatch && !companyName) {
        companyName = companyMatch[1].trim();
      }
      const roleMatch = line.match(/^(?:role|title|position|job title)\s*[:\-]\s*(.+)$/i);
      if (roleMatch && !roleTitle) {
        roleTitle = roleMatch[1].trim();
      }
      const locMatch = line.match(/^(?:location|city|where)\s*[:\-]\s*(.+)$/i);
      if (locMatch && !location) {
        location = locMatch[1].trim();
      }
    }

    if (!roleTitle && lines.length > 0) {
      roleTitle = lines[0].slice(0, 100);
    }
    if (!location) {
      if (/\bremote\b/i.test(text)) location = 'Remote';
      else if (/\bhybrid\b/i.test(text)) location = 'Hybrid';
    }

    const extractedSkills = this.extractSkillsFromText(text);

    return {
      companyName,
      roleTitle,
      location,
      jobUrl: dto.jobUrl || '',
      jobDescription: text,
      extractedSkills,
    };
  }

  private extractSkillsFromText(text: string): string[] {
    const lower = text.toLowerCase();
    return KNOWN_SKILLS.filter((skill) => {
      const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(lower);
    });
  }
}
