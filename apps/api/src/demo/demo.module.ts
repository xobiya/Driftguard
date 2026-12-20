import { Module } from '@nestjs/common';
import { DriftEngineModule } from '../drift-engine/drift-engine.module';
import { GatekeeperModule } from '../gatekeeper/gatekeeper.module';
import { DemoController } from './demo.controller';
import { DemoService } from './demo.service';

@Module({
  imports: [DriftEngineModule, GatekeeperModule],
  controllers: [DemoController],
  providers: [DemoService],
})
export class DemoModule {}
