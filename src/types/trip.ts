import type { Timestamp } from 'firebase-admin/firestore';
import type {
  ChecklistItems,
  ChecklistSubtype,
  ChecklistType,
} from './checklist';

export { ChecklistType } from './checklist';

export interface RoutePoint {
  id: string;
  name: string;
  googleMapsLink?: string;
  order: number;
}

export interface Checklist {
  id: string;
  name: string;
  type: ChecklistType;
  subtype?: ChecklistSubtype;
  predefinedList?: ChecklistItems[];
  isPrivate: boolean;
}

export interface Trip {
  id: string;
  userId: string;
  name: string;
  description: string;
  duration: number;
  routePoints: RoutePoint[];
  isPrivate: boolean;
  checklists: Checklist[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CreateTripInput {
  name: string;
  description?: string;
  duration: number;
  routePoints?: RoutePoint[];
  isPrivate?: boolean;
  checklists?: Checklist[];
}

export type RoutePointUpdate = Partial<Omit<RoutePoint, 'id'>> &
  Pick<RoutePoint, 'id'>;
export type ChecklistUpdate = Partial<Omit<Checklist, 'id'>> &
  Pick<Checklist, 'id'>;

export interface NestedOperations<T, U> {
  add?: T[];
  update?: U[];
  remove?: string[];
}

export interface UpdateTripInput {
  name?: string;
  description?: string;
  duration?: number;
  isPrivate?: boolean;
  routePoints?: NestedOperations<RoutePoint, RoutePointUpdate>;
  checklists?: NestedOperations<Checklist, ChecklistUpdate>;
}

export interface PublicTripPage {
  data: Trip[];
  pagination: { nextCursor: string | null };
}
