import { Injectable, Logger } from '@nestjs/common';
import { GateEvaluationResult } from '@driftguard/contracts';
import { createHmac } from 'crypto';

export interface WebhookDispatchResult {
  dispatched: boolean;
  targetUrl?: string;
  statusCode?: number;
  error?: string;
}

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  async dispatchGateEvent(
    event: 'gate.evaluated' | 'baseline.promoted',
    payload: GateEvaluationResult | Record<string, unknown>,
  ): Promise<WebhookDispatchResult> {
    const url = process.env.DRIFTGUARD_WEBHOOK_URL?.trim();
    if (!url) {
      return { dispatched: false };
    }

    const body = JSON.stringify({
      event,
      timestamp: new Date().toISOString(),
      data: payload,
    });

    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'user-agent': 'DriftGuard-Webhook/2.0',
    };

    const secret = process.env.DRIFTGUARD_WEBHOOK_SECRET?.trim();
    if (secret) {
      const signature = createHmac('sha256', secret).update(body).digest('hex');
      headers['x-driftguard-signature'] = `sha256=${signature}`;
    }

    try {
      const res = await fetch(url, { method: 'POST', headers, body });
      return {
        dispatched: res.ok,
        targetUrl: url,
        statusCode: res.status,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Webhook dispatch failed: ${message}`);
      return {
        dispatched: false,
        targetUrl: url,
        error: message,
      };
    }
  }
}
