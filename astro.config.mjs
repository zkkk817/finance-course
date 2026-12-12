// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeBaseLinks from './src/lib/rehype-base-links.mjs';
import rehypeCourseCallouts from './src/lib/rehype-course-callouts.mjs';

const SITE_BASE = '/finance-course';

// Astro 7 的默认 Markdown 处理器是 satteri，它不认识 remark/rehype 插件。
// 数学公式需要 remark-math + rehype-katex，所以这里显式切回 unified 处理器，
// 并让 .md 与 .mdx 共用同一条管线（MDX 集成会继承 markdown.processor）。
const mathProcessor = unified({
  remarkPlugins: [remarkMath],
  rehypePlugins: [
    [rehypeKatex, { throwOnError: false, strict: false }],
    rehypeCourseCallouts,
    [rehypeBaseLinks, { base: SITE_BASE }],
  ],
});

export default defineConfig({
  site: 'https://zkkk817.github.io',
  base: SITE_BASE,
  markdown: {
    processor: mathProcessor,
  },
  integrations: [mdx()],
  build: {
    format: 'directory',
  },
});
