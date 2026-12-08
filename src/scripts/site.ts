/**
 * 站点唯一的客户端脚本：进度、自测判分、错题本、Pagefind 挂载。
 * 数据只存在 localStorage，没有账号、没有服务端。
 */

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
    // 隐私模式或存储被禁用：页面照常能用，只是记不住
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

function letterOf(index: number): string {
  return LETTERS[index] ?? String(index + 1);
}

/* ---------------------------------------------------------------- 进度 */

function syncProgressUI(): void {
  const completed = readProgress();
  const knownIds = new Set(
    Array.from(document.querySelectorAll<HTMLElement>('[data-course-status]'))
      .map((element) => element.dataset.courseId ?? '')
      .filter(Boolean),
  );
  const doneIds = Object.keys(completed).filter((id) => (knownIds.size === 0 ? true : knownIds.has(id)));

  document.querySelectorAll<HTMLElement>('[data-course-status]').forEach((element) => {
    const done = Boolean(completed[element.dataset.courseId ?? '']);
    element.dataset.state = done ? 'done' : 'todo';
    element.textContent = done ? '已读完' : '未读';
  });

  document.querySelectorAll<HTMLElement>('[data-progress-counter]').forEach((element) => {
    const total = Number(element.dataset.total ?? 0);
    element.textContent = `${Math.min(doneIds.length, total)}/${total}`;
  });

  document.querySelectorAll<HTMLElement>('[data-progress-bar]').forEach((element) => {
    const total = Number(element.dataset.total ?? 0);
    const percent = total > 0 ? Math.min((doneIds.length / total) * 100, 100) : 0;
    element.style.width = `${percent}%`;
  });

  document.querySelectorAll<HTMLButtonElement>('[data-mark-read]').forEach((button) => {
    const done = Boolean(completed[button.dataset.courseId ?? '']);
    button.dataset.state = done ? 'done' : 'todo';
    button.textContent = done ? '已读完 · 点击取消' : '标记已读完';
    button.setAttribute('aria-pressed', done ? 'true' : 'false');
  });

  document.querySelectorAll<HTMLElement>('[data-course-review-count]').forEach((element) => {
    const id = element.dataset.courseId ?? '';
    element.textContent = String(readWrongBook().filter((entry) => entry.courseId === id).length);
  });

  document.querySelectorAll<HTMLElement>('[data-review-total]').forEach((element) => {
    element.textContent = String(readWrongBook().length);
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
          result.textContent = correct
            ? `答对了，答案是 ${letterOf(payload.answer)}。`
            : `答错了：你选的是 ${letterOf(chosen)}，正确答案是 ${letterOf(payload.answer)}。已记入错题本。`;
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
  const courseMapScript = document.getElementById('course-map');
  let courseMap: CourseRef[] = [];
  try {
    courseMap = JSON.parse(courseMapScript?.textContent ?? '[]') as CourseRef[];
  } catch {
    courseMap = [];
  }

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
      link.href = course?.url ?? '/';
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
            optionItem.append(createElement('span', 'review-item__mark', '你的答案'));
          } else if (index === entry.answer) {
            optionItem.classList.add('is-correct');
            optionItem.append(createElement('span', 'review-item__mark', '正确答案'));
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
}

declare global {
  interface Window {
    PagefindUI?: new (options: PagefindUIOptions) => unknown;
  }
}

function initSearch(): void {
  const mount = document.getElementById('search');
  if (!mount) return;

  if (typeof window.PagefindUI === 'function') {
    new window.PagefindUI({ element: '#search', showSubResults: true, showImages: false });
    return;
  }

  const hint = document.querySelector<HTMLElement>('[data-search-hint]');
  if (hint) hint.hidden = false;
}

/* ---------------------------------------------------------------- 启动 */

export function initSite(): void {
  initProgress();
  initQuizzes();
  initReview();
  initSearch();
  window.addEventListener(SYNC_EVENT, syncProgressUI);
  syncProgressUI();
}
