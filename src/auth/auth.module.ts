import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { Env } from '../config/env.validation.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthKeyHasher } from './auth-key-hasher.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RefreshCookie } from './refresh-cookie.js';
import { RefreshTokensRepository } from './tokens/refresh-tokens.repository.js';
import { TokenService } from './tokens/token.service.js';

@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: {
          algorithm: 'HS256',
          expiresIn: config.get('ACCESS_TOKEN_TTL', { infer: true }),
        },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthKeyHasher,
    TokenService,
    RefreshTokensRepository,
    RefreshCookie,
    JwtAuthGuard,
  ],
  // Consumers protect routes with @UseGuards(JwtAuthGuard), which needs JwtService.
  exports: [JwtModule, JwtAuthGuard],
})
export class AuthModule {}
