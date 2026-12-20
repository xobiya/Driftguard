import { Body, Controller, Get, Inject, Param, Post, Query, Req } from '@nestjs/common';
import { EnvironmentSnapshotInput, EnvironmentSnapshotSchema } from '@driftguard/contracts';
import { RequestWithPrincipal } from '../auth/api-key.guard';
import { Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { SnapshotsService } from './snapshots.service';

@Controller('snapshots')
export class SnapshotsController {
  constructor(@Inject(SnapshotsService) private readonly snapshotsService: SnapshotsService) {}

  @Post()
  @Roles('CI_AGENT', 'ADMIN')
  async create(
    @Body(new ZodValidationPipe(EnvironmentSnapshotSchema)) body: EnvironmentSnapshotInput,
    @Req() req: RequestWithPrincipal,
  ) {
    return this.snapshotsService.ingestSnapshot(
      body,
      req.principal?.name ?? 'ci-agent',
      req.principal?.role ?? 'CI_AGENT',
    );
  }

  @Get()
  @Roles('VIEWER', 'CI_AGENT', 'ADMIN')
  async list(
    @Query('service') service?: string,
    @Query('environment') environment?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = limit ? Number.parseInt(limit, 10) : 50;
    return this.snapshotsService.listSnapshots({
      service,
      environment,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : 50,
    });
  }

  @Get(':id')
  @Roles('VIEWER', 'CI_AGENT', 'ADMIN')
  async getById(@Param('id') id: string) {
    return this.snapshotsService.getSnapshotOrThrow(id);
  }
}
