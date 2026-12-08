import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  it('registers a new user, hashes password, and creates optional household', async () => {
    const mockTx = {
      user: {
        create: jest.fn(async ({ data }) => ({
          id: 'user-1',
          email: data.email,
          name: data.name,
          avatarUrl: null,
          createdAt: new Date(),
        })),
      },
      household: {
        create: jest.fn(async ({ data }) => ({
          id: 'hh-1',
          name: data.name,
          type: data.type,
          inviteCode: data.inviteCode,
        })),
      },
    };

    const mockPrisma = {
      user: {
        findUnique: jest.fn(async () => null),
      },
      $transaction: jest.fn(async (fn) => fn(mockTx)),
    };

    const mockJwt = {
      signAsync: jest.fn(async () => 'signed.jwt.token'),
    };

    const service = new AuthService(mockPrisma as never, mockJwt as never);

    const res = await service.register({
      name: 'Test User',
      email: 'Test@Example.com',
      password: 'Password123!',
      householdName: 'My Home',
    });

    expect(res.accessToken).toBe('signed.jwt.token');
    expect(res.user.email).toBe('test@example.com');
    expect(res.defaultHousehold?.name).toBe('My Home');
    const savedHash = mockTx.user.create.mock.calls[0][0].data.passwordHash;
    expect(savedHash).not.toBe('Password123!');
    expect(await bcrypt.compare('Password123!', savedHash)).toBe(true);
  });

  it('rejects duplicate email registration', async () => {
    const mockPrisma = {
      user: {
        findUnique: jest.fn(async () => ({ id: 'existing' })),
      },
    };
    const service = new AuthService(mockPrisma as never, {} as never);

    await expect(
      service.register({
        name: 'Dup',
        email: 'dup@example.com',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects invalid password on login', async () => {
    const passwordHash = await bcrypt.hash('CorrectPass123!', 10);
    const mockPrisma = {
      user: {
        findUnique: jest.fn(async () => ({
          id: 'user-1',
          email: 'user@example.com',
          passwordHash,
          name: 'User',
        })),
      },
    };
    const service = new AuthService(mockPrisma as never, {} as never);

    await expect(
      service.login({ email: 'user@example.com', password: 'WrongPassword' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
