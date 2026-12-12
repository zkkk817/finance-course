import { getCollection, type CollectionEntry } from 'astro:content';
import rawCatalog from '../data/course-catalog.json';
import {
  validateCatalogWithEntries,
  type CourseCatalog,
  type Priority,
} from './catalog-core.mjs';
import { withBase } from './site';

export type Course = CollectionEntry<'courses'>;

export interface ResolvedPublishedLesson {
  id: string;
  priority: Priority;
  status: 'published';
  entryId: string;
  title: string;
  url: string;
  moduleId: number;
  moduleSlug: string;
  moduleTitle: string;
  course: Course;
}

export interface ResolvedPlannedLesson {
  id: string;
  priority: Priority;
  status: 'planned';
  title: string;
  moduleId: number;
  moduleSlug: string;
  moduleTitle: string;
}

export type ResolvedLesson = ResolvedPublishedLesson | ResolvedPlannedLesson;

export interface ResolvedModuleRef {
  id: number;
  slug: string;
  title: string;
  url: string;
}

export interface ResolvedModule {
  id: number;
  slug: string;
  title: string;
  url: string;
  objectives: string[];
  recommendedModuleIds: number[];
  recommendedModules: ResolvedModuleRef[];
  lessons: ResolvedLesson[];
  publishedCount: number;
  totalCount: number;
}

export interface CatalogData {
  modules: ResolvedModule[];
  publishedLessons: ResolvedPublishedLesson[];
  allLessons: ResolvedLesson[];
  introPath: ResolvedPublishedLesson[];
  introCourseIds: string[];
  moduleById: Map<number, ResolvedModule>;
  moduleBySlug: Map<string, ResolvedModule>;
  publishedByEntryId: Map<string, ResolvedPublishedLesson>;
  publishedById: Map<string, ResolvedPublishedLesson>;
}

let cachedCatalogData: Promise<CatalogData> | undefined;

export function moduleUrl(slug: string): string {
  return withBase(`/modules/${slug}/`);
}

export function courseUrl(course: Course | { entryId: string }): string {
  const entryId = 'entryId' in course ? course.entryId : course.id;
  return withBase(`/courses/${entryId}/`);
}

export function isPlaceholder(course: Course): boolean {
  const body = course.body ?? '';
  return !body.includes('## 引言') && !body.includes('## 入口');
}

/**
 * 构建期合并 72 课统一目录与 Astro 内容集合，并执行共享双向校验。
 */
export async function loadCatalogData(): Promise<CatalogData> {
  if (!cachedCatalogData) {
    cachedCatalogData = buildCatalogData();
  }
  return cachedCatalogData;
}

async function buildCatalogData(): Promise<CatalogData> {
  const catalog = rawCatalog as CourseCatalog;
  const courses = await getCollection('courses');
  const entries = courses.map((course) => ({
    entryId: course.id,
    id: course.data.id,
    module: course.data.module,
    order: course.data.order,
    fileLabel: `${course.id}.mdx`,
  }));

  const errors = validateCatalogWithEntries(catalog, entries);
  if (errors.length > 0) {
    throw new Error(`课程目录双向校验失败：\n- ${errors.join('\n- ')}`);
  }

  const courseByEntryId = new Map<string, Course>(courses.map((course) => [course.id, course]));
  const rawModuleById = new Map(catalog.modules.map((mod) => [mod.id, mod]));

  const modules: ResolvedModule[] = [];
  const publishedLessons: ResolvedPublishedLesson[] = [];
  const allLessons: ResolvedLesson[] = [];
  const moduleById = new Map<number, ResolvedModule>();
  const moduleBySlug = new Map<string, ResolvedModule>();
  const publishedByEntryId = new Map<string, ResolvedPublishedLesson>();
  const publishedById = new Map<string, ResolvedPublishedLesson>();

  for (const mod of catalog.modules) {
    const lessons: ResolvedLesson[] = [];
    let publishedCount = 0;

    for (const item of mod.lessons) {
      if (item.status === 'published') {
        const course = courseByEntryId.get(item.entryId)!;
        const resolved: ResolvedPublishedLesson = {
          id: item.id,
          priority: item.priority,
          status: 'published',
          entryId: item.entryId,
          title: course.data.title,
          url: courseUrl({ entryId: item.entryId }),
          moduleId: mod.id,
          moduleSlug: mod.slug,
          moduleTitle: mod.title,
          course,
        };
        lessons.push(resolved);
        publishedLessons.push(resolved);
        allLessons.push(resolved);
        publishedByEntryId.set(resolved.entryId, resolved);
        publishedById.set(resolved.id, resolved);
        publishedCount += 1;
      } else {
        const resolved: ResolvedPlannedLesson = {
          id: item.id,
          priority: item.priority,
          status: 'planned',
          title: item.title,
          moduleId: mod.id,
          moduleSlug: mod.slug,
          moduleTitle: mod.title,
        };
        lessons.push(resolved);
        allLessons.push(resolved);
      }
    }

    const recommendedModules: ResolvedModuleRef[] = mod.recommendedModuleIds.map((recId) => {
      const target = rawModuleById.get(recId)!;
      return {
        id: target.id,
        slug: target.slug,
        title: target.title,
        url: moduleUrl(target.slug),
      };
    });

    const resolvedMod: ResolvedModule = {
      id: mod.id,
      slug: mod.slug,
      title: mod.title,
      url: moduleUrl(mod.slug),
      objectives: mod.objectives,
      recommendedModuleIds: mod.recommendedModuleIds,
      recommendedModules,
      lessons,
      publishedCount,
      totalCount: lessons.length,
    };

    modules.push(resolvedMod);
    moduleById.set(resolvedMod.id, resolvedMod);
    moduleBySlug.set(resolvedMod.slug, resolvedMod);
  }

  const introPath: ResolvedPublishedLesson[] = catalog.introPath.map((id) => publishedById.get(id)!);
  const introCourseIds = introPath.map((item) => item.id);

  return {
    modules,
    publishedLessons,
    allLessons,
    introPath,
    introCourseIds,
    moduleById,
    moduleBySlug,
    publishedByEntryId,
    publishedById,
  };
}

/** 兼容旧调用：按目录已上线顺序返回已上线课程列表。 */
export async function loadCourses(): Promise<Course[]> {
  const data = await loadCatalogData();
  return data.publishedLessons.map((item) => item.course);
}

/** 按完整目录平铺过滤 planned 后计算上一课 / 下一课。 */
export function getPrevNextPublished(
  data: CatalogData,
  entryId: string,
): { previous?: ResolvedPublishedLesson; next?: ResolvedPublishedLesson } {
  const idx = data.publishedLessons.findIndex((item) => item.entryId === entryId);
  if (idx < 0) return {};
  return {
    previous: idx > 0 ? data.publishedLessons[idx - 1] : undefined,
    next: idx < data.publishedLessons.length - 1 ? data.publishedLessons[idx + 1] : undefined,
  };
}

/** 若当前课属于 12 课入门路径，返回其位置与下一入门课。 */
export function getIntroPathInfo(
  data: CatalogData,
  courseId: string,
): { index: number; total: number; nextIntro?: ResolvedPublishedLesson } | null {
  const idx = data.introPath.findIndex((item) => item.id === courseId);
  if (idx < 0) return null;
  return {
    index: idx,
    total: data.introPath.length,
    nextIntro: idx < data.introPath.length - 1 ? data.introPath[idx + 1] : undefined,
  };
}
