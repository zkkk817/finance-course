/**
 * 零依赖 Rehype 插件：为 Markdown/MDX 中的站内根路径 href/src 自动补齐子路径前缀，
 * 跳过外链、协议相对路径、纯锚点与已包含前缀的链接。
 */

function normalizeBase(base) {
  if (typeof base !== 'string') return '';
  const trimmed = base.trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === '/') return '';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

function rewriteRootUrl(value, base) {
  if (!base || typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return value;
  }
  if (
    trimmed === base ||
    trimmed.startsWith(`${base}/`) ||
    trimmed.startsWith(`${base}#`) ||
    trimmed.startsWith(`${base}?`)
  ) {
    return value;
  }
  if (trimmed === '/') {
    return `${base}/`;
  }
  return `${base}${trimmed}`;
}

function visitTree(node, base) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'element' && node.properties && typeof node.properties === 'object') {
    if (typeof node.properties.href === 'string') {
      node.properties.href = rewriteRootUrl(node.properties.href, base);
    }
    if (typeof node.properties.src === 'string') {
      node.properties.src = rewriteRootUrl(node.properties.src, base);
    }
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      visitTree(child, base);
    }
  }
}

export default function rehypeBaseLinks(options = {}) {
  const base = normalizeBase(options.base);
  return (tree) => {
    if (!base) return;
    visitTree(tree, base);
  };
}
