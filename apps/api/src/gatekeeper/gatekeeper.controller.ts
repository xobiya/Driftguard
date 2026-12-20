import { Body, Controller, Get, Inject, Param, Patch, Post, Query, Req } from '@nestjs/common';
import {
  GateEvaluateRequest,
  GateEvaluateRequestSchema,
  GatePolicyInput,
  GatePolicySchema,
} from '@driftguard/contracts';
import { RequestWithPrincipal } from '../auth/api-key.guard';
import { Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { GatekeeperService } from './gatekeeper.service';

@Controller('gate')
export class GatekeeperController {
  constructor(@Inject(GatekeeperService) private readonly gatekeeperService: GatekeeperService) {}

  @Post('evaluate')
  @Roles('CI_AGENT', 'ADMIN')
  async evaluate(
    @Body(new ZodValidationPipe(GateEvaluateRequestSchema)) body: GateEvaluateRequest,
    @Req() req: RequestWithPrincipal,
  ) {
    return this.gatekeeperService.evaluateAndPersist(
      body,
      req.principal?.name ?? 'ci-agent',
      req.principal?.role ?? 'CI_AGENT',
    );
  }

  @Get('policies')
  @Roles('VIEWER', 'CI_AGENT', 'ADMIN')
  async listPolicies(
    @Query('service') service?: string,
    @Query('environment') environment?: string,
  ) {
    return this.gatekeeperService.listPolicies(service, environment);
  }

  @Post('policies')
  @Roles('ADMIN')
  async createPolicy(
    @Body(new ZodValidationPipe(GatePolicySchema)) body: GatePolicyInput,
    @Req() req: RequestWithPrincipal,
  ) {
    return this.gatekeeperService.createPolicy(
      body,
      req.principal?.name ?? 'admin',
      req.principal?.role ?? 'ADMIN',
    );
  }

  @Patch('policies/:id')
  @Roles('ADMIN')
  async updatePolicy(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(GatePolicySchema.partial())) body: Partial<GatePolicyInput>,
    @Req() req: RequestWithPrincipal,
  ) {
    return this.gatekeeperService.updatePolicy(
      id,
      body,
      req.principal?.name ?? 'admin',
      req.principal?.role ?? 'ADMIN',
    );
  }
}
