export type Priority = 'P0' | 'P1' | 'P2';

export interface CatalogPublishedLesson {
  id: string;
  priority: Priority;
  status: 'published';
  entryId: string;
}

export interface CatalogPlannedLesson {
  id: string;
  priority: Priority;
  status: 'planned';
  title: string;
}

export type CatalogLesson = CatalogPublishedLesson | CatalogPlannedLesson;

export interface CatalogModule {
  id: number;
  slug: string;
  title: string;
  objectives: string[];
  recommendedModuleIds: number[];
  lessons: CatalogLesson[];
}

export interface CourseCatalog {
  version: number;
  modules: CatalogModule[];
  introPath: string[];
}

export interface CourseEntryMeta {
  entryId: string;
  id: string;
  module: number;
  order: number;
  fileLabel?: string;
}

export function validateCatalog(catalog: unknown): {
  errors: string[];
  moduleMap: Map<number, CatalogModule>;
  lessonMap: Map<string, { module: CatalogModule; lesson: CatalogLesson }>;
  publishedByEntryId: Map<string, { module: CatalogModule; lesson: CatalogPublishedLesson }>;
  publishedById: Map<string, { module: CatalogModule; lesson: CatalogPublishedLesson }>;
  plannedById: Map<string, { module: CatalogModule; lesson: CatalogPlannedLesson }>;
};

export function validateCatalogWithEntries(catalog: unknown, entries: CourseEntryMeta[]): string[];
