import { Request, Response } from 'express';

import jwt from 'jsonwebtoken';

import followRepository from '../../repositories/followRepository.ts';
import roomService from '../../services/roomService.ts';
import UserService from '../../services/userService.ts';
import { client } from '../../supabase/client.ts';
import type { RegistrationBody } from '../../types/auth.ts';
import { User } from '../../types/user.ts';
import { GENERIC_ERROR_MESSAGE } from '../../utils/errorMessage.ts';

const userController = (() => {
  const getUser = async (req: Request<{ id: string }>, res: Response) => {
    try {
      const user = await UserService.getUserById(Number(req.params.id));
      return res.status(200).json({ status: 'success', data: user });
    } catch (err: unknown) {
      return res.status(err instanceof Error ? 404 : 500).json({
        status: 'error',
        message: err instanceof Error ? err.message : GENERIC_ERROR_MESSAGE,
      });
    }
  };

  const getAllUsers = async (_req: Request, res: Response) => {
    try {
      const user: User = _req.user as User;
      if (_req.query.current) {
        if ((_req.user as User).isGuest) {
          return res.json({ status: 'success', data: _req.user });
        }
        const [updatedUser, followers, followings, rooms] = await Promise.all([
          UserService.getUserProfileById(user?.id),
          followRepository.findFollowers(user?.id),
          followRepository.findFollowings(user?.id),
          roomService.getUserRooms(user?.id),
        ]);
        const modifiedUser = {
          id: user?.id,
          name: updatedUser.name,
          username: updatedUser.username,
          email: updatedUser.email,
          avatar: updatedUser.avatar,
          cover: updatedUser.cover,
          onboarded: user.onboarded,
          followers,
          followings,
          rooms,
        };
        return res.json({ status: 'success', data: modifiedUser });
      } else if (_req.query.chatUsersList) {
        const followings = await followRepository.findFollowings(user?.id);

        if (!followings) {
          return res.json({
            status: 'error',
            message: 'Failed to fetch user ',
          });
        }

        const followingsUpdated = followings.map(
          following => following.following
        );

        const users = await UserService.getUserChatList(user?.id, followings);

        if (!users) {
          return res.json({
            status: 'error',
            message: 'Failed to fetch users',
          });
        }

        const usersArray = [...followingsUpdated, ...users];

        return res.json({ status: 'success', data: usersArray });
      } else if (_req.query.user) {
        const users = await UserService.getUserSearchResults(
          _req.query.user as string
        );

        if (!users) {
          return res.json({
            status: 'error',
            message: 'Failed to fetch users',
          });
        }

        return res.json({ status: 'success', data: users });
      } else if (_req.query.list === 'followList') {
        let users;
        const currentUser = _req.user as User;
        if (_req.query.limit) {
          if (!currentUser.isGuest) {
            users = await UserService.getFollowListsLimit(
              Number(_req.query.limit),
              currentUser?.id
            );

            if (!users) {
              throw new Error('Failed to fetch users');
            }

            return res.json({
              status: 'success',
              data: users,
            });
          } else {
            users = await UserService.getFollowListsLimit(
              Number(_req.query.limit)
            );
            if (!users) {
              throw new Error('Failed to fetch users');
            }

            return res.json({
              status: 'success',
              data: users,
            });
          }
        } else if (_req.query.page) {
          const pageParam = Number(_req.query.page);
          users = await UserService.getFollowLists(currentUser?.id, pageParam);

          if (!users) {
            throw new Error('Failed to fetch users');
          }

          return res.json({
            status: 'success',
            data: { data: users, nextPage: Number(_req.query.page) + 1 },
          });
        }
      } else {
        const users = await UserService.getAllUsers();
        return res.json({ status: 'success', data: users });
      }
    } catch (err: unknown) {
      res.json({
        status: 'error',
        message: err instanceof Error ? err.message : GENERIC_ERROR_MESSAGE,
      });
    }
  };

  const updateUser = async (
    req: Request<{ id: string }, object, Partial<RegistrationBody>>,
    res: Response
  ) => {
    try {
      const reqUser = req.user as User;

      if (Number(req.params.id) !== reqUser.id) {
        throw new Error('You are unauthorized to perform this action.');
      }

      // check if there is file
      if (req.files && !Array.isArray(req.files)) {
        const files = req.files;
        const fileKeys = Object.keys(files).filter(key => files[key]?.[0]);

        if (fileKeys.length > 0) {
          const currentUser = await UserService.getUserProfileById(reqUser.id);

          for (const keys of fileKeys) {
            const uploadedFile = files[keys][0];

            // upload file
            const { data, error } = await client.storage
              .from('images')
              .upload(
                `${req.body.username}-${keys}-${Date.now().toString()}`,
                uploadedFile.buffer,
                {
                  cacheControl: '3600',
                  contentType: uploadedFile.mimetype,
                  upsert: false,
                }
              );

            if (error) {
              throw new Error('There was an error processing the form.');
            }

            // get the file public link
            const { data: image } = client.storage
              .from('images')
              .getPublicUrl(data.path);

            if (keys === 'avatar') {
              req.body = { ...req.body, avatar: image.publicUrl };
            } else if (keys === 'cover') {
              req.body = { ...req.body, cover: image.publicUrl };
            }

            // delete the old avatar or cover photo from the user
            const imageLink =
              keys === 'avatar' ? currentUser.avatar : currentUser.cover;

            const fileName = imageLink?.split('/images/')[1];

            if (fileName && fileName !== 'default-avatar.jpg') {
              await client.storage.from('images').remove([fileName]);
            }
          }
        }
      }

      const updatedUser = await UserService.updateUser(
        Number(req.params.id),
        req.body
      );
      return res.json({
        status: 'success',
        message: 'Profile updated successfully!',
        data: updatedUser,
      });
    } catch (err: unknown) {
      return res.json({
        status: 'error',
        message: err instanceof Error ? err.message : GENERIC_ERROR_MESSAGE,
      });
    }
  };

  const deleteUser = async (req: Request<{ id: string }>, res: Response) => {
    try {
      const reqUser = req.user as User;

      if (Number(req.params.id) !== reqUser.id) {
        throw new Error('You are unauthorized to perform this action.');
      }

      await UserService.deleteUser(Number(req.params.id));
      res.json({ status: 'success', message: 'User deleted' });
    } catch (err: unknown) {
      res.json({
        status: 'error',
        message: err instanceof Error ? err.message : GENERIC_ERROR_MESSAGE,
      });
    }
  };

  const getAvailability = async (
    req: Request<
      { username: string },
      object,
      object,
      { property: 'username' | 'email'; value: string }
    >,
    res: Response
  ) => {
    try {
      let user;
      let currentUser;
      let currentUserId;
      const propertyToCheck = req.query.property;
      const value = req.query.value;

      const cookies = req.cookies;
      const token = cookies.token; // Bearer TOKEN

      if (token) {
        currentUser = jwt.verify(token, process.env.JWT_SECRET!) as User;

        currentUserId = currentUser?.id;
      }

      // check either username or email of it is taken
      if (propertyToCheck === 'username') {
        if (currentUserId) {
          user = await UserService.getUserByUsername(value, currentUserId);
        } else {
          user = await UserService.getUserByUsername(value);
        }
      } else if (propertyToCheck === 'email') {
        user = await UserService.getUserByEmail(value);
      }

      if (user) {
        res.json({ status: 'error', message: 'already taken' });
      } else {
        res.status(404).json({ status: 'success', message: 'not taken' });
      }
    } catch (err: unknown) {
      res.json({
        status: 'error',
        message: err instanceof Error ? err.message : GENERIC_ERROR_MESSAGE,
      });
    }
  };

  return {
    getUser,
    getAllUsers,
    updateUser,
    deleteUser,
    getAvailability,
  };
})();

export default userController;
