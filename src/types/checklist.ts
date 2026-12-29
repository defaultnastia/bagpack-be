export enum ChecklistType {
  LUGGAGE = 'Luggage', //clothes, toiletries, medications, devices, etc.
  SNACKS = 'Snacks', //food, drinks, etc.
  PETS = 'Pets',
  SOUVENIRS = 'Souvenirs',
  DOCUMENTS = 'Documents',
  AMUSEMENT = 'Amusement', //movies, books, games, etc.
  CUSTOM = 'Custom', //custom lists
}

export enum LuggageChecklistSubtype {
  CLOTHES = 'Clothes and Footwear',
  TOILETRIES = 'Toiletries',
  MEDICATIONS = 'Medications',
  DEVICES = 'Devices',
  ACCESSORIES = 'Accessories',
}

export enum SnacksChecklistItems {
  DRINKS = 'Drinks',
  NUTS = 'Nuts',
}

export enum PetsChecklistItems {
  FOOD = 'Food',
  TOYS = 'Toys',
  LEASH = 'Leash',
  CARRIER = 'Carrier',
}

export enum SouvenirsChecklistItems {
  LOCAL_PRODUCTS = 'Local Products',
  HANDICRAFTS = 'Handicrafts',
  POSTCARDS = 'Postcards',
}

export enum DocumentsChecklistSubtype {
  TRAVEL = 'Travel',
  PERSONAL = 'Personal',
}

export enum TravelDocumentsChecklistItems {
  INSURANCE = 'Insurance',
  TICKETS = 'Tickets',
  HOTEL_BOOKING = 'Hotel Booking',
  CAR_RENTAL = 'Car Rental',
}

export enum PersonalDocumentsChecklistItems {
  PASSPORT = 'Passport',
  ID_CARD = 'ID Card',
  VISA = 'Visa',
  DRIVER_LICENSE = 'Driver License',
  CREDIT_CARDS = 'Credit Cards',
}

export enum AmusementChecklistItems {
  MOVIES = 'Movies',
  BOOKS = 'Books',
  GAMES = 'Games',
}

export type ChecklistSubtype =
  LuggageChecklistSubtype | DocumentsChecklistSubtype;

export type ChecklistItems =
  | SnacksChecklistItems
  | PetsChecklistItems
  | SouvenirsChecklistItems
  | TravelDocumentsChecklistItems
  | PersonalDocumentsChecklistItems
  | AmusementChecklistItems;
