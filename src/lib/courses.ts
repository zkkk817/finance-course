import { getCollection, type CollectionEntry } from 'astro:content';

export type Course = CollectionEntry<'courses'>;

/**
 * 读取全部课程并做跨文件校验：
 * - 课号 id 不重复
 * - order 不重复，且必须从 1 开始连续
 * 任何一条不满足都在构建期抛错（zod 只管单文件，跨文件约束必须自己校验）。
 */
export async function loadCourses(): Promise<Course[]> {
  const courses = (await getCollection('courses')).sort((a, b) => a.data.order - b.data.order);
  const ids = new Set<string>();
  const orders = new Set<number>();

  for (const course of courses) {
    if (ids.has(course.data.id)) {
      throw new Error(`课号重复：「${course.data.id}」出现在多个文件里（${course.id}.mdx）`);
    }
    ids.add(course.data.id);

    if (orders.has(course.data.order)) {
      throw new Error(`order 重复：${course.data.order}（${course.id}.mdx）`);
    }
    orders.add(course.data.order);
  }

  courses.forEach((course, index) => {
    if (course.data.order !== index + 1) {
      throw new Error(
        `order 必须从 1 连续编号：第 ${index + 1} 课应为 order ${index + 1}，但 ${course.id}.mdx 是 ${course.data.order}`,
      );
    }
  });

  return courses;
}

/**
 * 占位课：正文还没交付时只写一句话摘要 + 「本课正文待交付」。
 * 用正文里是否出现固定二级标题「## 入口」判断，不额外发明 frontmatter 字段。
 */
export function isPlaceholder(course: Course): boolean {
  return !(course.body ?? '').includes('## 入口');
}

export function courseUrl(course: Course): string {
  return `/courses/${course.id}/`;
}
