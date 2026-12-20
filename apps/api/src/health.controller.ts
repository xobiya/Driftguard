import { Controller, Get, Inject } from '@nestjs/common';
import { Public } from './auth/roles.decorator';
import { PrismaService } from './prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  @Public()
  async check() {
    let database = 'skipped';
    if (process.env.SKIP_DB_CONNECT !== 'true') {
      try {
        await this.prisma.$queryRaw`SELECT 1`;
        database = 'connected';
      } catch {
        database = 'disconnected';
      }
    }
    return {
      status: 'ok',
      service: 'driftguard-api',
      version: '2.0.0',
      database,
      timestamp: new Date().toISOString(),
    };
  }
}
