import type { NextFunction, Request, Response } from 'express';
import type { TripService } from '../services/trip.service.js';

export class TripController {
  constructor(private readonly service: TripService) {}

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res
        .status(201)
        .json(await this.service.create(req.authUser!.uid, req.body));
    } catch (error) {
      next(error);
    }
  };
  findAll = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await this.service.findAllForOwner(req.authUser!.uid));
    } catch (error) {
      next(error);
    }
  };
  findById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(
        await this.service.findForOwner(
          String(req.params.id),
          req.authUser!.uid,
        ),
      );
    } catch (error) {
      next(error);
    }
  };
  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(
        await this.service.update(
          String(req.params.id),
          req.authUser!.uid,
          req.body,
        ),
      );
    } catch (error) {
      next(error);
    }
  };
  delete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.service.delete(String(req.params.id), req.authUser!.uid);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };
  findPublic = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(
        await this.service.findPublicPage(
          typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
        ),
      );
    } catch (error) {
      next(error);
    }
  };
  findPublicById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await this.service.findPublicById(String(req.params.id)));
    } catch (error) {
      next(error);
    }
  };
}
