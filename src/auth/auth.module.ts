import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AppConfigService } from '../config/app-config.service.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthKeyHasher } from './credentials/auth-key-hasher.js';
import { RefreshCookie } from './tokens/refresh-cookie.js';
import { RefreshTokensRepository } from './tokens/refresh-tokens.repository.js';
import { TokenService } from './tokens/token.service.js';

@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      inject: [AppConfigService],
      useFactory: (appConfig: AppConfigService) => ({
        secret: appConfig.jwtSecret,
        signOptions: {
          algorithm: 'HS256',
          expiresIn: appConfig.accessTokenTtlSeconds,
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
  ],
  // The global JwtAuthGuard (registered in AppModule) needs JwtService.
  exports: [JwtModule],
})
export class AuthModule {}
