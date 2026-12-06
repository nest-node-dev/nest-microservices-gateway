import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import {
  LoginDto,
  LoginResult,
  SignupDto,
  TokenClaims,
  UserProfile,
  rpcConflict,
  rpcUnauthorized,
} from '@app/common';
import { USERS_REPOSITORY, UserRecord, UsersRepository } from './users/users.repository';

@Injectable()
export class AuthService {
  private readonly bcryptRounds: number;
  private readonly expiresIn: string;

  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.bcryptRounds = Number(config.get('BCRYPT_ROUNDS') ?? 10);
    this.expiresIn = config.get<string>('JWT_EXPIRES_IN') ?? '1h';
  }

  async signup(dto: SignupDto): Promise<UserProfile> {
    if (await this.users.findByEmail(dto.email)) {
      throw rpcConflict('Email is already registered');
    }
    const passwordHash = await hash(dto.password, this.bcryptRounds);
    const user = await this.users.create({
      email: dto.email,
      name: dto.name,
      passwordHash,
    });
    return this.toProfile(user);
  }

  async login(dto: LoginDto): Promise<LoginResult> {
    const user = await this.users.findByEmail(dto.email);
    // Same error for unknown email and wrong password to avoid user enumeration.
    if (!user || !(await compare(dto.password, user.passwordHash))) {
      throw rpcUnauthorized('Invalid credentials');
    }
    const claims: TokenClaims = { sub: user.id, email: user.email };
    return {
      accessToken: await this.jwt.signAsync(claims),
      expiresIn: this.expiresIn,
      user: this.toProfile(user),
    };
  }

  async validateToken(token: string): Promise<UserProfile> {
    let claims: TokenClaims;
    try {
      claims = await this.jwt.verifyAsync<TokenClaims>(token);
    } catch {
      throw rpcUnauthorized('Invalid or expired token');
    }
    const user = await this.users.findById(claims.sub);
    if (!user) throw rpcUnauthorized('User no longer exists');
    return this.toProfile(user);
  }

  private toProfile(user: UserRecord): UserProfile {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
    };
  }
}
