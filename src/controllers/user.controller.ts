import { Request, Response } from 'express';
import { PrismaClient } from '../generated/prisma';
import { validationResult } from 'express-validator';
import { hash } from 'bcryptjs';

export class UserController {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient();
  }

  // Récupérer tous les utilisateurs (admin seulement)
  public getUsers = async (req: Request, res: Response) => {
    try {
      const users = await this.prisma.user.findMany({
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
          createdAt: true,
          profile: true
        }
      });
      res.json(users);
    } catch (error) {
      console.error('Error fetching users:', error);
      res.status(500).json({ message: 'Erreur lors de la récupération des utilisateurs' });
    }
  };

  // Récupérer un utilisateur par son ID
  public getUserById = async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const user = await this.prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          profile: true
        }
      });

      if (!user) {
        return res.status(404).json({ message: 'Utilisateur non trouvé' });
      }

      res.json(user);
    } catch (error) {
      console.error('Error fetching user:', error);
      res.status(500).json({ message: 'Erreur lors de la récupération de l\'utilisateur' });
    }
  };

  // Mettre à jour un utilisateur
  public updateUser = async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { id } = req.params;
      const { fullName, email, password, role, isActive, ...profileData } = req.body;

      const updateData: any = {};
      if (fullName) updateData.fullName = fullName;
      if (email) updateData.email = email;
      if (password) {
        updateData.password = await hash(password, 10);
      }
      if (role && req.user?.role === 'ADMIN') {
        updateData.role = role;
      }
      if (typeof isActive === 'boolean' && req.user?.role === 'ADMIN') {
        updateData.isActive = isActive;
      }

      const user = await this.prisma.user.update({
        where: { id },
        data: {
          ...updateData,
          ...(Object.keys(profileData).length > 0 && {
            profile: {
              upsert: {
                create: { ...profileData },
                update: { ...profileData }
              }
            }
          })
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
          profile: true
        }
      });

      res.json(user);
    } catch (error) {
      console.error('Error updating user:', error);
      res.status(500).json({ message: 'Erreur lors de la mise à jour de l\'utilisateur' });
    }
  };

  // Supprimer un utilisateur (soft delete)
  public deleteUser = async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      // Vérifier si l'utilisateur existe
      const user = await this.prisma.user.findUnique({ where: { id } });
      if (!user) {
        return res.status(404).json({ message: 'Utilisateur non trouvé' });
      }

      // Soft delete en marquant comme inactif
      await this.prisma.user.update({
        where: { id },
        data: { isActive: false }
      });

      res.json({ message: 'Utilisateur désactivé avec succès' });
    } catch (error) {
      console.error('Error deleting user:', error);
      res.status(500).json({ message: 'Erreur lors de la suppression de l\'utilisateur' });
    }
  };

  // Récupérer le profil de l'utilisateur connecté
  public getMyProfile = async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          profile: true,
          events: {
            include: {
              event: {
                select: {
                  id: true,
                  title: true,
                  startDate: true,
                  endDate: true,
                  status: true
                }
              }
            }
          },
          eventsCreated: {
            select: {
              id: true,
              title: true,
              startDate: true,
              endDate: true,
              status: true
            }
          },
          payments: {
            select: {
              id: true,
              amount: true,
              status: true,
              createdAt: true,
              event: {
                select: {
                  id: true,
                  title: true
                }
              }
            }
          }
        }
      });

      if (!user) {
        return res.status(404).json({ message: 'Utilisateur non trouvé' });
      }

      res.json(user);
    } catch (error) {
      console.error('Error fetching user profile:', error);
      res.status(500).json({ message: 'Erreur lors de la récupération du profil' });
    }
  };

  // Mettre à jour le profil de l'utilisateur connecté
  public updateMyProfile = async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const userId = req.user?.id;
      const { fullName, email, currentPassword, newPassword, ...profileData } = req.body;

      const updateData: any = {};
      if (fullName) updateData.fullName = fullName;
      if (email) updateData.email = email;

      // Vérifier et mettre à jour le mot de passe si fourni
      if (currentPassword && newPassword) {
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (!user) {
          return res.status(404).json({ message: 'Utilisateur non trouvé' });
        }
        
        const isMatch = await compare(currentPassword, user.password);
        if (!isMatch) {
          return res.status(400).json({ message: 'Mot de passe actuel incorrect' });
        }
        
        updateData.password = await hash(newPassword, 10);
      }

      const updatedUser = await this.prisma.user.update({
        where: { id: userId },
        data: {
          ...updateData,
          ...(Object.keys(profileData).length > 0 && {
            profile: {
              upsert: {
                create: { ...profileData },
                update: { ...profileData }
              }
            }
          })
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
          profile: true
        }
      });

      res.json(updatedUser);
    } catch (error) {
      console.error('Error updating profile:', error);
      res.status(500).json({ message: 'Erreur lors de la mise à jour du profil' });
    }
  };
}

export default new UserController();
