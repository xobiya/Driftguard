import { Body, Controller, Inject, Post } from '@nestjs/common';
import { RunDemoRequest, RunDemoRequestSchema } from '@driftguard/contracts';
import { Public } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DemoService } from './demo.service';

@Controller('demo')
export class DemoController {
  constructor(@Inject(DemoService) private readonly demoService: DemoService) {}

  @Post('simulate')
  @Public()
  simulate(@Body(new ZodValidationPipe(RunDemoRequestSchema)) body: RunDemoRequest) {
    return this.demoService.runScenario(body.scenario);
  }
}
