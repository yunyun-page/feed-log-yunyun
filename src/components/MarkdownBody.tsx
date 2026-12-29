import { Children, cloneElement, createElement, isValidElement, memo, useMemo, type ImgHTMLAttributes, type ReactElement, type ReactNode, type SyntheticEvent } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownBodyProps {
  children: string;
  className?: string;
  id?: string;
  /** B4: 검색어 본문 하이라이트(코드 블록은 제외) */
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

// heading h1을 h2로 강등 (상세 페이지 제목이 h1이므로)
// h4/h5/h6는 semantic h4/h5/h6로 유지 (CSS worker가 스타일 적용)
const baseComponents: Components = {
  img: ({ node: _node, className, ...props }: ImgHTMLAttributes<HTMLImageElement> & { node?: unknown }) =>
    createElement('img', {
      ...props,
      loading: 'lazy',
      decoding: 'async',
      className: `markdown-img${className ? ` ${className}` : ''}`,
      onError: (e: SyntheticEvent<HTMLImageElement>) => {
        e.currentTarget.classList.add('image-error');
      },
    }),
  h1: 'h2',
  h2: 'h2',
  h3: 'h3',
  h4: 'h4',
  h5: 'h5',
  h6: 'h6',
  table: function TableWrapper(props: { node?: unknown; children?: ReactNode } & Record<string, unknown>) {
    const { node: _node, children, ...rest } = props;
    const lang = typeof document !== 'undefined' ? document.documentElement.lang : 'ko';
    const ariaLabel = lang === 'en' ? 'Table' : '표';
    return createElement('div', { className: 'table-scroll', role: 'region', 'aria-label': ariaLabel, tabIndex: 0 },
      createElement('table', rest, children)
    );
  },
} as unknown as Components;

function buildComponents(keyword: string): Components {
  return {
    ...baseComponents,
    p: function HighlightedP(props: { node?: unknown; children?: ReactNode } & Record<string, unknown>) {
      const { node: _node, children, ...rest } = props;
      return createElement('p', rest, highlightChildren(children, keyword));
    },
    li: function HighlightedLi(props: { node?: unknown; children?: ReactNode } & Record<string, unknown>) {
      const { node: _node, children, ...rest } = props;
      return createElement('li', rest, highlightChildren(children, keyword));
    },
    blockquote: function HighlightedBlockquote(props: { node?: unknown; children?: ReactNode } & Record<string, unknown>) {
      const { node: _node, children, ...rest } = props;
      return createElement('blockquote', rest, highlightChildren(children, keyword));
    },
    td: function HighlightedTd(props: { node?: unknown; children?: ReactNode } & Record<string, unknown>) {
      const { node: _node, children, ...rest } = props;
      return createElement('td', rest, highlightChildren(children, keyword));
    },
    th: function HighlightedTh(props: { node?: unknown; children?: ReactNode } & Record<string, unknown>) {
      const { node: _node, children, ...rest } = props;
      return createElement('th', rest, highlightChildren(children, keyword));
    },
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



