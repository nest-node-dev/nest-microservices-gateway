import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { RpcException } from '@nestjs/microservices';
import { AuthService } from './auth.service';
import { InMemoryUsersRepository } from './users/in-memory-users.repository';

function build() {
  const config = new ConfigService({ BCRYPT_ROUNDS: 4, JWT_EXPIRES_IN: '1h' });
  const jwt = new JwtService({ secret: 'test-secret', signOptions: { expiresIn: '1h' } });
  return new AuthService(new InMemoryUsersRepository(), jwt, config);
}

const credentials = { email: 'Ada@Example.com', name: 'Ada', password: 'password123' };

async function errorOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (err) {
    return err instanceof RpcException ? err.getError() : err;
  }
  throw new Error('expected promise to reject');
}

describe('AuthService', () => {
  it('signs up a user without exposing the password hash', async () => {
    const service = build();
    const profile = await service.signup(credentials);

    expect(profile.email).toBe('ada@example.com');
    expect(profile).not.toHaveProperty('passwordHash');
  });

  it('rejects a duplicate email with 409', async () => {
    const service = build();
    await service.signup(credentials);

    const error = await errorOf(service.signup({ ...credentials, email: 'ada@example.com' }));
    expect(error).toMatchObject({ statusCode: 409 });
  });

  it('logs in and issues a token that validates back to the user', async () => {
    const service = build();
    const created = await service.signup(credentials);

    const result = await service.login({ email: 'ada@example.com', password: 'password123' });
    const validated = await service.validateToken(result.accessToken);

    expect(validated.id).toBe(created.id);
  });

  it('rejects a wrong password with 401', async () => {
    const service = build();
    await service.signup(credentials);

    const error = await errorOf(service.login({ email: 'ada@example.com', password: 'nope-nope' }));
    expect(error).toMatchObject({ statusCode: 401 });
  });

  it('rejects a malformed token with 401', async () => {
    const error = await errorOf(build().validateToken('not-a-jwt'));
    expect(error).toMatchObject({ statusCode: 401 });
  });
});
