import { Controller, Get, Inject, Query } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from './audit.service';

@Controller('audit')
export class AuditController {
  constructor(@Inject(AuditService) private readonly auditService: AuditService) {}

  @Get()
  @Roles('VIEWER', 'CI_AGENT', 'ADMIN')
  async list(@Query('limit') limit?: string) {
    const parsed = limit ? Number.parseInt(limit, 10) : 50;
    return this.auditService.listRecent(Number.isFinite(parsed) ? parsed : 50);
  }
}
