/**
 * 统一课程目录与 MDX 双向校验核心逻辑（供 Node 校验脚本与 Astro 构建期共用）。
 */

export const VALID_PRIORITIES = new Set(['P0', 'P1', 'P2']);
export const VALID_STATUSES = new Set(['published', 'planned']);
export const LESSON_ID_RE = /^\d+-\d+$/;

/**
 * 校验目录 JSON 本身的结构、唯一性、前缀匹配、推荐先修无环、入门路径有效性。
 * 返回错误消息数组（空数组表示通过）。
 */
export function validateCatalog(catalog) {
  const errors = [];
  const fail = (msg) => errors.push(msg);

  if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) {
    fail('catalog 根节点必须是对象');
    return { errors, moduleMap: new Map(), lessonMap: new Map(), publishedByEntryId: new Map(), publishedById: new Map(), plannedById: new Map() };
  }

  if (catalog.version !== 1) {
    fail(`catalog.version 预期 1，实际 ${JSON.stringify(catalog.version)}`);
  }

  if (!Array.isArray(catalog.modules) || catalog.modules.length === 0) {
    fail('catalog.modules 必须是非空数组');
    return { errors, moduleMap: new Map(), lessonMap: new Map(), publishedByEntryId: new Map(), publishedById: new Map(), plannedById: new Map() };
  }

  const moduleMap = new Map();
  const slugSet = new Set();
  const lessonMap = new Map();
  const publishedByEntryId = new Map();
  const publishedById = new Map();
  const plannedById = new Map();

  for (let mIdx = 0; mIdx < catalog.modules.length; mIdx += 1) {
    const mod = catalog.modules[mIdx];
    const ctx = `modules[${mIdx}]`;
    if (!mod || typeof mod !== 'object') {
      fail(`${ctx} 必须是对象`);
      continue;
    }

    if (!Number.isInteger(mod.id) || mod.id < 0 || mod.id > 7) {
      fail(`${ctx}.id 预期 0–7 整数，实际 ${JSON.stringify(mod.id)}`);
    } else if (moduleMap.has(mod.id)) {
      fail(`${ctx}.id 重复：模块 ${mod.id}`);
    } else {
      moduleMap.set(mod.id, mod);
    }

    const expectedSlug = Number.isInteger(mod.id) ? `m${mod.id}` : null;
    if (typeof mod.slug !== 'string' || !mod.slug) {
      fail(`${ctx}.slug 必须是非空字符串，实际 ${JSON.stringify(mod.slug)}`);
    } else {
      if (expectedSlug && mod.slug !== expectedSlug) {
        fail(`模块 ${mod.id} 的 slug 预期 ${expectedSlug}，实际 ${mod.slug}`);
      }
      if (slugSet.has(mod.slug)) {
        fail(`模块 slug 重复：${mod.slug}`);
      }
      slugSet.add(mod.slug);
    }

    if (typeof mod.title !== 'string' || !mod.title.trim()) {
      fail(`模块 ${mod.id ?? ctx} 的 title 不能为空`);
    }

    if (!Array.isArray(mod.objectives) || mod.objectives.length === 0 || !mod.objectives.every((o) => typeof o === 'string' && o.trim())) {
      fail(`模块 ${mod.id ?? ctx} 的 objectives 必须是非空字符串数组`);
    }

    if (!Array.isArray(mod.recommendedModuleIds)) {
      fail(`模块 ${mod.id ?? ctx} 的 recommendedModuleIds 必须是数组`);
    }

    if (!Array.isArray(mod.lessons)) {
      fail(`模块 ${mod.id ?? ctx} 的 lessons 必须是数组`);
      continue;
    }

    for (let lIdx = 0; lIdx < mod.lessons.length; lIdx += 1) {
      const lesson = mod.lessons[lIdx];
      const lCtx = `模块 ${mod.id ?? mIdx} lessons[${lIdx}]`;
      if (!lesson || typeof lesson !== 'object') {
        fail(`${lCtx} 必须是对象`);
        continue;
      }

      if (typeof lesson.id !== 'string' || !LESSON_ID_RE.test(lesson.id)) {
        fail(`${lCtx}.id 格式非法：预期「模块号-课号」，实际 ${JSON.stringify(lesson.id)}`);
      } else {
        const prefix = Number(lesson.id.split('-')[0]);
        if (Number.isInteger(mod.id) && prefix !== mod.id) {
          fail(`目录课号 ${lesson.id} 前缀 ${prefix} 与所属模块 ${mod.id} 不一致`);
        }
        if (lessonMap.has(lesson.id)) {
          fail(`目录课号重复：${lesson.id}`);
        } else {
          lessonMap.set(lesson.id, { module: mod, lesson });
        }
      }

      if (!VALID_PRIORITIES.has(lesson.priority)) {
        fail(`目录课号 ${lesson.id ?? lCtx} 的 priority 预期 P0|P1|P2，实际 ${JSON.stringify(lesson.priority)}`);
      }

      if (!VALID_STATUSES.has(lesson.status)) {
        fail(`目录课号 ${lesson.id ?? lCtx} 的 status 预期 published|planned，实际 ${JSON.stringify(lesson.status)}`);
        continue;
      }

      if (lesson.status === 'published') {
        if (typeof lesson.entryId !== 'string' || !lesson.entryId.trim()) {
          fail(`上线课 ${lesson.id ?? lCtx} 缺少有效的 entryId`);
        } else if (publishedByEntryId.has(lesson.entryId)) {
          fail(`目录 entryId 重复：${lesson.entryId}（课号 ${lesson.id}）`);
        } else {
          publishedByEntryId.set(lesson.entryId, { module: mod, lesson });
        }
        if (typeof lesson.id === 'string') {
          publishedById.set(lesson.id, { module: mod, lesson });
        }
      } else if (lesson.status === 'planned') {
        if ('entryId' in lesson && lesson.entryId !== undefined) {
          fail(`规划课 ${lesson.id ?? lCtx} 禁止包含 entryId（实际：${JSON.stringify(lesson.entryId)}）`);
        }
        if (typeof lesson.title !== 'string' || !lesson.title.trim()) {
          fail(`规划课 ${lesson.id ?? lCtx} 缺少有效 title`);
        }
        if (typeof lesson.id === 'string') {
          plannedById.set(lesson.id, { module: mod, lesson });
        }
      }
    }
  }

  // 校验 recommendedModuleIds 存在性、无自引用、无环
  for (const [modId, mod] of moduleMap) {
    if (!Array.isArray(mod.recommendedModuleIds)) continue;
    const seenRec = new Set();
    for (const recId of mod.recommendedModuleIds) {
      if (!Number.isInteger(recId) || !moduleMap.has(recId)) {
        fail(`模块 ${modId} 的 recommendedModuleIds 引用了不存在的模块：${JSON.stringify(recId)}`);
      } else if (recId === modId) {
        fail(`模块 ${modId} 的 recommendedModuleIds 不能引用自身`);
      } else if (seenRec.has(recId)) {
        fail(`模块 ${modId} 的 recommendedModuleIds 重复引用模块 ${recId}`);
      }
      seenRec.add(recId);
    }
  }

  // DFS 检环（0=未访问, 1=访问中, 2=已完成）
  const visitState = new Map();
  function dfsCycle(modId, stack) {
    visitState.set(modId, 1);
    const mod = moduleMap.get(modId);
    const recs = Array.isArray(mod?.recommendedModuleIds) ? mod.recommendedModuleIds : [];
    for (const nextId of recs) {
      if (!moduleMap.has(nextId)) continue;
      const state = visitState.get(nextId) ?? 0;
      if (state === 1) {
        const cyclePath = [...stack.slice(stack.indexOf(nextId)), nextId].map((x) => `m${x}`).join(' -> ');
        fail(`模块推荐先修存在环：${cyclePath}`);
      } else if (state === 0) {
        dfsCycle(nextId, [...stack, nextId]);
      }
    }
    visitState.set(modId, 2);
  }
  for (const modId of moduleMap.keys()) {
    if ((visitState.get(modId) ?? 0) === 0) {
      dfsCycle(modId, [modId]);
    }
  }

  // 校验 introPath
  if (!Array.isArray(catalog.introPath) || catalog.introPath.length === 0) {
    fail('catalog.introPath 必须是非空数组');
  } else {
    const seenIntro = new Set();
    for (const id of catalog.introPath) {
      if (typeof id !== 'string' || !id) {
        fail(`catalog.introPath 包含非法课号：${JSON.stringify(id)}`);
        continue;
      }
      if (seenIntro.has(id)) {
        fail(`catalog.introPath 课号重复：${id}`);
        continue;
      }
      seenIntro.add(id);
      if (!publishedById.has(id)) {
        const isPlanned = plannedById.has(id);
        fail(`catalog.introPath 中的 ${id} 必须是已上线（published）课程，实际：${isPlanned ? 'planned' : '不存在'}`);
      }
    }
  }

  return { errors, moduleMap, lessonMap, publishedByEntryId, publishedById, plannedById };
}

/**
 * 双向校验目录与已加载的 MDX 条目集合。
 * entries: Array<{ entryId: string, id: string, module: number, order: number, fileLabel?: string }>
 */
export function validateCatalogWithEntries(catalog, entries) {
  const base = validateCatalog(catalog);
  const errors = [...base.errors];
  const fail = (msg) => errors.push(msg);

  const entryByEntryId = new Map();
  const entryByLessonId = new Map();
  const orders = new Set();

  for (const entry of entries) {
    const label = entry.fileLabel ?? `${entry.entryId}.mdx`;
    if (entryByEntryId.has(entry.entryId)) {
      fail(`MDX entryId 重复：${entry.entryId}（${label}）`);
    } else {
      entryByEntryId.set(entry.entryId, entry);
    }

    if (typeof entry.id === 'string') {
      if (entryByLessonId.has(entry.id)) {
        fail(`MDX 课号重复：「${entry.id}」出现在多个文件（${label}）`);
      } else {
        entryByLessonId.set(entry.id, entry);
      }
    }

    if (!Number.isInteger(entry.order) || entry.order < 1) {
      fail(`MDX ${label} 的 order 必须是正整数，实际 ${JSON.stringify(entry.order)}`);
    } else if (orders.has(entry.order)) {
      fail(`MDX order 重复：${entry.order}（${label}）`);
    } else {
      orders.add(entry.order);
    }
  }

  // 校验 order 连续 1..N
  const sortedOrders = [...orders].sort((a, b) => a - b);
  for (let i = 0; i < sortedOrders.length; i += 1) {
    if (sortedOrders[i] !== i + 1) {
      fail(`MDX order 必须从 1 连续编号：预期 ${i + 1}，实际 ${sortedOrders[i]}`);
      break;
    }
  }

  // 正向：目录 published 项必须恰好匹配一份同 entryId、同 data.id、同 data.module 的 MDX
  const claimedEntryIds = new Set();
  for (const [entryId, { module: mod, lesson }] of base.publishedByEntryId) {
    const entry = entryByEntryId.get(entryId);
    if (!entry) {
      fail(`上线课 ${lesson.id}（预期 entryId=${entryId}）缺少对应 MDX 正文文件`);
      continue;
    }
    claimedEntryIds.add(entryId);
    const label = entry.fileLabel ?? `${entry.entryId}.mdx`;
    if (entry.id !== lesson.id) {
      fail(`上线课 ${lesson.id}（${label}）frontmatter id 不匹配：预期 ${lesson.id}，实际 ${entry.id}`);
    }
    if (entry.module !== mod.id) {
      fail(`上线课 ${lesson.id}（${label}）frontmatter module 不匹配：预期 ${mod.id}，实际 ${entry.module}`);
    }
  }

  // 反向：规划项不能有同课号 MDX
  for (const [lessonId, { lesson }] of base.plannedById) {
    const entry = entryByLessonId.get(lessonId);
    if (entry) {
      const label = entry.fileLabel ?? `${entry.entryId}.mdx`;
      fail(`规划课 ${lesson.id} 不应存在 MDX 正文文件，但发现了 ${label}`);
    }
  }

  // 反向：每份 MDX 必须被唯一上线项认领（禁止孤儿 MDX）
  for (const entry of entries) {
    if (!claimedEntryIds.has(entry.entryId)) {
      const label = entry.fileLabel ?? `${entry.entryId}.mdx`;
      fail(`孤儿 MDX 未在目录中登记为 published：${label}（id=${entry.id}, entryId=${entry.entryId}）`);
    }
  }

  // 双向等值断言
  if (base.publishedByEntryId.size !== entries.length) {
    fail(`目录 published 课数（${base.publishedByEntryId.size}）与 MDX 文件数（${entries.length}）不一致`);
  }

  return errors;
}
