/** 全站固定信息与课程结构常量。 */

/** 页脚默认校核日；课程页会用自己的 frontmatter `as_of` 覆盖。 */
export const SITE_AS_OF = '2026-12-01';

export const SITE_NAME = '金融知识学习';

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
