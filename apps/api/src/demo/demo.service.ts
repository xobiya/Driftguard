import { Inject, Injectable } from '@nestjs/common';
import { DemoScenario } from '@driftguard/contracts';
import { DriftEngineService } from '../drift-engine/drift-engine.service';
import { DEFAULT_POLICY_RULES, GatekeeperService } from '../gatekeeper/gatekeeper.service';
import { buildDemoTargetSnapshot, DEMO_PROD_BASELINE } from './demo-fixtures';

@Injectable()
export class DemoService {
  constructor(
    @Inject(DriftEngineService) private readonly driftEngine: DriftEngineService,
    @Inject(GatekeeperService) private readonly gatekeeper: GatekeeperService,
  ) {}

  /**
   * Executes a deterministic seeded simulation for PASS, WARN, or BLOCK
   * purely in memory so production baselines are never mutated.
   */
  runScenario(scenario: DemoScenario) {
    const baseline = DEMO_PROD_BASELINE;
    const target = buildDemoTargetSnapshot(scenario);
    const report = this.driftEngine.computeDrift(baseline, target);
    const evaluation = this.gatekeeper.evaluateTolerances(report, {
      ...DEFAULT_POLICY_RULES,
      name: 'prod-strict-simulation',
      maxCriticalAllowed: 0,
      maxWarningAllowed: 3,
      blockedCategories: ['integrity'],
    });

    return {
      scenario,
      mutatedProductionBaseline: false,
      baseline,
      target,
      report,
      evaluation,
    };
  }
}
