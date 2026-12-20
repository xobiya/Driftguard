import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@driftguard/contracts';
import { createHash, timingSafeEqual } from 'crypto';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedPrincipal, PUBLIC_KEY, ROLES_KEY } from './roles.decorator';

export interface RequestWithPrincipal extends Request {
  principal?: AuthenticatedPrincipal;
}

function hashKey(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function safeCompareHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  private getEnvKeys(): Array<{ keyHash: string; name: string; role: Role }> {
    const raw = process.env.DRIFTGUARD_API_KEYS ?? '';
    const results: Array<{ keyHash: string; name: string; role: Role }> = [];

    if (raw.trim()) {
      for (const entry of raw.split(',')) {
        const trimmed = entry.trim();
        if (!trimmed) continue;
        const [key, roleRaw] = trimmed.split(':');
        if (!key) continue;
        const role = (['ADMIN', 'CI_AGENT', 'VIEWER'].includes(roleRaw ?? '')
          ? roleRaw
          : 'VIEWER') as Role;
        results.push({ keyHash: hashKey(key), name: `env:${role.toLowerCase()}`, role });
      }
    }

    // Server-only dashboard credential. It is injected by the Next.js BFF and must
    // never be shipped in the browser bundle or collector configuration.
    const dashboardKey = process.env.DRIFTGUARD_DASHBOARD_API_KEY;
    if (dashboardKey?.trim()) {
      results.push({ keyHash: hashKey(dashboardKey), name: 'dashboard-server', role: 'ADMIN' });
    }

    return results;
  }

  private hasSufficientRole(userRole: Role, requiredRoles: Role[]): boolean {
    if (requiredRoles.length === 0) return true;
    if (userRole === 'ADMIN') return true;
    return requiredRoles.includes(userRole);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const requiredRoles =
      this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const rawHeader =
      (req.headers['x-api-key'] as string | undefined) ??
      (req.headers.authorization?.startsWith('Bearer ')
        ? req.headers.authorization.slice(7).trim()
        : undefined);

    // Secure by default. The unauthenticated local-development fallback is only
    // available when explicitly enabled outside production.
    const localDevBypass =
      process.env.DRIFTGUARD_AUTH_REQUIRED === 'false' &&
      process.env.NODE_ENV !== 'production';

    if (!rawHeader) {
      if (localDevBypass) {
        req.principal = { name: 'local-dev', role: 'ADMIN' };
        return true;
      }
      throw new UnauthorizedException('Missing API key (provide x-api-key header)');
    }

    const incomingHash = hashKey(rawHeader);

    // 1. Check configured env API keys
    const envMatch = this.getEnvKeys().find((item) => safeCompareHex(item.keyHash, incomingHash));
    if (envMatch) {
      if (!this.hasSufficientRole(envMatch.role, requiredRoles)) {
        throw new ForbiddenException(`Role ${envMatch.role} cannot perform this action`);
      }
      req.principal = { name: envMatch.name, role: envMatch.role };
      return true;
    }

    // 2. Check database API keys (when DB is enabled)
    if (process.env.SKIP_DB_CONNECT !== 'true') {
      const dbKey = await this.prisma.apiKey.findUnique({ where: { keyHash: incomingHash } });
      if (dbKey && dbKey.isActive) {
        const role = dbKey.role as Role;
        if (!this.hasSufficientRole(role, requiredRoles)) {
          throw new ForbiddenException(`Role ${role} cannot perform this action`);
        }
        await this.prisma.apiKey
          .update({ where: { id: dbKey.id }, data: { lastUsedAt: new Date() } })
          .catch(() => undefined);
        req.principal = { name: dbKey.name, role };
        return true;
      }
    }

    throw new UnauthorizedException('Invalid API key');
  }
}
