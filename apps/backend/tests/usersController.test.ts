import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  deleteUserMock,
  updateUserMock,
  getUserByIdMock,
  getUserProfileByIdMock,
  getUserRoomsMock,
  findFollowersMock,
  findFollowingsMock,
} = vi.hoisted(() => ({
  deleteUserMock: vi.fn(),
  updateUserMock: vi.fn(),
  getUserByIdMock: vi.fn(),
  getUserProfileByIdMock: vi.fn(),
  getUserRoomsMock: vi.fn(),
  findFollowersMock: vi.fn(),
  findFollowingsMock: vi.fn(),
}));

vi.mock('../src/services/userService.ts', () => ({
  default: {
    createNewUser: vi.fn(),
    loginUser: vi.fn(),
    getUserById: getUserByIdMock,
    getUserProfileById: getUserProfileByIdMock,
    getAllUsers: vi.fn(),
    getUserChatList: vi.fn(),
    getUserSearchResults: vi.fn(),
    updateUser: updateUserMock,
    deleteUser: deleteUserMock,
    getUserByUsername: vi.fn(),
    getUserByEmail: vi.fn(),
    getFollowLists: vi.fn(),
    getFollowListsLimit: vi.fn(),
  },
}));

vi.mock('../src/services/roomService.ts', () => ({
  default: { createRoom: vi.fn(), getUserRooms: getUserRoomsMock },
}));

vi.mock('../src/repositories/followRepository.ts', () => ({
  default: {
    create: vi.fn(),
    findFollowings: findFollowingsMock,
    findFollowers: findFollowersMock,
    deleteById: vi.fn(),
    findById: vi.fn(),
  },
}));

import usersController from '../src/controllers/admin/usersController.ts';
import { createReq, createRes } from './helpers.ts';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('usersController.deleteUser', () => {
  it('deletes the user when the authenticated user owns the account', async () => {
    deleteUserMock.mockResolvedValue({ id: 5 });
    const req = createReq({ params: { id: '5' }, user: { id: 5 } });
    const res = createRes();

    await usersController.deleteUser(req as never, res as never);

    expect(deleteUserMock).toHaveBeenCalledWith(5);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'success' })
    );
  });

  it('rejects when the authenticated user tries to delete another account', async () => {
    const req = createReq({ params: { id: '99' }, user: { id: 5 } });
    const res = createRes();

    await usersController.deleteUser(req as never, res as never);

    expect(deleteUserMock).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'error',
        message: 'You are unauthorized to perform this action.',
      })
    );
  });
});

describe('usersController.getAllUsers (?current=true)', () => {
  it('fetches profile, followers, followings, and rooms in parallel using getUserProfileById', async () => {
    const profile = {
      id: 5,
      name: 'Alice',
      username: 'alice',
      email: 'alice@example.com',
      avatar: 'https://example.com/a.jpg',
      cover: 'https://example.com/c.jpg',
      onboarded: true,
    };
    const followers = [{ id: 1, followerId: 2 }];
    const followings = [{ id: 2, followingId: 3 }];
    const rooms = [{ id: 10, messages: [] }];

    let resolveProfile!: (value: typeof profile) => void;
    const profilePromise = new Promise<typeof profile>(resolve => {
      resolveProfile = resolve;
    });

    getUserProfileByIdMock.mockReturnValue(profilePromise);
    findFollowersMock.mockResolvedValue(followers);
    findFollowingsMock.mockResolvedValue(followings);
    getUserRoomsMock.mockResolvedValue(rooms);

    const req = createReq({
      query: { current: 'true' },
      user: { id: 5, onboarded: true },
    });
    const res = createRes();

    const pending = usersController.getAllUsers(req as never, res as never);

    // All four queries should be kicked off immediately in parallel before profile resolves
    expect(getUserProfileByIdMock).toHaveBeenCalledWith(5);
    expect(findFollowersMock).toHaveBeenCalledWith(5);
    expect(findFollowingsMock).toHaveBeenCalledWith(5);
    expect(getUserRoomsMock).toHaveBeenCalledWith(5);
    expect(getUserByIdMock).not.toHaveBeenCalled();

    resolveProfile(profile);
    await pending;

    expect(res.json).toHaveBeenCalledWith({
      status: 'success',
      data: {
        id: 5,
        name: 'Alice',
        username: 'alice',
        email: 'alice@example.com',
        avatar: 'https://example.com/a.jpg',
        cover: 'https://example.com/c.jpg',
        onboarded: true,
        followers,
        followings,
        rooms,
      },
    });
  });
});
