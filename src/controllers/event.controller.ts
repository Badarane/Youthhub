import { Request, Response } from 'express';
import { PrismaClient, EventStatus, ParticipationStatus } from '../generated/prisma';
import { validationResult } from 'express-validator';

export class EventController {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient();
  }

  // Créer un nouvel événement
  public createEvent = async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const {
        title,
        description,
        content,
        location,
        address,
        latitude,
        longitude,
        startDate,
        endDate,
        image,
        maxAttendees,
        price,
        status = 'DRAFT',
        isPrivate = false,
        categoryIds = []
      } = req.body;

      const event = await this.prisma.event.create({
        data: {
          title,
          description,
          content,
          location,
          address,
          latitude: latitude ? parseFloat(latitude) : null,
          longitude: longitude ? parseFloat(longitude) : null,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          image,
          maxAttendees: maxAttendees ? parseInt(maxAttendees) : null,
          price: price ? parseFloat(price) : 0,
          status: status as EventStatus,
          isPrivate,
          createdById: req.user?.id,
          categories: {
            connect: categoryIds.map((id: string) => ({ id }))
          }
        },
        include: {
          createdBy: {
            select: {
              id: true,
              fullName: true,
              email: true
            }
          },
          categories: true
        }
      });

      res.status(201).json(event);
    } catch (error) {
      console.error('Error creating event:', error);
      res.status(500).json({ message: 'Erreur lors de la création de l\'événement' });
    }
  };

  // Récupérer tous les événements
  public getEvents = async (req: Request, res: Response) => {
    try {
      const {
        status,
        startDate,
        endDate,
        category,
        page = 1,
        limit = 10
      } = req.query;

      const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
      const take = parseInt(limit as string);

      const where: any = {};
      
      if (status) where.status = status;
      if (startDate) where.startDate = { gte: new Date(startDate as string) };
      if (endDate) where.endDate = { lte: new Date(endDate as string) };
      if (category) where.categories = { some: { id: category as string } };

      // Pour les utilisateurs non connectés ou non admin, ne montrer que les événements publiés
      if (req.user?.role !== 'ADMIN') {
        where.status = 'PUBLISHED';
        where.isPrivate = false;
      }

      const [events, total] = await Promise.all([
        this.prisma.event.findMany({
          where,
          skip,
          take,
          include: {
            createdBy: {
              select: {
                id: true,
                fullName: true
              }
            },
            categories: true,
            _count: {
              select: {
                participants: {
                  where: {
                    status: 'CONFIRMED'
                  }
                }
              }
            }
          },
          orderBy: {
            startDate: 'asc'
          }
        }),
        this.prisma.event.count({ where })
      ]);

      res.json({
        data: events,
        meta: {
          total,
          page: parseInt(page as string),
          limit: take,
          totalPages: Math.ceil(total / take)
        }
      });
    } catch (error) {
      console.error('Error fetching events:', error);
      res.status(500).json({ message: 'Erreur lors de la récupération des événements' });
    }
  };

  // Récupérer un événement par son ID
  public getEventById = async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      const event = await this.prisma.event.findUnique({
        where: { id },
        include: {
          createdBy: {
            select: {
              id: true,
              fullName: true,
              email: true
            }
          },
          categories: true,
          participants: {
            where: {
              status: 'CONFIRMED'
            },
            select: {
              id: true,
              user: {
                select: {
                  id: true,
                  fullName: true,
                  profile: true
                }
              },
              status: true,
              attended: true
            }
          },
          _count: {
            select: {
              participants: {
                where: {
                  status: 'CONFIRMED'
                }
              }
            }
          }
        }
      });

      if (!event) {
        return res.status(404).json({ message: 'Événement non trouvé' });
      }

      // Vérifier si l'utilisateur a le droit de voir l'événement
      if (event.isPrivate && req.user?.role !== 'ADMIN' && event.createdById !== req.user?.id) {
        return res.status(403).json({ message: 'Accès non autorisé à cet événement privé' });
      }

      res.json(event);
    } catch (error) {
      console.error('Error fetching event:', error);
      res.status(500).json({ message: 'Erreur lors de la récupération de l\'événement' });
    }
  };

  // Mettre à jour un événement
  public updateEvent = async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { id } = req.params;
      const {
        title,
        description,
        content,
        location,
        address,
        latitude,
        longitude,
        startDate,
        endDate,
        image,
        maxAttendees,
        price,
        status,
        isPrivate,
        categoryIds
      } = req.body;

      // Vérifier si l'événement existe et que l'utilisateur a les droits
      const existingEvent = await this.prisma.event.findUnique({ where: { id } });
      if (!existingEvent) {
        return res.status(404).json({ message: 'Événement non trouvé' });
      }

      if (existingEvent.createdById !== req.user?.id && req.user?.role !== 'ADMIN') {
        return res.status(403).json({ message: 'Non autorisé à modifier cet événement' });
      }

      const updateData: any = {};
      if (title) updateData.title = title;
      if (description !== undefined) updateData.description = description;
      if (content !== undefined) updateData.content = content;
      if (location) updateData.location = location;
      if (address !== undefined) updateData.address = address;
      if (latitude !== undefined) updateData.latitude = latitude ? parseFloat(latitude) : null;
      if (longitude !== undefined) updateData.longitude = longitude ? parseFloat(longitude) : null;
      if (startDate) updateData.startDate = new Date(startDate);
      if (endDate) updateData.endDate = new Date(endDate);
      if (image !== undefined) updateData.image = image;
      if (maxAttendees !== undefined) updateData.maxAttendees = maxAttendees ? parseInt(maxAttendees) : null;
      if (price !== undefined) updateData.price = price ? parseFloat(price) : 0;
      if (status) updateData.status = status;
      if (isPrivate !== undefined) updateData.isPrivate = isPrivate;

      const event = await this.prisma.event.update({
        where: { id },
        data: {
          ...updateData,
          ...(categoryIds && {
            categories: {
              set: categoryIds.map((id: string) => ({ id }))
            }
          })
        },
        include: {
          createdBy: {
            select: {
              id: true,
              fullName: true,
              email: true
            }
          },
          categories: true
        }
      });

      res.json(event);
    } catch (error) {
      console.error('Error updating event:', error);
      res.status(500).json({ message: 'Erreur lors de la mise à jour de l\'événement' });
    }
  };

  // Supprimer un événement
  public deleteEvent = async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      // Vérifier si l'événement existe et que l'utilisateur a les droits
      const event = await this.prisma.event.findUnique({
        where: { id },
        include: { createdBy: true }
      });

      if (!event) {
        return res.status(404).json({ message: 'Événement non trouvé' });
      }

      if (event.createdById !== req.user?.id && req.user?.role !== 'ADMIN') {
        return res.status(403).json({ message: 'Non autorisé à supprimer cet événement' });
      }

      // Supprimer les participants d'abord
      await this.prisma.eventParticipant.deleteMany({
        where: { eventId: id }
      });

      // Puis supprimer l'événement
      await this.prisma.event.delete({
        where: { id }
      });

      res.json({ message: 'Événement supprimé avec succès' });
    } catch (error) {
      console.error('Error deleting event:', error);
      res.status(500).json({ message: 'Erreur lors de la suppression de l\'événement' });
    }
  };

  // Rejoindre un événement
  public joinEvent = async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;

      // Vérifier si l'événement existe et est publié
      const event = await this.prisma.event.findUnique({
        where: { id }
      });

      if (!event) {
        return res.status(404).json({ message: 'Événement non trouvé' });
      }

      if (event.status !== 'PUBLISHED') {
        return res.status(400).json({ message: 'Cet événement n\'est pas ouvert aux inscriptions' });
      }

      // Vérifier si l'utilisateur est déjà inscrit
      const existingParticipant = await this.prisma.eventParticipant.findFirst({
        where: {
          eventId: id,
          userId
        }
      });

      if (existingParticipant) {
        return res.status(400).json({ message: 'Vous êtes déjà inscrit à cet événement' });
      }

      // Vérifier s'il reste de la place
      if (event.maxAttendees) {
        const participantCount = await this.prisma.eventParticipant.count({
          where: {
            eventId: id,
            status: 'CONFIRMED'
          }
        });

        if (participantCount >= event.maxAttendees) {
          // Mettre en liste d'attente
          await this.prisma.eventParticipant.create({
            data: {
              eventId: id,
              userId,
              status: 'WAITING_LIST'
            }
          });
          
          return res.json({ 
            message: 'Événement complet, vous avez été placé sur liste d\'attente',
            status: 'WAITING_LIST'
          });
        }
      }

      // Inscrire l'utilisateur
      const participant = await this.prisma.eventParticipant.create({
        data: {
          eventId: id,
          userId,
          status: 'CONFIRMED'
        },
        include: {
          event: {
            select: {
              id: true,
              title: true,
              startDate: true,
              endDate: true
            }
          }
        }
      });

      // TODO: Envoyer un email de confirmation

      res.status(201).json({
        message: 'Inscription confirmée',
        status: 'CONFIRMED',
        event: participant.event
      });
    } catch (error) {
      console.error('Error joining event:', error);
      res.status(500).json({ message: 'Erreur lors de l\'inscription à l\'événement' });
    }
  };

  // Annuler une participation à un événement
  public cancelParticipation = async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;

      // Vérifier si la participation existe
      const participant = await this.prisma.eventParticipant.findFirst({
        where: {
          eventId: id,
          userId
        },
        include: {
          event: true
        }
      });

      if (!participant) {
        return res.status(404).json({ message: 'Participation non trouvée' });
      }

      // Vérifier si l'annulation est possible
      const eventDate = new Date(participant.event.startDate);
      const now = new Date();
      const diffHours = (eventDate.getTime() - now.getTime()) / (1000 * 60 * 60);

      // Si l'événement est dans moins de 24h, ne pas permettre l'annulation
      if (diffHours < 24) {
        return res.status(400).json({ 
          message: 'Impossible d\'annuler moins de 24h avant le début de l\'événement' 
        });
      }

      // Mettre à jour le statut de la participation
      await this.prisma.eventParticipant.update({
        where: { id: participant.id },
        data: { status: 'CANCELLED' }
      });

      // TODO: Gérer le remboursement si nécessaire
      // TODO: Envoyer un email de confirmation d'annulation

      res.json({ message: 'Participation annulée avec succès' });
    } catch (error) {
      console.error('Error cancelling participation:', error);
      res.status(500).json({ message: 'Erreur lors de l\'annulation de la participation' });
    }
  };

  // Gérer les participants (admin/organisateur)
  public manageParticipant = async (req: Request, res: Response) => {
    try {
      const { eventId, userId } = req.params;
      const { status, notes } = req.body;

      // Vérifier si l'utilisateur a les droits
      const event = await this.prisma.event.findUnique({
        where: { id: eventId },
        select: { createdById: true }
      });

      if (!event) {
        return res.status(404).json({ message: 'Événement non trouvé' });
      }

      if (event.createdById !== req.user?.id && req.user?.role !== 'ADMIN') {
        return res.status(403).json({ message: 'Non autorisé à gérer les participants de cet événement' });
      }

      // Mettre à jour le statut du participant
      const participant = await this.prisma.eventParticipant.upsert({
        where: {
          eventId_userId: {
            eventId,
            userId
          }
        },
        update: {
          status: status as ParticipationStatus,
          notes: notes || undefined
        },
        create: {
          eventId,
          userId,
          status: status as ParticipationStatus,
          notes: notes || undefined
        },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              profile: true
            }
          }
        }
      });

      // Si confirmation, vérifier s'il y a des places disponibles
      if (status === 'CONFIRMED') {
        const event = await this.prisma.event.findUnique({
          where: { id: eventId },
          select: { maxAttendees: true }
        });

        if (event?.maxAttendees) {
          const participantCount = await this.prisma.eventParticipant.count({
            where: {
              eventId,
              status: 'CONFIRMED'
            }
          });

          if (participantCount > event.maxAttendees) {
            // Mettre à jour le statut en liste d'attente
            await this.prisma.eventParticipant.update({
              where: { id: participant.id },
              data: { status: 'WAITING_LIST' }
            });

            return res.status(400).json({ 
              message: 'Plus de places disponibles, participant mis en liste d\'attente',
              status: 'WAITING_LIST'
            });
          }
        }
      }

      // TODO: Envoyer un email de notification au participant

      res.json({
        message: 'Statut du participant mis à jour avec succès',
        participant
      });
    } catch (error) {
      console.error('Error managing participant:', error);
      res.status(500).json({ message: 'Erreur lors de la gestion du participant' });
    }
  };

  // Marquer un participant comme présent
  public markAttendance = async (req: Request, res: Response) => {
    try {
      const { eventId, userId } = req.params;

      // Vérifier si l'utilisateur a les droits
      const event = await this.prisma.event.findUnique({
        where: { id: eventId },
        select: { createdById: true }
      });

      if (!event) {
        return res.status(404).json({ message: 'Événement non trouvé' });
      }

      if (event.createdById !== req.user?.id && req.user?.role !== 'ADMIN') {
        return res.status(403).json({ message: 'Non autorisé à gérer les présences pour cet événement' });
      }

      // Mettre à jour la présence
      const participant = await this.prisma.eventParticipant.update({
        where: {
          eventId_userId: {
            eventId,
            userId
          }
        },
        data: {
          attended: true
        },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              profile: true
            }
          }
        }
      });

      res.json({
        message: 'Présence enregistrée avec succès',
        participant
      });
    } catch (error) {
      console.error('Error marking attendance:', error);
      res.status(500).json({ message: 'Erreur lors de l\'enregistrement de la présence' });
    }
  };
}

export default new EventController();
