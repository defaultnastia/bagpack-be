import { Timestamp } from 'firebase-admin/firestore';
import { AppError } from '../errors/app-error.js';
import type { TripRepository } from '../repositories/trip.repository.js';
import type {
  CreateTripInput,
  NestedOperations,
  PublicTripPage,
  Trip,
  UpdateTripInput,
} from '../types/trip.js';

function ordered(trip: Trip): Trip {
  return {
    ...trip,
    routePoints: [...trip.routePoints].sort((a, b) => a.order - b.order),
  };
}

function publicView(trip: Trip): Trip {
  return ordered({
    ...trip,
    checklists: trip.checklists.filter((checklist) => !checklist.isPrivate),
  });
}

function applyOperations<T extends { id: string }, U extends { id: string }>(
  current: T[],
  operations: NestedOperations<T, U> | undefined,
  label: string,
): T[] {
  if (!operations) return current;
  const values = new Map(current.map((value) => [value.id, value]));
  for (const id of operations.remove ?? []) {
    if (!values.delete(id))
      throw new AppError(400, `${label} '${id}' does not exist`);
  }
  for (const update of operations.update ?? []) {
    const existing = values.get(update.id);
    if (!existing)
      throw new AppError(400, `${label} '${update.id}' does not exist`);
    values.set(update.id, { ...existing, ...update });
  }
  for (const addition of operations.add ?? []) {
    if (values.has(addition.id))
      throw new AppError(400, `Duplicate ${label} ID '${addition.id}'`);
    values.set(addition.id, addition);
  }
  return [...values.values()];
}

export class TripService {
  constructor(private readonly trips: TripRepository) {}

  async create(userId: string, input: CreateTripInput): Promise<Trip> {
    const now = Timestamp.now();
    const isPrivate = input.isPrivate ?? false;
    const checklists = (input.checklists ?? []).map((checklist) => ({
      ...checklist,
      isPrivate: isPrivate ? true : (checklist.isPrivate ?? false),
    }));
    return ordered(
      await this.trips.create({
        userId,
        name: input.name,
        description: input.description ?? '',
        duration: input.duration,
        routePoints: input.routePoints ?? [],
        isPrivate,
        checklists,
        createdAt: now,
        updatedAt: now,
      }),
    );
  }

  async findAllForOwner(userId: string): Promise<Trip[]> {
    return (await this.trips.findByUserId(userId)).map(ordered);
  }

  async findForOwner(id: string, userId: string): Promise<Trip> {
    const trip = await this.trips.findById(id);
    if (!trip || trip.userId !== userId)
      throw new AppError(404, 'Trip not found');
    return ordered(trip);
  }

  async update(
    id: string,
    userId: string,
    input: UpdateTripInput,
  ): Promise<Trip> {
    const current = await this.findForOwner(id, userId);
    const routePoints = applyOperations(
      current.routePoints,
      input.routePoints,
      'route point',
    );
    let checklists = applyOperations(
      current.checklists,
      input.checklists,
      'checklist',
    );
    const isPrivate = input.isPrivate ?? current.isPrivate;
    if (isPrivate)
      checklists = checklists.map((checklist) => ({
        ...checklist,
        isPrivate: true,
      }));
    return ordered(
      await this.trips.update(id, {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && {
          description: input.description,
        }),
        ...(input.duration !== undefined && { duration: input.duration }),
        ...(input.isPrivate !== undefined && { isPrivate }),
        ...(input.routePoints !== undefined && { routePoints }),
        ...(input.checklists !== undefined || isPrivate ? { checklists } : {}),
        updatedAt: Timestamp.now(),
      }),
    );
  }

  async delete(id: string, userId: string): Promise<void> {
    await this.findForOwner(id, userId);
    await this.trips.delete(id);
  }

  async findPublicById(id: string): Promise<Trip> {
    const trip = await this.trips.findById(id);
    if (!trip || trip.isPrivate) throw new AppError(404, 'Trip not found');
    return publicView(trip);
  }

  async findPublicPage(cursor?: string): Promise<PublicTripPage> {
    let afterId: string | undefined;
    if (cursor) {
      try {
        afterId = Buffer.from(cursor, 'base64url').toString('utf8');
        if (!afterId) throw new Error();
      } catch {
        throw new AppError(400, 'Invalid pagination cursor');
      }
    }
    const results = await this.trips.findPublicPage(21, afterId);
    const hasMore = results.length > 20;
    const page = results.slice(0, 20);
    return {
      data: page.map(publicView),
      pagination: {
        nextCursor: hasMore
          ? Buffer.from(page[page.length - 1].id).toString('base64url')
          : null,
      },
    };
  }
}
