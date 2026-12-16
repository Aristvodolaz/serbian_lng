import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { createHash } from 'crypto';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { User } from '../users/entities/user.entity';
import { ScriptPreference } from '../users/enums/script-preference.enum';
import { LanguagePreference } from '../users/enums/language-preference.enum';
import { UserResponseDto } from '../users/dto/user-response.dto';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto } from './dto/auth-response.dto';

const SALT_ROUNDS = 10;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const existing = await this.userRepository.findOne({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already registered');

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);
    const user = this.userRepository.create({
      email: dto.email,
      passwordHash,
      displayName: dto.displayName,
      scriptPreference: dto.scriptPreference ?? ScriptPreference.BOTH,
      languagePreference: dto.languagePreference ?? LanguagePreference.RU,
    });
    await this.userRepository.save(user);

    return this.issueTokens(user);
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = await this.userRepository.findOne({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('Invalid email or password');

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) throw new UnauthorizedException('Invalid email or password');

    if (user.banned) {
      throw new UnauthorizedException('Account suspended');
    }

    return this.issueTokens(user);
  }

  async refresh(refreshToken: string): Promise<AuthResponseDto> {
    let payload: { sub: string };
    try {
      payload = this.jwtService.verify(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET ?? 'change-me-refresh-secret',
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.userRepository.findOne({ where: { id: payload.sub } });
    if (!user) throw new UnauthorizedException('User no longer exists');
    if (user.banned) throw new UnauthorizedException('Account suspended');

    // Single active refresh token per user: the previous generation is still
    // honoured so a concurrent refresh (second tab or device) that raced a
    // rotation is not logged out; anything older is stale or stolen.
    const hashed = this.hashToken(refreshToken);
    if (hashed !== user.refreshTokenHash && hashed !== user.previousRefreshTokenHash) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    return this.issueTokens(user);
  }

  // Logout revokes the refresh token so a stolen copy cannot outlive the
  // session it came from. Best-effort: an unusable token still logs out.
  async logout(refreshToken: string): Promise<void> {
    let payload: { sub: string };
    try {
      payload = this.jwtService.verify(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET ?? 'change-me-refresh-secret',
      });
    } catch {
      return;
    }

    const user = await this.userRepository.findOne({ where: { id: payload.sub } });
    if (!user) return;
    const hashed = this.hashToken(refreshToken);
    if (hashed !== user.refreshTokenHash && hashed !== user.previousRefreshTokenHash) return;

    await this.userRepository.update(user.id, {
      refreshTokenHash: null,
      previousRefreshTokenHash: null,
    });
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async issueTokens(user: User): Promise<AuthResponseDto> {
    const payload = { sub: user.id, email: user.email, role: user.role };

    const accessToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_ACCESS_SECRET ?? 'change-me-access-secret',
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
    });
    const refreshToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_REFRESH_SECRET ?? 'change-me-refresh-secret',
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '30d',
    });

    await this.userRepository.update(user.id, {
      refreshTokenHash: this.hashToken(refreshToken),
      previousRefreshTokenHash: user.refreshTokenHash,
    });

    return { accessToken, refreshToken, user: UserResponseDto.fromEntity(user) };
  }
}
