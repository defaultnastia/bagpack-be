import type { NextFunction, Request, Response } from 'express';
import type { UserService } from '../services/user.service.js';
export class UserController {
  constructor(private readonly service: UserService) {}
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
