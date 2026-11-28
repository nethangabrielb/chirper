import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { existsByIdMock, findByIdMock } = vi.hoisted(() => ({
  existsByIdMock: vi.fn(),
  findByIdMock: vi.fn(),
}));

vi.mock('../src/repositories/userRepository.ts', () => ({
  default: {
    existsById: existsByIdMock,
    findById: findByIdMock,
  },
}));

import authController from '../src/controllers/guest/authController.ts';
import { createReq, createRes } from './helpers.ts';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('authController.validateUserAuthorization', () => {
  it('verifies user existence via UserRepository.existsById instead of findById', async () => {
    const token = jwt.sign({ id: 7 }, process.env.JWT_SECRET!);
    existsByIdMock.mockResolvedValue({ id: 7 });

    const req = createReq({
      headers: { authorization: `Bearer ${token}` },
    });
    const res = createRes();

    await authController.validateUserAuthorization(req as never, res as never);

    expect(existsByIdMock).toHaveBeenCalledWith(7);
    expect(findByIdMock).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ authorized: true });
  });

  it('returns authorized: false when existsById returns null', async () => {
    const token = jwt.sign({ id: 99 }, process.env.JWT_SECRET!);
    existsByIdMock.mockResolvedValue(null);

    const req = createReq({
      headers: { authorization: `Bearer ${token}` },
    });
    const res = createRes();

    await authController.validateUserAuthorization(req as never, res as never);

    expect(existsByIdMock).toHaveBeenCalledWith(99);
    expect(res.json).toHaveBeenCalledWith({ authorized: false });
  });

  it('returns authorized: true and isGuest: true for guest tokens without querying the database', async () => {
    const token = jwt.sign(
      { id: 999999999, isGuest: true },
      process.env.JWT_SECRET!
    );

    const req = createReq({
      headers: { authorization: `Bearer ${token}` },
    });
    const res = createRes();

    await authController.validateUserAuthorization(req as never, res as never);

    expect(existsByIdMock).not.toHaveBeenCalled();
    expect(findByIdMock).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ authorized: true, isGuest: true });
  });
});
