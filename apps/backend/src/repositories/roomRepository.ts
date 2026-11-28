import { Room } from '@twitter-clone/shared';

import { prisma } from '../prisma/client.ts';
import { User } from '../types/user.ts';

const roomRepository = {
  create: async (data: Room) =>
    await prisma.room.create({
      data: {
        users: {
          connect: data.users.map(user => ({ id: user?.id })),
        },
      },
    }),
  findByUserId: async (userId: number) =>
    await prisma.room.findMany({
      where: {
        users: {
          some: {
            id: userId,
          },
        },
      },
      include: {
        users: {
          select: {
            id: true,
            name: true,
            username: true,
            avatar: true,
          },
        },
        messages: {
          where: {
            unread: true,
            senderId: {
              not: userId,
            },
          },
          select: {
            id: true,
            unread: true,
            senderId: true,
          },
        },
      },
    }),
  findByIdForUser: async (roomId: number, userId: number) =>
    await prisma.room.findFirst({
      where: {
        id: roomId,
        users: {
          some: {
            id: userId,
          },
        },
      },
      include: {
        users: {
          select: {
            id: true,
            name: true,
            username: true,
            avatar: true,
          },
        },
      },
    }),
  findByUsers: async (users: User[]) =>
    await prisma.room.findFirst({
      where: {
        AND: [
          { users: { every: { id: { in: users.map(user => user?.id) } } } },
          ...users.map(user => ({
            users: { some: { id: user?.id } },
          })),
        ],
      },
      include: {
        messages: {
          select: {
            id: true,
            unread: true,
            senderId: true,
          },
        },
      },
    }),
};

export default roomRepository;
