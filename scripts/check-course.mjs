import { readdirSync, readFileSync } from 'node:fs';
import { basename, join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { validateCatalogWithEntries } from '../src/lib/catalog-core.mjs';

const SECTIONS = ['引言', '核心概念', '直觉类比', '历史案例', '常见误区', '课后自测', '本课小结'];
const ALLOWED_FM_KEYS = new Set([
  'id',
  'title',
  'module',
  'stage',
  'order',
  'concept',
  'minutes',
  'case',
  'us_compare',
  'as_of',
  'sources',
]);

const courseDir = process.argv[2] ?? fileURLToPath(new URL('../src/content/courses/', import.meta.url));
const catalogPath = process.argv[3] ?? fileURLToPath(new URL('../src/data/course-catalog.json', import.meta.url));

let failures = 0;

function check(condition, message) {
  if (condition) return;
  console.error(`FAIL ${message}`);
  failures += 1;
}

// 递归发现所有 .mdx 文件（与 Astro glob pattern 范围一致）
function discoverMdxFiles(rootDir, currentDir = rootDir) {
  const results = [];
  for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
    const fullPath = join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...discoverMdxFiles(rootDir, fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.mdx')) {
      const rel = relative(rootDir, fullPath).split(/[/\\]/).join(posix.sep);
      results.push({ fullPath, relPath: rel, entryId: rel.replace(/\.mdx$/, '') });
    }
  }
  return results.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

function validateFrontmatterStrict(fm, relPath) {
  if (!fm || typeof fm !== 'object' || Array.isArray(fm)) {
    check(false, `${relPath} frontmatter 必须是 YAML 对象`);
    return false;
  }

  let ok = true;
  const fail = (msg) => {
    check(false, msg);
    ok = false;
  };

  for (const key of Object.keys(fm)) {
    if (!ALLOWED_FM_KEYS.has(key)) {
      fail(`${relPath} frontmatter 包含未定义字段「${key}」（strictObject 门禁）`);
    }
  }

  if (typeof fm.id !== 'string' || !/^\d+-\d+$/.test(fm.id)) {
    fail(`${relPath} frontmatter.id 非法：预期「模块号-课号」，实际 ${JSON.stringify(fm.id)}`);
  }
  if (typeof fm.title !== 'string' || fm.title.trim().length === 0) {
    fail(`${relPath} frontmatter.title 不能为空`);
  }
  if (!Number.isInteger(fm.module) || fm.module < 0 || fm.module > 7) {
    fail(`${relPath} frontmatter.module 预期 0–7 整数，实际 ${JSON.stringify(fm.module)}`);
  }
  if (!Number.isInteger(fm.stage) || fm.stage < 1 || fm.stage > 4) {
    fail(`${relPath} frontmatter.stage 预期 1–4 整数，实际 ${JSON.stringify(fm.stage)}`);
  }
  if (!Number.isInteger(fm.order) || fm.order <= 0) {
    fail(`${relPath} frontmatter.order 预期正整数，实际 ${JSON.stringify(fm.order)}`);
  }
  if (typeof fm.concept !== 'string' || fm.concept.trim().length === 0) {
    fail(`${relPath} frontmatter.concept 不能为空`);
  }
  if (!Number.isInteger(fm.minutes) || fm.minutes <= 0) {
    fail(`${relPath} frontmatter.minutes 预期正整数，实际 ${JSON.stringify(fm.minutes)}`);
  }
  if (typeof fm.case !== 'string' || fm.case.trim().length === 0) {
    fail(`${relPath} frontmatter.case 不能为空`);
  }
  if (typeof fm.us_compare !== 'boolean') {
    fail(`${relPath} frontmatter.us_compare 预期布尔值，实际 ${JSON.stringify(fm.us_compare)}`);
  }
  if (typeof fm.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fm.as_of)) {
    fail(`${relPath} frontmatter.as_of 预期 YYYY-MM-DD，实际 ${JSON.stringify(fm.as_of)}`);
  }
  if (!Array.isArray(fm.sources) || fm.sources.length === 0 || !fm.sources.every((s) => typeof s === 'string' && s.trim().length > 0)) {
    fail(`${relPath} frontmatter.sources 必须是非空字符串数组`);
  }

  return ok;
}

let catalog;
try {
  catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
} catch (err) {
  console.error(`FAIL 无法读取目录文件 ${catalogPath}：${err.message}`);
  process.exit(1);
}

const files = discoverMdxFiles(courseDir);
const parsedEntries = [];

for (const { fullPath, relPath, entryId } of files) {
  const initialFailures = failures;
  const source = readFileSync(fullPath, 'utf8').replace(/^\uFEFF/, '').replaceAll('\r\n', '\n');
  const entry = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source);
  if (!entry) {
    check(false, `${relPath} 缺少 frontmatter 或正文`);
    continue;
  }

  const [, rawMetadata, body] = entry;
  let fm;
  try {
    fm = parseYaml(rawMetadata);
  } catch (err) {
    check(false, `${relPath} frontmatter YAML 解析失败：${err.message}`);
    continue;
  }

  validateFrontmatterStrict(fm, relPath);

  const id = typeof fm?.id === 'string' ? fm.id : '';
  const fileName = basename(relPath);
  check(Boolean(id) && fileName.startsWith(`${id}-`), `${relPath} 课号与文件名不符：预期以「${id}-」开头，实际 ${fileName}`);

  parsedEntries.push({
    entryId,
    id,
    module: fm?.module,
    order: fm?.order,
    fileLabel: relPath,
  });

  // 拒绝占位正文
  check(!body.includes('本课正文待交付'), `${relPath} 仍含占位文案「本课正文待交付」`);

  const prose = body.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, '');
  const blocks = [...prose.matchAll(/^##[ \t]+([^\n]+)\n/mg)];
  const actual = blocks.map((match) => match[1].trim());
  check(JSON.stringify(actual) === JSON.stringify(SECTIONS), `${relPath} 七节顺序错误：预期 ${SECTIONS.join(' → ')}，实际 ${actual.join(' → ')}`);

  function section(title) {
    const index = actual.indexOf(title);
    if (index === -1) return '';
    const heading = blocks[index];
    return prose.slice(heading.index + heading[0].length, blocks[index + 1]?.index);
  }

  check(/^###[ \t]+这个类比在哪里失效[ \t]*$/m.test(section('直觉类比')), `${relPath} 类比失效小节缺失`);

  const hasUsCompareHeading = /^###[ \t]+美股对照[ \t]*$/m.test(section('历史案例'));
  check(
    Boolean(fm?.us_compare) === hasUsCompareHeading,
    `${relPath} 美股对照与 us_compare 不一致：us_compare=${String(fm?.us_compare)}，历史案例含「### 美股对照」=${String(hasUsCompareHeading)}`,
  );

  const quizzes = [...section('课后自测').matchAll(/<Quiz\b([\s\S]*?)\/>/g)];
  const quizIds = quizzes.map((match) => /\bid\s*=\s*["']([^"']+)["']/.exec(match[1])?.[1]).sort();
  const expectedIds = [1, 2, 3].map((index) => `${id}-q${index}`);
  check(
    JSON.stringify(quizIds) === JSON.stringify(expectedIds) && [...prose.matchAll(/<Quiz\b/g)].length === 3,
    `${relPath} 自测区需含 ${expectedIds.join('、')}，实际 ${quizIds.join('、') || '无'}`,
  );

  const hanCount = [...body.matchAll(/\p{Script=Han}/gu)].length;
  check(hanCount >= 1500 && hanCount <= 2500, `${relPath} 篇幅超出 1500–2500 个汉字：实际 ${hanCount}`);

  if (failures === initialFailures) {
    console.log(`PASS ${id} (${entryId}) 汉字=${hanCount} 自测=${quizIds.length}`);
  }
}

// 共用目录双向校验
const catalogErrors = validateCatalogWithEntries(catalog, parsedEntries);
for (const err of catalogErrors) {
  check(false, `目录校验: ${err}`);
}

const totalCatalogLessons = Array.isArray(catalog?.modules)
  ? catalog.modules.reduce((sum, mod) => sum + (Array.isArray(mod.lessons) ? mod.lessons.length : 0), 0)
  : 0;
const publishedCatalogCount = Array.isArray(catalog?.modules)
  ? catalog.modules.reduce(
      (sum, mod) => sum + (Array.isArray(mod.lessons) ? mod.lessons.filter((l) => l.status === 'published').length : 0),
      0,
    )
  : 0;
const plannedCatalogCount = totalCatalogLessons - publishedCatalogCount;

console.log(
  `RESULT catalog_total=${totalCatalogLessons} published=${publishedCatalogCount} planned=${plannedCatalogCount} mdx=${files.length} failures=${failures}`,
);
process.exitCode = failures ? 1 : 0;
