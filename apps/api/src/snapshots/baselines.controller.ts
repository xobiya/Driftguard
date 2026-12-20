import { Body, Controller, Get, Inject, Param, Post, Query, Req } from '@nestjs/common';
import { PromoteBaselineRequest, PromoteBaselineRequestSchema } from '@driftguard/contracts';
import { RequestWithPrincipal } from '../auth/api-key.guard';
import { Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { SnapshotsService } from './snapshots.service';

@Controller('baselines')
export class BaselinesController {
  constructor(@Inject(SnapshotsService) private readonly snapshotsService: SnapshotsService) {}

  @Get()
  @Roles('VIEWER', 'CI_AGENT', 'ADMIN')
  async list(
    @Query('service') service?: string,
    @Query('environment') environment?: string,
    @Query('activeOnly') activeOnly?: string,
  ) {
    return this.snapshotsService.listBaselines({
      service,
      environment,
      activeOnly: activeOnly === 'true',
    });
  }

  @Post(':id/promote')
  @Roles('ADMIN')
  async promote(
    @Param('id') snapshotId: string,
    @Body(new ZodValidationPipe(PromoteBaselineRequestSchema)) body: PromoteBaselineRequest,
    @Req() req: RequestWithPrincipal,
  ) {
    return this.snapshotsService.promoteBaseline(
      snapshotId,
      body ?? {},
      req.principal?.name ?? 'admin',
      req.principal?.role ?? 'ADMIN',
    );
  }
}
