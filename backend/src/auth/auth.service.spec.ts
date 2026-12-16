import { createHash } from 'crypto';
import { AuthService } from './auth.service';

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

describe('AuthService.logout', () => {
  const findOne = jest.fn();
  const update = jest.fn().mockResolvedValue(undefined);

  const makeService = (verify: jest.Mock) =>
    new AuthService(
      { findOne, update } as never,
      { verify, sign: jest.fn() } as never,
    );

  beforeEach(() => {
    findOne.mockReset();
    update.mockClear();
  });

  it('clears both hashes when the current refresh token logs out', async () => {
    const token = 'current-token';
    findOne.mockResolvedValue({ id: 'user-1', refreshTokenHash: hash(token) });
    const service = makeService(jest.fn().mockReturnValue({ sub: 'user-1' }));

    await service.logout(token);

    expect(update).toHaveBeenCalledWith('user-1', {
      refreshTokenHash: null,
      previousRefreshTokenHash: null,
    });
  });

  it('clears both hashes when the previous generation logs out', async () => {
    const token = 'previous-token';
    findOne.mockResolvedValue({
      id: 'user-1',
      refreshTokenHash: hash('newest'),
      previousRefreshTokenHash: hash(token),
    });
    const service = makeService(jest.fn().mockReturnValue({ sub: 'user-1' }));

    await service.logout(token);

    expect(update).toHaveBeenCalledWith('user-1', {
      refreshTokenHash: null,
      previousRefreshTokenHash: null,
    });
  });

  it('leaves the session alone for a stale or mismatched token', async () => {
    findOne.mockResolvedValue({ id: 'user-1', refreshTokenHash: hash('other-token') });
    const service = makeService(jest.fn().mockReturnValue({ sub: 'user-1' }));

    await service.logout('stale-token');

    expect(update).not.toHaveBeenCalled();
  });

  it('ignores an unusable token instead of throwing', async () => {
    const service = makeService(jest.fn(() => {
      throw new Error('bad');
    }));

    await service.logout('garbage');

    expect(findOne).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
});

describe('AuthService.refresh', () => {
  const findOne = jest.fn();
  const update = jest.fn().mockResolvedValue(undefined);
  const sign = jest.fn();

  const makeService = (verify: jest.Mock) =>
    new AuthService(
      { findOne, update } as never,
      { verify, sign } as never,
    );

  const makeUser = (overrides: Record<string, unknown> = {}) => ({
    id: 'user-1',
    email: 'a@b.c',
    role: 'user',
    banned: false,
    refreshTokenHash: null as string | null,
    previousRefreshTokenHash: null as string | null,
    ...overrides,
  });

  beforeEach(() => {
    findOne.mockReset();
    update.mockClear();
    sign.mockReset();
    // issueTokens signs access first, then refresh.
    sign.mockReturnValueOnce('new-access').mockReturnValueOnce('new-token');
  });

  it('rotates the refresh token and keeps the previous hash', async () => {
    findOne.mockResolvedValue(makeUser({ refreshTokenHash: hash('current') }));
    const service = makeService(jest.fn().mockReturnValue({ sub: 'user-1' }));

    await service.refresh('current');

    expect(update).toHaveBeenCalledWith('user-1', {
      refreshTokenHash: hash('new-token'),
      previousRefreshTokenHash: hash('current'),
    });
  });

  it('still honours the previous refresh-token generation', async () => {
    findOne.mockResolvedValue(
      makeUser({
        refreshTokenHash: hash('newest'),
        previousRefreshTokenHash: hash('previous'),
      }),
    );
    const service = makeService(jest.fn().mockReturnValue({ sub: 'user-1' }));

    await service.refresh('previous');

    expect(update).toHaveBeenCalled();
  });

  it('rejects a token from neither generation without rotating', async () => {
    findOne.mockResolvedValue(makeUser({ refreshTokenHash: hash('current') }));
    const service = makeService(jest.fn().mockReturnValue({ sub: 'user-1' }));

    await expect(service.refresh('stolen')).rejects.toThrow(
      'Invalid or expired refresh token',
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects a banned user without rotating', async () => {
    findOne.mockResolvedValue(makeUser({ banned: true }));
    const service = makeService(jest.fn().mockReturnValue({ sub: 'user-1' }));

    await expect(service.refresh('current')).rejects.toThrow('Account suspended');
    expect(update).not.toHaveBeenCalled();
  });
});
