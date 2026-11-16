import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'skrynka:isPublic';

/**
 * Every route requires an access token by default (global JwtAuthGuard).
 * `@Public()` is the explicit, greppable opt-out.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
