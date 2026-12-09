import { BadRequestException, Injectable } from '@nestjs/common';
import { ApplicationStage } from '@prisma/client';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ImportExportService {
  constructor(private readonly prisma: PrismaService) {}

  async importCsv(userId: string, buffer: Buffer) {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('CSV file is empty');
    }

    let records: Record<string, string>[];
    try {
      records = parse(buffer.toString('utf-8'), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } catch {
      throw new BadRequestException('Invalid CSV format');
    }

    const existingApps = await this.prisma.application.findMany({
      where: { userId },
      select: { companyName: true, roleTitle: true },
    });
    const existingKeys = new Set(
      existingApps.map(
        (a) => `${a.companyName.toLowerCase().trim()}::${a.roleTitle.toLowerCase().trim()}`,
      ),
    );

    const validStages = new Set<string>(Object.values(ApplicationStage));
    let imported = 0;
    let skippedDuplicates = 0;
    const errors: { row: number; reason: string }[] = [];

    for (let i = 0; i < records.length; i++) {
      const row = records[i];
      const rowNum = i + 2; // 1-indexed + header
      const companyName = (row.companyName || row.company || row.Company || '').trim();
      const roleTitle = (row.roleTitle || row.role || row.Role || row.title || '').trim();

      if (!companyName || !roleTitle) {
        errors.push({ row: rowNum, reason: 'Missing required companyName or roleTitle' });
        continue;
      }

      const key = `${companyName.toLowerCase()}::${roleTitle.toLowerCase()}`;
      if (existingKeys.has(key)) {
        skippedDuplicates++;
        continue;
      }

      const rawStage = (row.stage || row.Stage || 'APPLIED').toUpperCase().replace(/\s+/g, '_');
      const stage = validStages.has(rawStage)
        ? (rawStage as ApplicationStage)
        : ApplicationStage.APPLIED;

      let applicationDate = new Date();
      if (row.applicationDate || row.date) {
        const parsedDate = new Date(row.applicationDate || row.date);
        if (!Number.isNaN(parsedDate.getTime())) {
          applicationDate = parsedDate;
        }
      }

      await this.prisma.application.create({
        data: {
          userId,
          companyName,
          roleTitle,
          location: (row.location || row.Location || '').trim() || null,
          jobUrl: (row.jobUrl || row.url || '').trim() || null,
          source: (row.source || row.Source || 'CSV Import').trim(),
          salaryInfo: (row.salaryInfo || row.salary || '').trim() || null,
          stage,
          applicationDate,
          statusNotes: (row.statusNotes || row.notes || '').trim() || null,
        },
      });

      existingKeys.add(key);
      imported++;
    }

    return {
      totalRows: records.length,
      imported,
      skippedDuplicates,
      errors,
    };
  }

  async exportCsv(userId: string): Promise<string> {
    const applications = await this.prisma.application.findMany({
      where: { userId },
      orderBy: { applicationDate: 'desc' },
    });

    const rows = applications.map((a) => ({
      companyName: a.companyName,
      roleTitle: a.roleTitle,
      location: a.location || '',
      stage: a.stage,
      applicationDate: a.applicationDate.toISOString().split('T')[0],
      source: a.source || '',
      salaryInfo: a.salaryInfo || '',
      jobUrl: a.jobUrl || '',
      extractedSkills: a.extractedSkills.join('; '),
      statusNotes: a.statusNotes || '',
    }));

    return stringify(rows, { header: true });
  }
}
