import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * 课程内容契约（与 TRIT-55 / TRIT-57 的 frontmatter 基线一致）。
 * strictObject：多写字段也会报错，避免各批次自己发明字段。
 * 任何文件缺字段或类型不对，`astro build` 会直接失败。
 */
const courseSchema = z.strictObject({
  id: z.string().regex(/^\d+-\d+$/, '课号必须是「模块号-课号」，例如 1-1'),
  title: z.string().min(1, '标题不能为空'),
  module: z.number().int().min(0).max(7),
  stage: z.number().int().min(1).max(4),
  order: z.number().int().positive(),
  concept: z.string().min(1, '主概念不能为空'),
  minutes: z.number().int().positive(),
  case: z.string().min(1, '历史案例不能为空'),
  us_compare: z.boolean(),
  as_of: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'as_of 必须是 YYYY-MM-DD'),
  sources: z.array(z.string().min(1)).min(1, '至少写一条来源'),
});

export const collections = {
  courses: defineCollection({
    loader: glob({ base: './src/content/courses', pattern: '**/*.mdx' }),
    schema: courseSchema,
  }),
};
