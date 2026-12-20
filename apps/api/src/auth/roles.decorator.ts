import { SetMetadata } from '@nestjs/common';
import { Role } from '@driftguard/contracts';

export const ROLES_KEY = 'driftguard_roles';
export const PUBLIC_KEY = 'driftguard_public';

export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
export const Public = () => SetMetadata(PUBLIC_KEY, true);

export interface AuthenticatedPrincipal {
  name: string;
  role: Role;
}
