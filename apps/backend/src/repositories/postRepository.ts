import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../prisma/client.ts';
import { Post } from '../types/post.ts';

const postAuthorSelect = {
  avatar: true,
  username: true,
  name: true,
  id: true,
  createdAt: true,
  _count: {
    select: {
      Followers: true,
      Followings: true,
      Post: true,
    },
  },
} satisfies Prisma.UserSelect;

const postCountSelect = {
  select: {
    Like: true,
    replies: {
      where: {
        deleted: false,
      },
    },
  },
} satisfies Prisma.PostCountOutputTypeDefaultArgs;

const repliesByLikesOrder = {
  Like: {
    _count: 'desc',
  },
} satisfies Prisma.PostOrderByWithRelationInput;

const buildRepliesInclude = (orderBy: Prisma.PostOrderByWithRelationInput) =>
  ({
    where: {
      deleted: false,
    },
    include: {
      _count: postCountSelect,
      user: {
        select: postAuthorSelect,
      },
      Like: {
        select: {
          userId: true,
        },
      },
      bookmarks: true,
    },
    orderBy,
  }) satisfies Prisma.Post$repliesArgs;

const basePostInclude = {
  _count: postCountSelect,
  user: {
    select: postAuthorSelect,
  },
  Like: {
    select: {
      userId: true,
    },
  },
  replies: buildRepliesInclude(repliesByLikesOrder),
  bookmarks: true,
} satisfies Prisma.PostInclude;

const postWithParentReplyInclude = {
  ...basePostInclude,
  reply: {
    include: basePostInclude,
  },
} satisfies Prisma.PostInclude;

const postRepository = {
  create: (data: Post) => prisma.post.create({ data }),
  findById: (id: number) =>
    prisma.post.findUnique({
      where: { id },
      include: {
        ...basePostInclude,
        replies: buildRepliesInclude({ createdAt: 'desc' }),
      },
    }),
  findAll: () =>
    prisma.post.findMany({
      where: {
        deleted: false,
        replyId: null,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: 20,
      include: basePostInclude,
    }),
  findAllByCursor: (cursor: number) =>
    prisma.post.findMany({
      where: {
        deleted: false,
        replyId: null,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      cursor: { id: cursor },
      skip: 1,
      take: 20,
      include: basePostInclude,
    }),
  findRepliesByUserId: (id: number) =>
    prisma.post.findMany({
      where: {
        replyId: {
          not: null,
        },
        userId: id,
        deleted: false,
      },
      orderBy: {
        createdAt: 'desc',
      },
      include: postWithParentReplyInclude,
    }),
  findLikedPostsByUserId: (id: number) =>
    prisma.post.findMany({
      where: {
        Like: {
          some: {
            userId: id,
          },
        },
        deleted: false,
      },
      orderBy: {
        createdAt: 'desc',
      },
      include: postWithParentReplyInclude,
    }),
  findByBookmarked: (userId: number) =>
    prisma.bookmark.findMany({
      where: { userId, post: { deleted: false } },
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        post: {
          include: postWithParentReplyInclude,
        },
      },
    }),
  findByFollowing: (id: number) =>
    prisma.post.findMany({
      where: {
        deleted: false,
        user: { Followings: { some: { followerId: id } } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: 20,
      include: postWithParentReplyInclude,
    }),
  findByFollowingCursor: (id: number, cursor: number) =>
    prisma.post.findMany({
      where: {
        deleted: false,
        user: { Followings: { some: { followerId: id } } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      cursor: { id: cursor },
      skip: 1,
      take: 20,
      include: postWithParentReplyInclude,
    }),
  findAuthorId: (id: number) =>
    prisma.post.findUnique({ where: { id }, select: { userId: true } }),
  deleteById: (id: number) =>
    prisma.post.update({ where: { id }, data: { deleted: true } }),
};

export default postRepository;
