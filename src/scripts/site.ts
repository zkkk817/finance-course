/**
 * 站点客户端脚本：主题切换、大纲抽屉与折叠、右侧 TOC 联动、进度、自测判分、错题本、Pagefind 挂载。
 * 所有学习数据沿用 fqs:progress:v1 与 fqs:wrongbook:v1，初始化与界面切换不写旧学习记录。
 */

import { initSandboxes } from './sandboxes';
import { withBase } from '../lib/site';

interface ProgressState {
  completed: Record<string, number>;
}

interface WrongEntry {
  quizId: string;
  courseId: string;
  question: string;
  options: string[];
  answer: number;
  chosen: number;
  explain: string;
  createdAt: string;
  updatedAt: string;
}

interface QuizPayload {
  id: string;
  question: string;
  options: string[];
  answer: number;
  explain: string;
}

interface CourseRef {
  id: string;
  title: string;
  url: string;
}

const PROGRESS_KEY = 'fqs:progress:v1';
const WRONG_KEY = 'fqs:wrongbook:v1';
const THEME_KEY = 'fqs:theme:v1';
const SIDEBAR_KEY = 'fqs:sidebar:v1';
const SYNC_EVENT = 'fqs:sync';
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(SYNC_EVENT));
  } catch {
    // 存储被禁用或配额满：当前页仍可操作
  }
}

function writeRaw(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 忽略存储异常，当前页状态已生效
  }
}

function readProgress(): Record<string, number> {
  const state = readJson<Partial<ProgressState>>(PROGRESS_KEY, {});
  const completed = state.completed;
  return completed && typeof completed === 'object' ? completed : {};
}

function readWrongBook(): WrongEntry[] {
  const data = readJson<unknown>(WRONG_KEY, []);
  return Array.isArray(data) ? (data as WrongEntry[]) : [];
}

function readScriptJson<T>(id: string, fallback: T): T {
  const el = document.getElementById(id);
  if (!el?.textContent) return fallback;
  try {
    return JSON.parse(el.textContent) as T;
  } catch {
    return fallback;
  }
}

function letterOf(index: number): string {
  return LETTERS[index] ?? String(index + 1);
}

/* ---------------------------------------------------------------- 主题切换 */

function syncThemeButton(): void {
  const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  const label = theme === 'light' ? '切换为深色模式' : '切换为浅色模式';
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((button) => {
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
  });
}

function initTheme(): void {
  const root = document.documentElement;
  if (root.dataset.theme !== 'light' && root.dataset.theme !== 'dark') {
    root.dataset.theme = 'dark';
  }
  syncThemeButton();

  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const next = root.dataset.theme === 'light' ? 'dark' : 'light';
      root.dataset.theme = next;
      syncThemeButton();
      writeRaw(THEME_KEY, next);
    });
  });
}

/* ------------------------------------------------------------ 桌面大纲收起 */

function syncSidebarCollapseButton(): void {
  const collapsed = document.documentElement.dataset.sidebar === 'collapsed';
  const label = collapsed ? '展开课程大纲' : '收起课程大纲';
  document.querySelectorAll<HTMLButtonElement>('[data-sidebar-collapse]').forEach((button) => {
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
    button.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  });
}

function initDesktopSidebar(): void {
  const root = document.documentElement;
  if (root.dataset.sidebar !== 'collapsed' && root.dataset.sidebar !== 'expanded') {
    root.dataset.sidebar = 'expanded';
  }
  syncSidebarCollapseButton();

  document.querySelectorAll<HTMLButtonElement>('[data-sidebar-collapse]').forEach((button) => {
    button.addEventListener('click', () => {
      const next = root.dataset.sidebar === 'collapsed' ? 'expanded' : 'collapsed';
      root.dataset.sidebar = next;
      syncSidebarCollapseButton();
      writeRaw(SIDEBAR_KEY, next);
    });
  });

  // 仅在侧栏容器内部把当前课滚入可视区，不改动主窗口滚动位置
  const sidebarPanel = document.querySelector<HTMLElement>('[data-sidebar-panel]');
  const activeCourseLink = sidebarPanel?.querySelector<HTMLElement>('[data-sidebar-course][aria-current="page"]');
  if (sidebarPanel && activeCourseLink && window.matchMedia('(min-width: 1024px)').matches) {
    const panelRect = sidebarPanel.getBoundingClientRect();
    const linkRect = activeCourseLink.getBoundingClientRect();
    const offset = linkRect.top - panelRect.top + sidebarPanel.scrollTop - panelRect.height / 3;
    if (offset > 0) {
      sidebarPanel.scrollTop = offset;
    }
  }
}

/* ------------------------------------------------------------ 大纲分组折叠 */

function initOutlineAccordion(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-outline-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const groupId = button.getAttribute('aria-controls');
      if (!groupId) return;
      const list = document.getElementById(groupId);
      if (!list) return;
      const expanded = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      list.hidden = expanded;
    });
  });
}

/* -------------------------------------------------------------- 移动端抽屉 */

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => !el.hidden && el.offsetParent !== null,
  );
}

function initMobileDrawer(): void {
  const panel = document.querySelector<HTMLElement>('[data-sidebar-panel]');
  const backdrop = document.querySelector<HTMLElement>('[data-drawer-backdrop]');
  const openBtn = document.querySelector<HTMLButtonElement>('[data-drawer-open]');
  const closeBtn = document.querySelector<HTMLButtonElement>('[data-drawer-close]');
  if (!panel || !backdrop || !openBtn) return;

  const mq = window.matchMedia('(min-width: 1024px)');
  let isOpen = false;

  const syncDrawerInert = (): void => {
    if (mq.matches) {
      panel.inert = false;
      panel.removeAttribute('aria-hidden');
    } else {
      panel.inert = !isOpen;
      if (isOpen) {
        panel.removeAttribute('aria-hidden');
      } else {
        panel.setAttribute('aria-hidden', 'true');
      }
    }
  };

  const closeDrawer = (restoreFocus: boolean): void => {
    if (!isOpen) return;
    isOpen = false;
    document.body.classList.remove('is-drawer-open');
    backdrop.hidden = true;
    openBtn.setAttribute('aria-expanded', 'false');
    syncDrawerInert();
    if (restoreFocus) {
      openBtn.focus();
    }
  };

  const openDrawer = (): void => {
    if (isOpen) return;
    isOpen = true;
    document.body.classList.add('is-drawer-open');
    backdrop.hidden = false;
    openBtn.setAttribute('aria-expanded', 'true');
    syncDrawerInert();
    const target = closeBtn ?? getFocusableElements(panel)[0];
    target?.focus();
  };

  openBtn.addEventListener('click', openDrawer);
  closeBtn?.addEventListener('click', () => closeDrawer(true));
  backdrop.addEventListener('click', () => closeDrawer(true));

  document.addEventListener('keydown', (event) => {
    if (!isOpen) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeDrawer(true);
      return;
    }
    if (event.key === 'Tab') {
      const focusables = getFocusableElements(panel);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  // 跨到桌面断点时自动释放焦点锁、背景滚动锁并恢复桌面侧栏可交互态
  const onBreakpointChange = (e: MediaQueryListEvent | MediaQueryList): void => {
    if (e.matches && isOpen) {
      closeDrawer(false);
    }
    syncDrawerInert();
  };
  mq.addEventListener('change', onBreakpointChange);
  syncDrawerInert();
}

/* ------------------------------------------------------------ 右侧 TOC 联动 */

function initTocSpy(): void {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-toc-link]'));
  if (links.length === 0) return;

  const targets = links
    .map((link) => {
      const slug = link.dataset.tocLink ?? '';
      const heading = slug ? document.getElementById(slug) : null;
      return heading ? { slug, link, heading } : null;
    })
    .filter((item): item is { slug: string; link: HTMLAnchorElement; heading: HTMLElement } => Boolean(item));

  if (targets.length === 0) return;

  const setActive = (slug: string): void => {
    for (const item of targets) {
      const active = item.slug === slug;
      item.link.classList.toggle('is-active', active);
      if (active) {
        item.link.setAttribute('aria-current', 'true');
      } else {
        item.link.removeAttribute('aria-current');
      }
    }
  };

  let pinnedSlug: string | null = null;
  let pinnedUntil = 0;
  let pinTimer: ReturnType<typeof setTimeout> | undefined;

  const LEGACY_SECTION_HASH_MAP: Record<string, string> = {
    入口: '引言',
    人话解释: '核心概念',
    类比: '直觉类比',
    你可能想错的三件事: '常见误区',
    自测: '课后自测',
    一句话记住: '本课小结',
  };

  const resolveHashSlug = (rawHash: string): string => {
    if (!rawHash) return '';
    let decoded = '';
    try {
      decoded = decodeURIComponent(rawHash.replace(/^#/, ''));
    } catch {
      decoded = rawHash.replace(/^#/, '');
    }
    return LEGACY_SECTION_HASH_MAP[decoded] ?? decoded;
  };

  const findHashTarget = (): { slug: string; link: HTMLAnchorElement; heading: HTMLElement } | undefined => {
    if (!location.hash) return undefined;
    const resolved = resolveHashSlug(location.hash);
    return targets.find((item) => item.slug === resolved);
  };

  const syncLegacyHashLocation = (rawHash: string): void => {
    if (!rawHash) return;
    let decoded = '';
    try {
      decoded = decodeURIComponent(rawHash.replace(/^#/, ''));
    } catch {
      decoded = rawHash.replace(/^#/, '');
    }
    const mapped = LEGACY_SECTION_HASH_MAP[decoded];
    if (!mapped) return;
    const el = document.getElementById(mapped);
    if (!el) return;
    try {
      history.replaceState(null, '', `#${encodeURIComponent(mapped)}`);
    } catch {
      // 忽略 replaceState 异常
    }
    el.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });
  };

  const clearPin = (): void => {
    pinnedSlug = null;
    pinnedUntil = 0;
    if (pinTimer) {
      clearTimeout(pinTimer);
      pinTimer = undefined;
    }
  };

  const armPin = (slug: string): void => {
    clearPin();
    pinnedSlug = slug;
    pinnedUntil = Date.now() + 1500;
    setActive(slug);
    pinTimer = setTimeout(() => {
      pinTimer = undefined;
      update();
    }, 1550);
  };

  let ticking = false;
  const scheduleUpdate = (): void => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  };

  const update = (): void => {
    ticking = false;
    if (pinnedSlug) {
      const target = targets.find((item) => item.slug === pinnedSlug);
      if (Date.now() < pinnedUntil) {
        setActive(pinnedSlug);
        return;
      }
      if (target) {
        const rect = target.heading.getBoundingClientRect();
        if (rect.top >= -16 && rect.top < window.innerHeight) {
          setActive(pinnedSlug);
          return;
        }
      }
      clearPin();
    }

    const atBottom =
      Math.ceil(window.innerHeight + window.scrollY) >= document.documentElement.scrollHeight - 8;
    if (atBottom) {
      const hashTarget = findHashTarget();
      if (hashTarget) {
        const rect = hashTarget.heading.getBoundingClientRect();
        if (rect.top >= 0 && rect.top < window.innerHeight) {
          setActive(hashTarget.slug);
          return;
        }
      }
      setActive(targets[targets.length - 1].slug);
      return;
    }

    const offset = 110;
    let current = targets[0].slug;
    for (const item of targets) {
      if (item.heading.getBoundingClientRect().top <= offset) {
        current = item.slug;
      } else {
        break;
      }
    }
    setActive(current);
  };

  const SCROLL_KEYS = new Set(['End', 'Home', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', ' ']);

  window.addEventListener('wheel', clearPin, { passive: true });
  window.addEventListener('touchmove', clearPin, { passive: true });
  window.addEventListener(
    'pointerdown',
    (event) => {
      const el = event.target as HTMLElement | null;
      if (el?.closest('[data-toc-list]')) return;
      clearPin();
    },
    { passive: true },
  );
  window.addEventListener('keydown', (event) => {
    if (!SCROLL_KEYS.has(event.key)) return;
    if (pinnedSlug) {
      clearPin();
      scheduleUpdate();
    }
  });

  for (const item of targets) {
    item.link.addEventListener('click', () => {
      armPin(item.slug);
    });
  }

  window.addEventListener('hashchange', () => {
    syncLegacyHashLocation(location.hash);
    const hashTarget = findHashTarget();
    if (hashTarget) {
      armPin(hashTarget.slug);
    } else {
      update();
    }
  });

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  syncLegacyHashLocation(location.hash);
  const initialHash = findHashTarget();
  if (initialHash) {
    armPin(initialHash.slug);
  } else {
    update();
  }
}

/* -------------------------------------------------------------- 快捷键 Ctrl+K */

function initSearchShortcut(): void {
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      const input = document.querySelector<HTMLInputElement>('.pagefind-ui__search-input');
      if (input) {
        input.focus();
        input.select();
      } else {
        window.location.href = withBase('/search/');
      }
    }
  });
}

/* ---------------------------------------------------------------- 进度 */

function syncProgressUI(): void {
  const completed = readProgress();
  const wrongBook = readWrongBook();
  const introIds = readScriptJson<string[]>('intro-path-ids', []);
  const introRefs = readScriptJson<CourseRef[]>('intro-path-refs', []);

  // 入门路径进度：严格使用显式 introIds 集合的交集与长度
  const introDoneCount = introIds.filter((id) => Boolean(completed[id])).length;
  const introTotal = introIds.length;

  document.querySelectorAll<HTMLElement>('[data-course-status]').forEach((element) => {
    const done = Boolean(completed[element.dataset.courseId ?? '']);
    element.dataset.state = done ? 'done' : 'todo';
    element.textContent = done ? '已读完' : '未读';
  });

  document.querySelectorAll<HTMLElement>('[data-sidebar-done]').forEach((element) => {
    const id = element.dataset.sidebarDone ?? '';
    element.hidden = !Boolean(completed[id]);
  });

  document.querySelectorAll<HTMLElement>('[data-intro-progress-counter]').forEach((element) => {
    const total = introTotal || Number(element.dataset.total ?? 0);
    element.textContent = `${Math.min(introDoneCount, total)}/${total}`;
  });

  document.querySelectorAll<HTMLElement>('[data-intro-progress-bar]').forEach((element) => {
    const total = introTotal || Number(element.dataset.total ?? 0);
    const percent = total > 0 ? Math.min((introDoneCount / total) * 100, 100) : 0;
    element.style.width = `${percent}%`;
  });

  const firstUnreadIntro = introRefs.find((item) => !completed[item.id]);
  const allIntroDone = introRefs.length > 0 && !firstUnreadIntro;

  document.querySelectorAll<HTMLElement>('[data-intro-complete]').forEach((element) => {
    element.hidden = !allIntroDone;
  });

  document.querySelectorAll<HTMLAnchorElement>('[data-intro-cta]').forEach((anchor) => {
    if (firstUnreadIntro) {
      anchor.href = firstUnreadIntro.url;
      anchor.textContent =
        introDoneCount === 0
          ? `从第 ${firstUnreadIntro.id} 课开始`
          : `继续入门：${firstUnreadIntro.id} · ${firstUnreadIntro.title}`;
    } else if (introRefs[0]) {
      anchor.href = introRefs[0].url;
      anchor.textContent = '已完成全部 12 课 · 回看第 0-2 课';
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-mark-read]').forEach((button) => {
    const done = Boolean(completed[button.dataset.courseId ?? '']);
    button.dataset.state = done ? 'done' : 'todo';
    button.textContent = done ? '已读完 · 点击取消' : '标记已读完';
    button.setAttribute('aria-pressed', done ? 'true' : 'false');
  });

  document.querySelectorAll<HTMLElement>('[data-course-review-count]').forEach((element) => {
    const id = element.dataset.courseId ?? '';
    element.textContent = String(wrongBook.filter((entry) => entry.courseId === id).length);
  });

  document.querySelectorAll<HTMLElement>('[data-review-total]').forEach((element) => {
    element.textContent = String(wrongBook.length);
  });

  document.querySelectorAll<HTMLElement>('[data-review-badge]').forEach((element) => {
    element.textContent = String(wrongBook.length);
    element.hidden = wrongBook.length === 0;
  });
}

function initProgress(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-mark-read]').forEach((button) => {
    button.addEventListener('click', () => {
      const courseId = button.dataset.courseId ?? '';
      if (!courseId) return;
      const completed = readProgress();
      if (completed[courseId]) {
        delete completed[courseId];
      } else {
        completed[courseId] = Date.now();
      }
      writeJson(PROGRESS_KEY, { completed });
    });
  });
}

/* ---------------------------------------------------------------- 自测 */

function parseQuizPayload(quiz: HTMLElement): QuizPayload | null {
  const script = quiz.querySelector<HTMLScriptElement>('script[type="application/json"]');
  if (!script?.textContent) return null;
  try {
    return JSON.parse(script.textContent) as QuizPayload;
  } catch {
    return null;
  }
}

function initQuizzes(): void {
  document.querySelectorAll<HTMLElement>('[data-quiz]').forEach((quiz) => {
    const payload = parseQuizPayload(quiz);
    if (!payload) return;

    const labels = Array.from(quiz.querySelectorAll<HTMLLabelElement>('.quiz__option'));
    const result = quiz.querySelector<HTMLElement>('.quiz__result');
    const explain = quiz.querySelector<HTMLElement>('.quiz__explain');
    const courseId = payload.id.replace(/-q\d+$/, '');

    quiz.querySelectorAll<HTMLInputElement>('input[type="radio"]').forEach((input) => {
      input.addEventListener('change', () => {
        const chosen = Number(input.value);
        const correct = chosen === payload.answer;

        labels.forEach((label, index) => {
          label.classList.toggle('is-correct', index === payload.answer);
          label.classList.toggle('is-wrong', index === chosen && !correct);
        });

        if (result) {
          result.hidden = false;
          result.dataset.state = correct ? 'correct' : 'wrong';
          result.replaceChildren();
          const icon = createElement('span', 'quiz__result-icon', correct ? '✓' : '✕');
          icon.setAttribute('aria-hidden', 'true');
          result.append(icon);
          const msg = createElement(
            'span',
            'quiz__result-text',
            correct
              ? `答对了，答案是 ${letterOf(payload.answer)}。`
              : `答错了：你选的是 ${letterOf(chosen)}，正确答案是 ${letterOf(payload.answer)}。已记入错题本。`,
          );
          result.append(msg);
          if (!correct) {
            const link = createElement('a', 'quiz__review-link', '前往错题本');
            link.href = withBase(`/review/#course-${courseId}`);
            result.append(link);
          }
        }
        if (explain) explain.hidden = false;
        quiz.dataset.answered = 'true';

        if (!correct) {
          const book = readWrongBook();
          const existingIndex = book.findIndex((entry) => entry.quizId === payload.id);
          const now = new Date().toISOString();
          const entry: WrongEntry = {
            quizId: payload.id,
            courseId,
            question: payload.question,
            options: payload.options,
            answer: payload.answer,
            chosen,
            explain: payload.explain,
            createdAt: book[existingIndex]?.createdAt ?? now,
            updatedAt: now,
          };
          if (existingIndex >= 0) {
            book[existingIndex] = entry;
          } else {
            book.push(entry);
          }
          writeJson(WRONG_KEY, book);
        }

        syncProgressUI();
      });
    });
  });
}

/* -------------------------------------------------------------- 错题本 */

function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function initReview(): void {
  const root = document.querySelector<HTMLElement>('[data-review-root]');
  if (!root) return;

  const list = root.querySelector<HTMLElement>('[data-review-list]');
  if (!list) return;

  const empty = root.querySelector<HTMLElement>('[data-review-empty]');
  const actions = document.querySelector<HTMLElement>('[data-review-actions]');
  const clearButton = document.querySelector<HTMLButtonElement>('[data-review-clear]');
  const courseMap = readScriptJson<CourseRef[]>('course-map', []);

  const render = (): void => {
    const book = readWrongBook();
    list.replaceChildren();

    if (empty) empty.hidden = book.length > 0;
    if (actions) actions.hidden = book.length === 0;

    if (book.length === 0) {
      if (clearButton) {
        clearButton.dataset.confirm = 'false';
        clearButton.textContent = '清空错题本';
      }
      return;
    }

    const groups = new Map<string, WrongEntry[]>();
    for (const entry of book) {
      const group = groups.get(entry.courseId) ?? [];
      group.push(entry);
      groups.set(entry.courseId, group);
    }

    for (const [courseId, entries] of groups) {
      const course = courseMap.find((item) => item.id === courseId);
      const section = createElement('section', 'review-group');
      section.id = `course-${courseId}`;

      const heading = createElement('h2', 'review-group__title');
      const link = createElement('a', undefined, `${courseId} · ${course?.title ?? courseId}`);
      link.href = course?.url ?? withBase('/');
      heading.append(link);
      heading.append(createElement('span', 'review-group__count', `${entries.length} 题`));
      section.append(heading);

      const items = createElement('ul', 'review-list');
      for (const entry of entries) {
        const item = createElement('li', 'review-item');
        item.append(createElement('p', 'review-item__question', entry.question));

        const options = createElement('ul', 'review-item__options');
        entry.options.forEach((option, index) => {
          const optionItem = createElement('li', 'review-item__option');
          if (index === entry.chosen && index !== entry.answer) {
            optionItem.classList.add('is-wrong');
            optionItem.append(createElement('span', 'review-item__mark', '✕ 你的答案'));
          } else if (index === entry.answer) {
            optionItem.classList.add('is-correct');
            optionItem.append(createElement('span', 'review-item__mark', '✓ 正确答案'));
          }
          optionItem.append(createElement('span', undefined, `${letterOf(index)}. ${option}`));
          options.append(optionItem);
        });
        item.append(options);

        item.append(createElement('p', 'review-item__explain', `解析：${entry.explain}`));

        const mastered = createElement('button', 'review-item__mastered', '标记已掌握');
        mastered.type = 'button';
        mastered.dataset.mastered = entry.quizId;
        item.append(mastered);

        items.append(item);
      }

      section.append(items);
      list.append(section);
    }
  };

  list.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const button = target?.closest<HTMLButtonElement>('[data-mastered]');
    if (!button) return;
    const quizId = button.dataset.mastered;
    if (!quizId) return;
    writeJson(
      WRONG_KEY,
      readWrongBook().filter((entry) => entry.quizId !== quizId),
    );
    render();
  });

  if (clearButton) {
    let resetTimer: ReturnType<typeof setTimeout> | undefined;
    clearButton.addEventListener('click', () => {
      if (clearButton.dataset.confirm !== 'true') {
        clearButton.dataset.confirm = 'true';
        clearButton.textContent = '确认清空？再点一次';
        resetTimer = setTimeout(() => {
          clearButton.dataset.confirm = 'false';
          clearButton.textContent = '清空错题本';
        }, 5000);
        return;
      }
      if (resetTimer) clearTimeout(resetTimer);
      writeJson(WRONG_KEY, []);
      render();
    });
  }

  window.addEventListener(SYNC_EVENT, render);
  render();

  if (location.hash) {
    const target = document.querySelector<HTMLElement>(location.hash);
    target?.scrollIntoView({ block: 'start' });
  }
}

/* ---------------------------------------------------------------- 搜索 */

interface PagefindUIOptions {
  element: string;
  showSubResults?: boolean;
  showImages?: boolean;
  bundlePath?: string;
  baseUrl?: string;
  processTerm?: (term: string) => string;
}

declare global {
  interface Window {
    PagefindUI?: new (options: PagefindUIOptions) => unknown;
  }
}

/**
 * 防止 Pagefind zh-cn 模式对 ≥3 字母英文词按单字符反向前缀误命中（如 Payrolls 误命中 S&P 中的 P）。
 * 中文词、短缩写（如 M2）以及用户手动加引号的查询均保持原样。
 */
function normalizeSearchTerm(term: string): string {
  const trimmed = term.trim();
  if (!trimmed || trimmed.includes('"')) return term;
  return trimmed.replace(/\b[A-Za-z]{3,}\b/g, '"$&"');
}

function initSearch(): void {
  const mount = document.getElementById('search');
  if (!mount) return;

  if (typeof window.PagefindUI === 'function') {
    const bundlePath = mount.dataset.bundlePath || withBase('/pagefind/');
    const baseUrl = mount.dataset.baseUrl || withBase('/');
    new window.PagefindUI({
      element: '#search',
      showSubResults: true,
      showImages: false,
      bundlePath,
      baseUrl,
      processTerm: normalizeSearchTerm,
    });
    return;
  }

  const hint = document.querySelector<HTMLElement>('[data-search-hint]');
  if (hint) hint.hidden = false;
}

/* ---------------------------------------------------------------- 启动 */

function initReadingProgress(): void {
  const bar = document.querySelector<HTMLElement>('[data-reading-progress-bar]');
  if (!bar) return;

  let ticking = false;
  const update = (): void => {
    ticking = false;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  };

  const scheduleUpdate = (): void => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  };

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate, { passive: true });
  update();
}

export function initSite(): void {
  initTheme();
  initDesktopSidebar();
  initOutlineAccordion();
  initMobileDrawer();
  initTocSpy();
  initReadingProgress();
  initSearchShortcut();
  initProgress();
  initQuizzes();
  initSandboxes();
  initReview();
  initSearch();
  window.addEventListener(SYNC_EVENT, syncProgressUI);
  syncProgressUI();
}
