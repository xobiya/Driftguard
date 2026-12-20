import { Module } from '@nestjs/common';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { DemoModule } from './demo/demo.module';
import { DriftEngineModule } from './drift-engine/drift-engine.module';
import { GatekeeperModule } from './gatekeeper/gatekeeper.module';
import { HealthController } from './health.controller';
import { PrismaModule } from './prisma/prisma.module';
import { SnapshotsModule } from './snapshots/snapshots.module';
import { WebhooksModule } from './webhooks/webhooks.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    AuditModule,
    WebhooksModule,
    DriftEngineModule,
    SnapshotsModule,
    GatekeeperModule,
    DemoModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
