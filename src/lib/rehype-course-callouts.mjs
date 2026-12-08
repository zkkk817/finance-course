/**
 * 零依赖 Rehype 插件：为课程正文中的「这个类比在哪里失效」和「常见误区」条目
 * 注入克制的 Callout 语义容器，保持原始标题文本、id 与 TOC 锚点不变。
 */

function getTextContent(node) {
  if (!node) return '';
  if (typeof node.value === 'string') return node.value;
  if (!Array.isArray(node.children)) return '';
  return node.children.map(getTextContent).join('');
}

function isHeading(node, tagName) {
  return node?.type === 'element' && node.tagName === tagName;
}

function isBoundaryHeading(node) {
  return isHeading(node, 'h3') && getTextContent(node).trim() === '这个类比在哪里失效';
}

function isPitfallHeading(node) {
  if (!isHeading(node, 'h2')) return false;
  const text = getTextContent(node).trim();
  return text === '常见误区' || text === '你可能想错的三件事';
}

function isPitfallLeadParagraph(node) {
  if (node?.type !== 'element' || node.tagName !== 'p') return false;
  const meaningfulChildren = (node.children ?? []).filter(
    (child) => !(child.type === 'text' && child.value.trim() === ''),
  );
  const first = meaningfulChildren[0];
  if (!first || first.type !== 'element' || first.tagName !== 'strong') return false;
  return /^[123][.\s、]/.test(getTextContent(first).trim());
}

function wrapPitfallItems(sectionNodes) {
  const result = [];
  let i = 0;

  while (i < sectionNodes.length) {
    const node = sectionNodes[i];
    if (!isPitfallLeadParagraph(node)) {
      result.push(node);
      i += 1;
      continue;
    }

    const itemNodes = [node];
    i += 1;
    while (i < sectionNodes.length && !isPitfallLeadParagraph(sectionNodes[i])) {
      itemNodes.push(sectionNodes[i]);
      i += 1;
    }

    result.push({
      type: 'element',
      tagName: 'div',
      properties: {
        className: ['prose-callout', 'prose-callout--pitfall'],
        'data-callout': 'pitfall',
      },
      children: itemNodes,
    });
  }

  return result;
}

export default function rehypeCourseCallouts() {
  return (tree) => {
    if (!Array.isArray(tree?.children)) return;

    const input = tree.children;
    const output = [];
    let i = 0;

    while (i < input.length) {
      const node = input[i];

      if (isBoundaryHeading(node)) {
        const group = [node];
        i += 1;
        while (i < input.length && !isHeading(input[i], 'h2') && !isHeading(input[i], 'h3')) {
          group.push(input[i]);
          i += 1;
        }
        output.push({
          type: 'element',
          tagName: 'aside',
          properties: {
            className: ['prose-callout', 'prose-callout--boundary'],
            'data-callout': 'boundary',
          },
          children: group,
        });
        continue;
      }

      if (isPitfallHeading(node)) {
        output.push(node);
        i += 1;
        const sectionNodes = [];
        while (i < input.length && !isHeading(input[i], 'h2')) {
          sectionNodes.push(input[i]);
          i += 1;
        }
        output.push(...wrapPitfallItems(sectionNodes));
        continue;
      }

      output.push(node);
      i += 1;
    }

    tree.children = output;
  };
}
