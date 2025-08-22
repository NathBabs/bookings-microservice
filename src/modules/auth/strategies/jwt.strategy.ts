import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';
import { JwtPayloadDto } from '../dto/jwt-payload.dto';
import { AuthResponseDto } from '../dto/auth-response.dto';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET'),
    });
  }

  /**
   * Validate JWT payload and return authenticated user
   * Called automatically by Passport JWT strategy
   */
  async validate(payload: JwtPayloadDto): Promise<AuthResponseDto> {
    try {
      const user = await this.authService.validateJwtPayload(payload);
      return user;
    } catch (error) {
      throw new UnauthorizedException('Invalid authentication credentials');
    }
  }
}
