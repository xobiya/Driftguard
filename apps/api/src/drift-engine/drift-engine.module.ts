import { Module } from '@nestjs/common';
import { DriftEngineService } from './drift-engine.service';
import { ReportsController } from './reports.controller';

@Module({
  controllers: [ReportsController],
  providers: [DriftEngineService],
  exports: [DriftEngineService],
})
export class DriftEngineModule {}
