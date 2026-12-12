/** 全站固定信息与课程结构常量。 */

/** 页脚默认校核日；课程页会用自己的 frontmatter `as_of` 覆盖。 */
export const SITE_AS_OF = '2026-12-01';

export const SITE_NAME = '金融知识学习';

/**
 * 规范化子路径前缀（根部署时为 ''，子路径部署时为 '/finance-course'）。
 */
export const BASE_PATH = (() => {
  const raw = (import.meta.env.BASE_URL ?? '/').trim().replace(/\/+$/, '');
  if (!raw || raw === '/') return '';
  return raw.startsWith('/') ? raw : `/${raw}`;
})();

/**
 * 为站内相对/根路径补齐 BASE_PATH 前缀（幂等，且自动跳过外链、协议相对路径与纯锚点）。
 */
export function withBase(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) {
    return BASE_PATH ? `${BASE_PATH}/` : '/';
  }
  if (/^(?:[a-z][a-z\d+\-.]*:|\/\/|#)/i.test(trimmed)) {
    return trimmed;
  }
  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  if (!BASE_PATH) {
    return normalized;
  }
  if (
    normalized === BASE_PATH ||
    normalized.startsWith(`${BASE_PATH}/`) ||
    normalized.startsWith(`${BASE_PATH}#`) ||
    normalized.startsWith(`${BASE_PATH}?`)
  ) {
    return normalized;
  }
  if (normalized === '/') {
    return `${BASE_PATH}/`;
  }
  return `${BASE_PATH}${normalized}`;
}

/**
 * 规范化路由 pathname（统一补全末尾 '/'），用于精确比较 aria-current。
 */
export function normalizeRoutePath(pathname: string): string {
  const withoutTrailing = pathname.replace(/\/+$/, '');
  return `${withoutTrailing || ''}/`;
}

/** 模块号 → 模块名（对应 TRIT-36 课程大纲）。 */
export const MODULES: Record<number, string> = {
  0: '出发前',
  1: '五个最基本的概念',
  2: '市场里有什么',
  3: '怎么看盘',
  4: '宏观与政治',
  5: '风险与决策',
  6: '公司与估值',
  7: '综合案例',
};

/** 学习阶段 → 阶段名。 */
export const STAGES: Record<number, string> = {
  1: '认得东西',
  2: '看懂盘',
  3: '读懂大势',
  4: '进阶',
};
