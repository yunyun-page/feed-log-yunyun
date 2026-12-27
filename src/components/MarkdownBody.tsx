import { Children, cloneElement, createElement, isValidElement, memo, useMemo, type ReactElement, type ReactNode } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownBodyProps {
  children: string;
  className?: string;
  id?: string;
  /** B4: 검색어 본문 하이라이트 (코드 블록은 제외) */
  highlight?: string;
}

function highlightText(text: string, keyword: string): ReactNode {
  const lower = text.toLowerCase();
  const target = keyword.toLowerCase();
  const parts: ReactNode[] = [];
  let from = 0;
  let index = lower.indexOf(target);
  while (index !== -1) {
    if (index > from) parts.push(text.slice(from, index));
    parts.push(<mark key={`mark-${index}`}>{text.slice(index, index + target.length)}</mark>);
    from = index + target.length;
    index = lower.indexOf(target, from);
  }
  if (parts.length === 0) return text;
  if (from < text.length) parts.push(text.slice(from));
  return parts;
}

function highlightChildren(children: ReactNode, keyword: string): ReactNode {
  return Children.map(children, (child) => {
    if (typeof child === 'string') return highlightText(child, keyword);
    if (isValidElement(child)) {
      if (child.type === 'code' || child.type === 'pre') return child;
      const props = child.props as { children?: ReactNode };
      if (props.children === undefined) return child;
      return cloneElement(
        child as ReactElement<{ children?: ReactNode }>,
        undefined,
        highlightChildren(props.children, keyword)
      );
    }
    return child;
  });
}

function makeHighlightedTag(tag: string, keyword: string) {
  return function HighlightedTag(props: { node?: unknown; children?: ReactNode } & Record<string, unknown>) {
    const { node: _node, children, ...rest } = props;
    return createElement(tag, rest, highlightChildren(children, keyword));
  };
}

const baseComponents = {
  img: ({ node: _node, ...props }: { node?: unknown } & Record<string, unknown>) =>
    createElement('img', { ...props, loading: 'lazy', decoding: 'async' }),
} as Components;

function buildComponents(keyword: string): Components {
  return {
    ...baseComponents,
    p: makeHighlightedTag('p', keyword),
    li: makeHighlightedTag('li', keyword),
    blockquote: makeHighlightedTag('blockquote', keyword),
    td: makeHighlightedTag('td', keyword),
    th: makeHighlightedTag('th', keyword),
  } as unknown as Components;
}

const REMARK_PLUGINS = [remarkGfm];

/** 피드 카드·상세·컴포저 미리보기 공용 마크다운 렌더러 (본문이 같으면 재파싱하지 않음). */
export const MarkdownBody = memo(function MarkdownBody({ children, className, id, highlight }: MarkdownBodyProps) {
  const keyword = (highlight ?? '').trim();
  const components = useMemo(
    () => (keyword ? buildComponents(keyword) : baseComponents),
    [keyword]
  );
  return (
    <div className={className} id={id}>
      <Markdown remarkPlugins={REMARK_PLUGINS} components={components}>
        {children}
      </Markdown>
    </div>
  );
});
