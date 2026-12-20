import { Controller, Get, Inject, NotFoundException, Param, Query } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';

@Controller('reports')
export class ReportsController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  @Roles('VIEWER', 'CI_AGENT', 'ADMIN')
  async list(
    @Query('service') service?: string,
    @Query('targetEnv') targetEnv?: string,
    @Query('limit') limit?: string,
  ) {
    const safeLimit = Math.min(Math.max(limit ? Number.parseInt(limit, 10) : 25, 1), 100);
    return this.prisma.driftReport.findMany({
      where: {
        ...(service ? { service } : {}),
        ...(targetEnv ? { targetEnv } : {}),
      },
      orderBy: { comparedAt: 'desc' },
      take: safeLimit,
    });
  }

  @Get(':id')
  @Roles('VIEWER', 'CI_AGENT', 'ADMIN')
  async getById(@Param('id') id: string) {
    const report = await this.prisma.driftReport.findUnique({
      where: { id },
      include: {
        baseline: {
          select: { id: true, environment: true, service: true, sourceLabel: true, capturedAt: true },
        },
        target: {
          select: { id: true, environment: true, service: true, sourceLabel: true, capturedAt: true },
        },
      },
    });
    if (!report) {
      throw new NotFoundException(`Drift report '${id}' not found`);
    }
    return report;
  }
}
