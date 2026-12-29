import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/app-error.js';
import {
  ChecklistType,
  type Checklist,
  type RoutePoint,
} from '../types/trip.js';

const checklistTypes = new Set<string>(Object.values(ChecklistType));
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === 'string';
const isNonEmpty = (value: unknown): value is string =>
  isString(value) && value.trim().length > 0;

function fail(errors: string[]): never {
  throw new AppError(400, 'Validation failed', errors);
}

function routePoint(value: unknown, partial = false): RoutePoint {
  if (!isObject(value)) fail(['route point must be an object']);
  const errors: string[] = [];
  if (!isNonEmpty(value.id)) errors.push('route point id is required');
  if ((!partial || value.name !== undefined) && !isNonEmpty(value.name))
    errors.push('route point name is required');
  if ((!partial || value.order !== undefined) && !Number.isInteger(value.order))
    errors.push('route point order must be an integer');
  if (value.googleMapsLink !== undefined && !isString(value.googleMapsLink))
    errors.push('googleMapsLink must be a string');
  if (errors.length) fail(errors);
  return value as unknown as RoutePoint;
}

function checklist(value: unknown, partial = false): Checklist {
  if (!isObject(value)) fail(['checklist must be an object']);
  const errors: string[] = [];
  if (!isNonEmpty(value.id)) errors.push('checklist id is required');
  if ((!partial || value.name !== undefined) && !isNonEmpty(value.name))
    errors.push('checklist name is required');
  if (
    (!partial || value.type !== undefined) &&
    (!isString(value.type) || !checklistTypes.has(value.type))
  )
    errors.push('checklist type is invalid');
  if (value.isPrivate !== undefined && typeof value.isPrivate !== 'boolean')
    errors.push('checklist isPrivate must be a boolean');
  if (errors.length) fail(errors);
  if (partial) return value as unknown as Checklist;
  return {
    ...(value as unknown as Checklist),
    isPrivate: value.isPrivate === true,
  };
}

function uniqueIds(values: { id: string }[], label: string) {
  if (new Set(values.map((value) => value.id)).size !== values.length)
    fail([`duplicate ${label} IDs are not allowed`]);
}

function fullArray<T>(
  value: unknown,
  parser: (item: unknown) => T,
  label: string,
): T[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) fail([`${label} must be an array`]);
  const parsed = value.map((item) => parser(item));
  uniqueIds(parsed as { id: string }[], label.slice(0, -1));
  return parsed;
}

function operations(
  value: unknown,
  parser: (item: unknown, partial?: boolean) => { id: string },
  label: string,
) {
  if (value === undefined) return undefined;
  if (!isObject(value)) fail([`${label} must be an operations object`]);
  const add =
    value.add === undefined
      ? undefined
      : fullArray(value.add, parser, `${label} additions`);
  const update =
    value.update === undefined
      ? undefined
      : fullArray(
          value.update,
          (item) => parser(item, true),
          `${label} updates`,
        );
  let remove: string[] | undefined;
  if (value.remove !== undefined) {
    if (!Array.isArray(value.remove) || !value.remove.every(isNonEmpty))
      fail([`${label} remove must contain IDs`]);
    remove = value.remove as string[];
    if (new Set(remove).size !== remove.length)
      fail([`duplicate ${label} removal IDs are not allowed`]);
  }
  if (!add && !update && !remove) fail([`${label} operations cannot be empty`]);
  return {
    ...(add && { add }),
    ...(update && { update }),
    ...(remove && { remove }),
  };
}

export function validateCreateTrip(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  try {
    const body: unknown = req.body;
    if (!isObject(body)) fail(['request body must be an object']);
    const errors: string[] = [];
    if (!isNonEmpty(body.name)) errors.push('name is required');
    if (body.description !== undefined && !isString(body.description))
      errors.push('description must be a string');
    if (!Number.isInteger(body.duration) || Number(body.duration) < 1)
      errors.push('duration must be an integer of at least 1');
    if (body.isPrivate !== undefined && typeof body.isPrivate !== 'boolean')
      errors.push('isPrivate must be a boolean');
    if (errors.length) fail(errors);
    req.body = {
      name: (body.name as string).trim(),
      description: body.description ?? '',
      duration: body.duration,
      isPrivate: body.isPrivate ?? false,
      routePoints: fullArray(body.routePoints, routePoint, 'routePoints'),
      checklists: fullArray(body.checklists, checklist, 'checklists'),
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function validateUpdateTrip(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  try {
    const body: unknown = req.body;
    if (!isObject(body)) fail(['request body must be an object']);
    const errors: string[] = [];
    if (body.name !== undefined && !isNonEmpty(body.name))
      errors.push('name must be a non-empty string');
    if (body.description !== undefined && !isString(body.description))
      errors.push('description must be a string');
    if (
      body.duration !== undefined &&
      (!Number.isInteger(body.duration) || Number(body.duration) < 1)
    )
      errors.push('duration must be an integer of at least 1');
    if (body.isPrivate !== undefined && typeof body.isPrivate !== 'boolean')
      errors.push('isPrivate must be a boolean');
    if (errors.length) fail(errors);
    const routePoints = operations(body.routePoints, routePoint, 'routePoints');
    const checklists = operations(body.checklists, checklist, 'checklists');
    if (
      body.name === undefined &&
      body.description === undefined &&
      body.duration === undefined &&
      body.isPrivate === undefined &&
      !routePoints &&
      !checklists
    )
      fail(['at least one update is required']);
    req.body = {
      ...(body.name !== undefined && { name: (body.name as string).trim() }),
      ...(body.description !== undefined && { description: body.description }),
      ...(body.duration !== undefined && { duration: body.duration }),
      ...(body.isPrivate !== undefined && { isPrivate: body.isPrivate }),
      ...(routePoints && { routePoints }),
      ...(checklists && { checklists }),
    };
    next();
  } catch (error) {
    next(error);
  }
}
