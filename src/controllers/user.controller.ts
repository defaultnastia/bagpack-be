import type { NextFunction, Request, Response } from 'express';
import type { UserService } from '../services/user.service.js';
export class UserController {
  constructor(private readonly service: UserService) {}
  initialize = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await this.service.initialize(req.authUser!));
    } catch (error) {
      next(error);
    }
  };
  findMe = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await this.service.findById(req.authUser!.uid));
    } catch (error) {
      next(error);
    }
  };
  updateMe = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await this.service.update(req.authUser!.uid, req.body));
    } catch (error) {
      next(error);
    }
  };
  deleteMe = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.service.delete(req.authUser!.uid);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };
  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(201).json(await this.service.create(req.body));
    } catch (e) {
      next(e);
    }
  };
  findAll = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await this.service.findAll());
    } catch (e) {
      next(e);
    }
  };
  findById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await this.service.findById(String(req.params.id)));
    } catch (e) {
      next(e);
    }
  };
  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await this.service.update(String(req.params.id), req.body));
    } catch (e) {
      next(e);
    }
  };
  delete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.service.delete(String(req.params.id));
      res.status(204).send();
    } catch (e) {
      next(e);
    }
  };
}
