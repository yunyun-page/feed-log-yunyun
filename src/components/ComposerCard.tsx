import { useEffect, useId, useRef, useState } from 'react';
import { buildMediaUrl, resolveLinkImageUrl } from '../../shared/media.ts';
import type { PostItem, PostMedia, PostType, TagSummary } from '../../shared/types.ts';
import type { ToastVariant } from '../hooks/useToast.ts';
import { useI18n } from '../i18n.tsx';
import {
  ApiError,
  createPost,
  deleteUploadedMedia,
  fetchLinkPreview,
  updatePost,
  uploadMediaFile,
} from '../services/api.ts';
import {
  AlertIcon,
  CloseIcon,
  ExternalLinkIcon,
  FileTextIcon,
  ImageIcon,
  LinkIcon,
  NewspaperIcon,
  PinIcon,
} from './Icons.tsx';
import { MarkdownBody } from './MarkdownBody.tsx';
import { MaterialIcon } from './MaterialIcon.tsx';

interface ComposerCardProps {
  existingTags: TagSummary[];
  mediaOrigin: string;
  initialPost?: PostItem | null;
  onSaved: (item: PostItem, isEdit: boolean) => void;
  onCancel?: () => void;
  onNotify: (msg: string, variant?: ToastVariant) => void;
  /**
   * compose-page: Stitch Admin Compose 전용 페이지(/admin/compose) 레이아웃.
   * inline(기본): 피드 인라인/수정 모달 공용 폼.
   */
  layout?: 'inline' | 'compose-page';
  /** compose-page 상단 바의 "피드로 돌아가기" */
  onClose?: () => void;
  onSubmittingChange?: (isSubmitting: boolean) => void;
  /** 폼 dirty 상태 변화 알림 (수정 모달의 이탈 확인용) */
  onDirtyChange?: (dirty: boolean) => void;
}

const SOFT_BODY_LIMIT = 5000;
const MAX_TAGS = 10;
const MAX_MEDIA = 4;

/** compose-page 임시저장 — 브라우저 로컬에만 보관한다 (미디어 파일은 제외). */
const COMPOSER_DRAFT_KEY = 'feedlog_composer_draft_v1';

interface ComposerDraft {
  type: PostType;
  title: string;
  body: string;
  linkUrl: string;
  linkTitle: string;
  linkDescription: string;
  linkImage: string;
  linkDomain: string;
  tags: string[];
  isPinned: boolean;
}

interface ComposerSnapshot {
  type: PostType;
  title: string;
  body: string;
  linkUrl: string;
  linkTitle: string;
  linkDescription: string;
  linkImage: string;
  linkDomain: string;
  tags: string[];
  media: { id: string; alt: string }[];
  isPinned: boolean;
}

function serializeSnapshot(snapshot: ComposerSnapshot): string {
  return JSON.stringify(snapshot);
}

function snapshotFromPost(post: PostItem): string {
  return serializeSnapshot({
    type: post.type,
    title: post.title ?? '',
    body: post.body,
    linkUrl: post.linkUrl ?? '',
    linkTitle: post.linkTitle ?? '',
    linkDescription: post.linkDescription ?? '',
    linkImage: post.linkImage ?? '',
    linkDomain: post.linkDomain ?? '',
    tags: post.tags.map((tag) => tag.name),
    media: post.media.map((m) => ({ id: m.id, alt: m.alt ?? '' })),
    isPinned: post.isPinned,
  });
}

/** 목업 규격의 "#태그1 #태그2" 텍스트 입력을 태그 배열로 변환한다 */
function parseTagsText(value: string): { tags: string[]; overflow: boolean } {
  const seen = new Set<string>();
  const tags: string[] = [];
  let overflow = false;
  for (const raw of value.split(/[\s,]+/)) {
    const clean = raw.replace(/^#+/, '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    if (tags.length >= MAX_TAGS) {
      overflow = true;
      continue;
    }
    seen.add(key);
    tags.push(clean.slice(0, 32));
  }
  return { tags, overflow };
}

function readComposerDraft(): ComposerDraft | null {
  try {
    const raw = window.localStorage.getItem(COMPOSER_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ComposerDraft>;
    const str = (v: unknown) => (typeof v === 'string' ? v : '');
    return {
      type: parsed.type === 'note' ? 'note' : 'news',
      title: str(parsed.title),
      body: str(parsed.body),
      linkUrl: str(parsed.linkUrl),
      linkTitle: str(parsed.linkTitle),
      linkDescription: str(parsed.linkDescription),
      linkImage: str(parsed.linkImage),
      linkDomain: str(parsed.linkDomain),
      tags: Array.isArray(parsed.tags)
        ? parsed.tags.filter((t): t is string => typeof t === 'string').slice(0, MAX_TAGS)
        : [],
      isPinned: parsed.isPinned === true,
    };
  } catch {
    return null;
  }
}

function hasDraftContent(draft: ComposerDraft): boolean {
  return Boolean(
    draft.title.trim() ||
      draft.body.trim() ||
      draft.linkUrl.trim() ||
      draft.tags.length > 0 ||
      draft.isPinned
  );
}

function formatToday(): string {
  const now = new Date();
  const pad = (v: number) => String(v).padStart(2, '0');
  return `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())}`;
}

export function ComposerCard({
  existingTags,
  mediaOrigin,
  initialPost = null,
  onSaved,
  onCancel,
  onNotify,
  layout = 'inline',
  onClose,
  onSubmittingChange,
  onDirtyChange,
}: ComposerCardProps) {
  const { t, lang } = useI18n();
  const isEdit = Boolean(initialPost);
  const isPageLayout = layout === 'compose-page';

  // compose-page 새 글 작성 시에만 임시저장 초안을 초기값으로 복원한다
  const [draftSnapshot] = useState<ComposerDraft | null>(() =>
    !initialPost && isPageLayout ? readComposerDraft() : null
  );

  const [type, setType] = useState<PostType>(
    initialPost?.type ?? draftSnapshot?.type ?? (isPageLayout ? 'note' : 'news')
  );
  const [title, setTitle] = useState(initialPost?.title ?? draftSnapshot?.title ?? '');
  const [body, setBody] = useState(initialPost?.body ?? draftSnapshot?.body ?? '');
  const [notePreview, setNotePreview] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [errorTarget, setErrorTarget] = useState<'body' | 'link' | null>(null);
  const [duplicatePostId, setDuplicatePostId] = useState<string | null>(null);
  const [tagOverflow, setTagOverflow] = useState(false);
  const [banner, setBanner] = useState<'restored' | 'draft' | 'published' | null>(() =>
    draftSnapshot && hasDraftContent(draftSnapshot) ? 'restored' : null
  );

  const [linkUrl, setLinkUrl] = useState(initialPost?.linkUrl ?? draftSnapshot?.linkUrl ?? '');
  const [linkTitle, setLinkTitle] = useState(initialPost?.linkTitle ?? draftSnapshot?.linkTitle ?? '');
  const [linkDescription, setLinkDescription] = useState(
    initialPost?.linkDescription ?? draftSnapshot?.linkDescription ?? ''
  );
  const [linkImage, setLinkImage] = useState(initialPost?.linkImage ?? draftSnapshot?.linkImage ?? '');
  const [linkDomain, setLinkDomain] = useState(initialPost?.linkDomain ?? draftSnapshot?.linkDomain ?? '');
  const [fetchingPreview, setFetchingPreview] = useState(false);

  const [tags, setTags] = useState<string[]>(
    initialPost?.tags.map((tag) => tag.name) ?? draftSnapshot?.tags ?? []
  );
  // compose-page 목업 규격 태그 텍스트 입력 ("#태그1 #태그2") 원본
  const [tagsText, setTagsText] = useState(() =>
    (
      initialPost?.tags.map((tag) => tag.name) ??
      draftSnapshot?.tags ??
      []
    )
      .map((tag) => `#${tag}`)
      .join(' ')
  );
  // compose-page 목업 규격 발행일 표시 필드 — 서버가 작성 시각을 발급하므로 읽기 전용
  const publishDate = formatToday();
  const [tagInput, setTagInput] = useState('');
  const [media, setMedia] = useState<PostMedia[]>(initialPost?.media ?? []);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ name: string; percent: number } | null>(null);
  const [failedUploads, setFailedUploads] = useState<File[]>([]);
  const [isPinned, setIsPinned] = useState(initialPost?.isPinned ?? draftSnapshot?.isPinned ?? false);
  const [submitting, setSubmitting] = useState(false);
  const [dragging, setDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const publishTimerRef = useRef<number | null>(null);
  const submittedRef = useRef(false);
  // 편집 모달과 인라인 컴포저가 함께 떠 있어도 필드 id가 겹치지 않게 접두사를 둔다
  const uid = useId().replace(/:/g, '');

  const currentSnapshot = serializeSnapshot({
    type,
    title,
    body,
    linkUrl,
    linkTitle,
    linkDescription,
    linkImage,
    linkDomain,
    tags,
    media: media.map((m) => ({ id: m.id, alt: m.alt ?? '' })),
    isPinned,
  });
  const initialSnapshotRef = useRef(currentSnapshot);
  const dirty = currentSnapshot !== initialSnapshotRef.current;

  useEffect(() => {
    if (!initialPost) return;
    setType(initialPost.type);
    setTitle(initialPost.title ?? '');
    setBody(initialPost.body);
    setLinkUrl(initialPost.linkUrl ?? '');
    setLinkTitle(initialPost.linkTitle ?? '');
    setLinkDescription(initialPost.linkDescription ?? '');
    setLinkImage(initialPost.linkImage ?? '');
    setLinkDomain(initialPost.linkDomain ?? '');
    const postTagsText = initialPost.tags
      .map((tag) => tag.name)
      .map((name) => `#${name}`)
      .join(' ');
    setTags(initialPost.tags.map((tag) => tag.name));
    setTagsText(postTagsText);
    setTagOverflow(false);
    setMedia(initialPost.media);
    setIsPinned(initialPost.isPinned);
    initialSnapshotRef.current = snapshotFromPost(initialPost);
  }, [initialPost]);

  // textarea 자동 높이 조절
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 460)}px`;
  }, [body, type, notePreview]);

  // compose-page 진입 시 main 랜드마크로 포커스 이동 + 최상단 스크롤
  useEffect(() => {
    if (!isPageLayout) return;
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [isPageLayout]);

  // 발행 성공 지연 타이머 정리
  useEffect(() => {
    return () => {
      if (publishTimerRef.current !== null) {
        window.clearTimeout(publishTimerRef.current);
        publishTimerRef.current = null;
      }
    };
  }, []);

  // 작성 중 이탈 시 브라우저 기본 경고 (새로고침/탭 닫기/뒤로가기)
  useEffect(() => {
    if (!isPageLayout || !dirty || banner === 'published' || submittedRef.current) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isPageLayout, dirty, banner]);

  // 부모(수정 모달)에 dirty 상태 전달
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const clearFieldError = () => {
    setFieldError(null);
    setErrorTarget(null);
  };

  const focusErrorField = (target: 'body' | 'link') => {
    if (target === 'link') {
      window.requestAnimationFrame(() => linkRef.current?.focus());
      return;
    }
    if (notePreview) setNotePreview(false);
    window.requestAnimationFrame(() => bodyRef.current?.focus());
  };

  const showFieldError = (target: 'body' | 'link', message: string) => {
    setFieldError(message);
    setErrorTarget(target);
    focusErrorField(target);
  };

  const handleLoadPreview = async (targetUrl?: string) => {
    const raw = (targetUrl ?? linkUrl).trim();
    if (!raw) return;
    setFetchingPreview(true);
    try {
      const { preview } = await fetchLinkPreview(raw);
      setLinkUrl(preview.url);
      setLinkTitle(preview.title);
      setLinkDescription(preview.description);
      setLinkImage(preview.image);
      setLinkDomain(preview.domain);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : t('admin.compose.error.network');
      onNotify(message, 'error');
    } finally {
      setFetchingPreview(false);
    }
  };

  const addTag = (raw: string) => {
    const clean = raw.replace(/^#+/, '').trim();
    if (!clean) return;
    if (tags.some((tag) => tag.toLowerCase() === clean.toLowerCase())) {
      setTagInput('');
      return;
    }
    if (tags.length >= MAX_TAGS) {
      onNotify(t('admin.compose.tagsOverflow', { n: MAX_TAGS }));
      return;
    }
    setTags((prev) => [...prev, clean.slice(0, 32)]);
    setTagInput('');
  };

  const handleUploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0 || uploadingMedia) return;

    const remaining = MAX_MEDIA - media.length;
    if (remaining <= 0) {
      onNotify(t('admin.compose.image.drop', { n: MAX_MEDIA }), 'error');
      return;
    }

    const queue = list.slice(0, remaining);
    setFailedUploads([]);
    setUploadingMedia(true);

    const failed: File[] = [];
    for (const file of queue) {
      setUploadProgress({ name: file.name, percent: 0 });
      try {
        const { media: uploaded } = await uploadMediaFile(file, (percent) => {
          setUploadProgress({ name: file.name, percent });
        });
        setMedia((prev) => [...prev, uploaded]);
      } catch {
        failed.push(file);
      }
    }

    setUploadProgress(null);
    setUploadingMedia(false);
    if (failed.length > 0) {
      setFailedUploads(failed);
      onNotify(`${t('admin.compose.image.failed')} (${failed.length})`, 'error');
    }
  };

  const retryFailedUploads = () => {
    if (failedUploads.length === 0) return;
    const retryList = failedUploads;
    setFailedUploads([]);
    void handleUploadFiles(retryList);
  };

  const handleRemoveMedia = (item: PostMedia) => {
    setMedia((prev) => prev.filter((m) => m.id !== item.id));
    // 삭제된 업로드는 서버(R2/DB)에서도 정리 — UI는 기다리지 않는다
    void deleteUploadedMedia(item.id).catch(() => {});
  };

  const selectType = (next: PostType) => {
    setType(next);
    if (next === 'news') setNotePreview(false);
  };

  const saveDraft = () => {
    try {
      window.localStorage.setItem(
        COMPOSER_DRAFT_KEY,
        JSON.stringify({
          type,
          title,
          body,
          linkUrl,
          linkTitle,
          linkDescription,
          linkImage,
          linkDomain,
          tags,
          isPinned,
        } satisfies ComposerDraft)
      );
      setBanner('draft');
    } catch {
      onNotify(t('admin.compose.error.network'), 'error');
    }
  };

  const clearDraft = () => {
    try {
      window.localStorage.removeItem(COMPOSER_DRAFT_KEY);
    } catch {
      // ignore
    }
  };

  const handleClearRestoredDraft = () => {
    clearDraft();
    setBanner(null);
  };

  const insertMarkdown = (snippet: string, placeholder?: string) => {
    const el = bodyRef.current;
    const start = el?.selectionStart ?? body.length;
    const end = el?.selectionEnd ?? body.length;
    const selected = body.slice(start, end);
    const insert = placeholder && selected ? snippet.replace(placeholder, selected) : snippet;
    const next = `${body.slice(0, start)}${insert}${body.slice(end)}`;
    setBody(next);
    if (errorTarget === 'body') clearFieldError();
    window.requestAnimationFrame(() => {
      const node = bodyRef.current;
      if (!node) return;
      const cursor = start + insert.length;
      node.focus();
      node.setSelectionRange(cursor, cursor);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || uploadingMedia || banner === 'published') return;
    await submitPost(false);
  };

  const submitPost = async (allowDuplicate: boolean) => {
    const pendingTag = tagInput.replace(/^#+/, '').trim();
    const finalTags =
      pendingTag &&
      tags.length < MAX_TAGS &&
      !tags.some((tag) => tag.toLowerCase() === pendingTag.toLowerCase())
        ? [...tags, pendingTag.slice(0, 32)]
        : tags;

    if (!body.trim() && !linkUrl.trim()) {
      showFieldError('body', t('admin.compose.error.required'));
      return;
    }
    clearFieldError();

    onSubmittingChange?.(true);
    setSubmitting(true);
    try {
      const payload = {
        type,
        title: title.trim() || null,
        body: body.trim(),
        linkUrl: linkUrl.trim() || null,
        linkTitle: linkTitle.trim() || null,
        linkDescription: linkDescription.trim() || null,
        linkImage: linkImage.trim() || null,
        linkDomain: linkDomain.trim() || null,
        isPinned,
        allowDuplicate,
        tags: finalTags,
        media: media.map((m) => ({ id: m.id, alt: m.alt })),
      };

      const { item } =
        isEdit && initialPost
          ? await updatePost(initialPost.id, payload)
          : await createPost(payload);

      setDuplicatePostId(null);
      if (!isEdit) {
        setTitle('');
        setBody('');
        setLinkUrl('');
        setLinkTitle('');
        setLinkDescription('');
        setLinkImage('');
        setLinkDomain('');
        setTags([]);
        setTagsText('');
        setTagInput('');
        setTagOverflow(false);
        setMedia([]);
        setFailedUploads([]);
        setUploadProgress(null);
        setIsPinned(false);
        setNotePreview(false);
        clearFieldError();
        clearDraft();
      }
      if (isPageLayout && !isEdit) {
        // Stitch 작성 페이지 규약 — 상태 배너를 보여준 뒤 목록으로 돌아간다
        submittedRef.current = true;
        setBanner('published');
        publishTimerRef.current = window.setTimeout(() => {
          publishTimerRef.current = null;
          onSaved(item, isEdit);
        }, 1100);
      } else {
        onSaved(item, isEdit);
      }
    } catch (err) {
      // A5: 동일 링크 중복(409)은 사용자가 명시적으로 확인하면 allowDuplicate로 재저장한다.
      if (err instanceof ApiError && err.status === 409 && !allowDuplicate) {
        const dupId = typeof err.data.duplicatePostId === 'string' ? err.data.duplicatePostId : '';
        setDuplicatePostId(dupId || 'unknown');
        showFieldError('link', t('admin.compose.error.duplicate'));
        return;
      }
      const message = err instanceof ApiError ? err.message : t('admin.compose.error.network');
      onNotify(message, 'error');
    } finally {
      setSubmitting(false);
      onSubmittingChange?.(false);
    }
  };

  const handlePageClose = () => {
    if (banner === 'published') return;
    if (dirty) {
      const ok = window.confirm(
        `${t('admin.compose.leaveTitle')}\n\n${t('admin.compose.leaveDesc')}`
      );
      if (!ok) return;
    }
    onClose?.();
  };

  const formDragHandlers = {
    onDragEnter: (e: React.DragEvent<HTMLFormElement>) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragOver: (e: React.DragEvent<HTMLFormElement>) => {
      e.preventDefault();
    },
    onDragLeave: (e: React.DragEvent<HTMLFormElement>) => {
      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
      setDragging(false);
    },
    onDrop: (e: React.DragEvent<HTMLFormElement>) => {
      e.preventDefault();
      setDragging(false);
      if (e.dataTransfer.files?.length) {
        void handleUploadFiles(e.dataTransfer.files);
      }
    },
  };

  const handleBodyPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = e.clipboardData?.files;
    if (files && files.length > 0) {
      e.preventDefault();
      void handleUploadFiles(files);
    }
  };

  const suggestedTags = existingTags
    .filter((et) => !tags.some((tag) => tag.toLowerCase() === et.name.toLowerCase()))
    .slice(0, 8);

  const isOverLimit = body.length > SOFT_BODY_LIMIT;

  /* ---- 공용 필드/미디어 조각 (page · inline 레이아웃 공유) ---- */
  const errorSummaryEl = fieldError ? (
    <div className="error-summary" id={`${uid}-error-summary`} role="alert">
      {fieldError}
    </div>
  ) : null;

  const markdownToolbar = (
    <div className="composer-md-toolbar" role="toolbar" aria-label="Markdown">
      <button
        type="button"
        className="glass-btn composer-md-btn"
        onClick={() => insertMarkdown('\n```text\ncode\n```\n', 'code')}
      >
        {'</>'}
      </button>
      <button
        type="button"
        className="glass-btn composer-md-btn"
        onClick={() => insertMarkdown('[text](https://)', 'text')}
      >
        {'[]()'}
      </button>
      <button
        type="button"
        className="glass-btn composer-md-btn"
        onClick={() => insertMarkdown('\n| Col 1 | Col 2 |\n| --- | --- |\n|  |  |\n')}
      >
        {'| |'}
      </button>
      <span className="composer-md-hint">{`⌘/Ctrl + Enter · ${t('admin.compose.publish')}`}</span>
    </div>
  );

  const duplicateConfirmEl = duplicatePostId ? (
    <div className="composer-duplicate-box" id={`${uid}-link-error`}>
      <span>{t('admin.compose.error.duplicate')}</span>
      <div className="composer-duplicate-actions">
        {duplicatePostId !== 'unknown' && (
          <a
            href={`/p/${encodeURIComponent(duplicatePostId)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="sidebar-reset-link"
          >
            {t('admin.compose.error.viewExisting')}
          </a>
        )}
        <button
          type="button"
          className="glass-btn-primary composer-duplicate-confirm"
          disabled={submitting}
          onClick={() => {
            setDuplicatePostId(null);
            clearFieldError();
            void submitPost(true);
          }}
        >
          {t('admin.compose.error.saveAnyway')}
        </button>
      </div>
    </div>
  ) : null;

  const linkFieldBody = (
    <>
      <div className="composer-url-row">
        <div className="composer-url-input">
          <input
            ref={linkRef}
            id={`${uid}-link`}
            type="url"
            className="glass-field"
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              if (duplicatePostId) setDuplicatePostId(null);
              if (errorTarget === 'link') clearFieldError();
            }}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text').trim();
              if (pasted.startsWith('http://') || pasted.startsWith('https://')) {
                window.setTimeout(() => void handleLoadPreview(pasted), 30);
              }
            }}
            placeholder="https://"
            aria-label={t('admin.compose.field.linkUrl')}
            aria-invalid={errorTarget === 'link'}
            aria-describedby={errorTarget === 'link' ? `${uid}-link-error` : undefined}
          />
        </div>
        <button
          type="button"
          className="glass-btn composer-preview-btn"
          disabled={!linkUrl.trim() || fetchingPreview}
          aria-busy={fetchingPreview}
          onClick={() => void handleLoadPreview()}
        >
          <LinkIcon />
          <span>{t('admin.compose.preview')}</span>
        </button>
      </div>
      {errorTarget === 'link' && fieldError && !duplicatePostId && (
        <div className="composer-field-error field-error" id={`${uid}-link-error`}>
          {fieldError}
        </div>
      )}
      {duplicateConfirmEl}
    </>
  );

  const linkPreviewCardEl = linkUrl.trim() && (linkTitle || linkDomain) ? (
    <div className="link-preview-card link-preview-card--compact is-static">
      {resolveLinkImageUrl(linkImage, mediaOrigin, 'feed') && (
        <img
          src={resolveLinkImageUrl(linkImage, mediaOrigin, 'feed') ?? undefined}
          alt=""
          width={1200}
          height={675}
          className="link-preview-thumb"
          referrerPolicy="no-referrer"
        />
      )}
      <div className="link-preview-body">
        <div className="link-preview-head-row">
          <span className="link-preview-domain">
            <ExternalLinkIcon />
            {linkDomain || linkUrl}
          </span>
          <button
            type="button"
            className="sidebar-reset-link"
            aria-label={t('common.close')}
            onClick={() => {
              setLinkUrl('');
              setLinkTitle('');
              setLinkDescription('');
              setLinkImage('');
              setLinkDomain('');
              setDuplicatePostId(null);
              if (errorTarget === 'link') clearFieldError();
            }}
          >
            ×
          </button>
        </div>
        <input
          type="text"
          className="glass-field link-title-input"
          value={linkTitle}
          onChange={(e) => setLinkTitle(e.target.value)}
          placeholder={t('admin.compose.field.title')}
          aria-label={t('admin.compose.field.title')}
        />
      </div>
    </div>
  ) : null;

  const bodyFieldEl = (
    <div className="compose-field">
      <label className="composer-field-label" htmlFor={`${uid}-body`}>
        {t('admin.compose.field.body')}
      </label>
      {notePreview && type === 'note' ? (
        body.trim() ? (
          <MarkdownBody className="glass-field markdown-prose composer-preview-field">
            {body}
          </MarkdownBody>
        ) : (
          <div className="glass-field markdown-prose composer-preview-field">
            {t('admin.compose.bodyPlaceholder')}
          </div>
        )
      ) : (
        <>
          {markdownToolbar}
          <textarea
            id={`${uid}-body`}
            ref={bodyRef}
            className={`glass-field glass-textarea ${type === 'note' ? 'composer-textarea--note' : 'composer-textarea--news'}`}
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              if (errorTarget === 'body') clearFieldError();
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            onPaste={handleBodyPaste}
            placeholder={t('admin.compose.bodyPlaceholder')}
            aria-label={t('admin.compose.field.body')}
            aria-invalid={errorTarget === 'body'}
            aria-describedby={errorTarget === 'body' ? `${uid}-body-error` : undefined}
          />
          <div className={`composer-count-row ${isOverLimit ? 'is-over' : ''}`}>
            <span>
              {t('admin.compose.charCount', { n: body.length.toLocaleString(lang) })}
              {isOverLimit &&
                ` · ${t('admin.compose.charCount', { n: SOFT_BODY_LIMIT.toLocaleString(lang) })}`}
            </span>
          </div>
        </>
      )}
      {errorTarget === 'body' && fieldError && (
        <div className="composer-field-error field-error" id={`${uid}-body-error`}>
          {fieldError}
        </div>
      )}
    </div>
  );

  const tagsFieldEl = (
    <div className="compose-field">
      <label className="composer-field-label" htmlFor={`${uid}-tag`}>
        {t('admin.compose.field.tags')}
      </label>
      <input
        id={`${uid}-tag`}
        type="text"
        className="glass-field compose-mono-field"
        value={tagsText}
        onChange={(e) => {
          const next = e.target.value;
          setTagsText(next);
          const parsed = parseTagsText(next);
          setTags(parsed.tags);
          setTagOverflow(parsed.overflow);
        }}
        placeholder={t('admin.compose.tagsPlaceholder', { n: MAX_TAGS })}
        aria-label={t('admin.compose.field.tags')}
        aria-describedby={tagOverflow ? `${uid}-tags-overflow` : undefined}
        autoComplete="off"
      />
      {tagOverflow && (
        <p className="composer-field-label" id={`${uid}-tags-overflow`} role="status">
          {t('admin.compose.tagsOverflow', { n: MAX_TAGS })}
        </p>
      )}
    </div>
  );

  const notePreviewBtn = type === 'note' && (
    <button
      type="button"
      className="glass-btn composer-mini-btn"
      onClick={() => setNotePreview((prev) => !prev)}
      aria-pressed={notePreview}
    >
      {notePreview ? t('admin.compose.edit') : t('admin.compose.preview')}
    </button>
  );

  const pinnedToggleBtn = (
    <button
      type="button"
      className={`glass-btn composer-mini-btn ${isPinned ? 'is-active' : ''}`}
      onClick={() => setIsPinned((prev) => !prev)}
      aria-pressed={isPinned}
    >
      <PinIcon />
      <span>{t('admin.compose.field.pinned')}</span>
    </button>
  );

  const mediaFileInputEl = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
      multiple
      hidden
      aria-label={t('admin.compose.image.add')}
      onChange={(e) => {
        if (e.target.files?.length) {
          void handleUploadFiles(e.target.files);
          e.target.value = '';
        }
      }}
    />
  );

  const mediaAttachBtn = (
    <button
      type="button"
      className="glass-btn"
      disabled={uploadingMedia || media.length >= MAX_MEDIA}
      onClick={() => fileInputRef.current?.click()}
    >
      <ImageIcon />
      <span>
        {uploadingMedia
          ? t('admin.compose.image.uploading')
          : `${t('admin.compose.image.add')} (${media.length}/${MAX_MEDIA})`}
      </span>
    </button>
  );

  const mediaRetryBtn = failedUploads.length > 0 && (
    <button
      type="button"
      className="glass-btn composer-retry-btn"
      disabled={uploadingMedia}
      onClick={retryFailedUploads}
    >
      <AlertIcon width={15} height={15} />
      <span>{`${t('admin.compose.image.retry')} (${failedUploads.length})`}</span>
    </button>
  );

  const mediaGridEl = media.length > 0 && (
    <div className="composer-media-grid">
      {media.map((m, idx) => (
        <div key={m.id} className="composer-media-thumb">
          <img
            src={buildMediaUrl(m.r2Key, m.mimeType, 'feed', mediaOrigin)}
            alt={m.alt || t('lightbox.imageFallback', { n: idx + 1 })}
            width={960}
            height={600}
            loading="lazy"
            decoding="async"
          />
          <button
            type="button"
            className="composer-media-del"
            aria-label={t('admin.compose.image.remove')}
            onClick={() => void handleRemoveMedia(m)}
          >
            <CloseIcon width={14} height={14} />
          </button>
          <input
            type="text"
            className="composer-media-alt"
            value={m.alt || ''}
            maxLength={180}
            placeholder={t('admin.compose.image.alt')}
            aria-label={t('admin.compose.image.alt')}
            onChange={(e) =>
              setMedia((prev) =>
                prev.map((item) => (item.id === m.id ? { ...item, alt: e.target.value } : item))
              )
            }
          />
        </div>
      ))}
    </div>
  );

  const uploadStatusEl = uploadProgress && (
    <div className="composer-upload-status" role="status" aria-live="polite">
      <div className="composer-upload-meta">
        <span className="composer-upload-name">{uploadProgress.name}</span>
        <span>{uploadProgress.percent}%</span>
      </div>
      <div className="composer-upload-track">
        <span className="composer-upload-fill" style={{ width: `${uploadProgress.percent}%` }} />
      </div>
    </div>
  );

  const dropOverlayEl = dragging && (
    <div className="composer-drop-overlay">
      <ImageIcon width={20} height={20} />
      <span>{t('admin.compose.image.drop', { n: MAX_MEDIA })}</span>
    </div>
  );

  if (isPageLayout) {
    return (
      <form
        className="compose-page"
        onSubmit={handleSubmit}
        {...formDragHandlers}
        aria-busy={submitting}
      >
        {dropOverlayEl}
        <header className="compose-page-header">
          <div className="compose-page-header-inner">
            <button
              type="button"
              className="back-link"
              onClick={handlePageClose}
              disabled={submitting || uploadingMedia || banner === 'published'}
            >
              <MaterialIcon name="arrow_back" size={18} />
              <span className="back-label back-label--long">{t('admin.compose.back')}</span>
              <span className="back-label back-label--short">{t('detail.backShort')}</span>
            </button>
            <span className="header-divider compose-header-divider" aria-hidden="true" />
            <span className="compose-page-head-title">
              <h1 className="compose-page-title">{t('admin.compose.title')}</h1>
              <span className="admin-chip">{t('header.admin')}</span>
            </span>

            <div className="compose-page-head-actions">
              <button
                type="button"
                className="glass-btn compose-draft-btn"
                onClick={saveDraft}
                disabled={submitting || banner === 'published'}
              >
                {t('admin.compose.draft')}
              </button>
              <button
                type="submit"
                className="glass-btn-primary compose-publish-btn"
                disabled={submitting || uploadingMedia || banner === 'published'}
                aria-busy={submitting}
              >
                {submitting ? (
                  t('admin.compose.publishing')
                ) : (
                  <>
                    <span className="publish-label publish-label--long">
                      {t('admin.compose.publish')}
                    </span>
                    <span className="publish-label publish-label--short">
                      {t('admin.compose.publish')}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="compose-page-main" ref={mainRef} tabIndex={-1}>
          <div className="compose-form-inner">
            {errorSummaryEl}
            <section className="glass-panel compose-card" aria-label={t('admin.compose.typeLabel')}>
              <div className="compose-type-head">
                <span className="compose-type-label" id={`${uid}-type-label`}>
                  {t('admin.compose.typeLabel')}
                </span>

                <div
                  className="composer-type-switch compose-type-switch--page"
                  role="group"
                  aria-labelledby={`${uid}-type-label`}
                >
                  <button
                    type="button"
                    aria-pressed={type === 'note'}
                    className={`composer-type-btn ${type === 'note' ? 'is-active' : ''}`}
                    onClick={() => selectType('note')}
                  >
                    <MaterialIcon name="description" size={16} />
                    <span>{t('admin.compose.type.note')}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={type === 'news'}
                    className={`composer-type-btn ${type === 'news' ? 'is-active' : ''}`}
                    onClick={() => selectType('news')}
                  >
                    <MaterialIcon name="newspaper" size={16} />
                    <span>{t('admin.compose.type.news')}</span>
                  </button>
                </div>
              </div>

              {type === 'news' && (
                <div className="compose-news-row">
                  <div className="compose-news-field compose-news-field--url">
                    <label className="composer-field-label" htmlFor={`${uid}-link`}>
                      {t('admin.compose.field.linkUrl')}
                    </label>
                    {linkFieldBody}
                  </div>
                  <div className="compose-news-field">
                    <label className="composer-field-label" htmlFor={`${uid}-domain`}>
                      {t('admin.compose.field.linkUrl')}
                    </label>
                    <input
                      id={`${uid}-domain`}
                      type="text"
                      className="glass-field compose-mono-field"
                      value={linkDomain}
                      onChange={(e) => setLinkDomain(e.target.value)}
                      placeholder="example.com"
                      aria-label={t('admin.compose.field.linkUrl')}
                    />
                  </div>
                </div>
              )}
              {linkPreviewCardEl}
            </section>

            <section className="glass-panel compose-card" aria-label={t('admin.compose.field.body')}>
              <div className="composer-mini-actions">
                {notePreviewBtn}
                {pinnedToggleBtn}
              </div>
              <div className="compose-field">
                <label className="composer-field-label" htmlFor={`${uid}-title`}>
                  {t('admin.compose.field.title')}
                </label>
                <input
                  id={`${uid}-title`}
                  type="text"
                  className="composer-title-field"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('admin.compose.field.title')}
                  maxLength={200}
                  aria-label={t('admin.compose.field.title')}
                />
              </div>

              {bodyFieldEl}

              <div className="compose-meta-grid">
                {tagsFieldEl}
                <div className="compose-field">
                  <label className="composer-field-label" htmlFor={`${uid}-date`}>
                    {t('admin.compose.field.publishedAt')}
                  </label>
                  <input
                    id={`${uid}-date`}
                    type="text"
                    className="glass-field compose-mono-field compose-date-field"
                    value={publishDate}
                    readOnly
                    aria-readonly="true"
                    aria-describedby={`${uid}-date-hint`}
                    aria-label={t('admin.compose.field.publishedAt')}
                  />
                  <p className="composer-field-label" id={`${uid}-date-hint`}>
                    {t('admin.compose.field.publishedAtHint')}
                  </p>
                </div>
              </div>
            </section>

            <section
              className="glass-panel compose-card compose-media-section"
              aria-label={t('admin.compose.field.images')}
            >
              {mediaFileInputEl}
              <div className="compose-field">
                <span className="composer-field-label">{t('admin.compose.field.images')}</span>
                <div className="composer-tools">
                  {mediaAttachBtn}
                  {mediaRetryBtn}
                </div>
                {mediaGridEl}
                {uploadStatusEl}
              </div>
            </section>

            <button
              type="button"
              className="glass-btn compose-draft-mobile"
              onClick={saveDraft}
              disabled={submitting || banner === 'published'}
            >
              {t('admin.compose.draft')}
            </button>

            {banner && (
              <div className="compose-status-banner" role="status">
                <span className="compose-status-text">
                  {banner === 'restored'
                    ? t('admin.compose.draftRestored')
                    : banner === 'draft'
                      ? t('admin.compose.draftSaved')
                      : t('admin.compose.banner.published')}
                </span>
                {banner === 'restored' ? (
                  <button
                    type="button"
                    className="sidebar-reset-link"
                    onClick={handleClearRestoredDraft}
                  >
                    {t('admin.compose.draftClear')}
                  </button>
                ) : (
                  <span className="compose-status-meta">RSS 2.0</span>
                )}
              </div>
            )}
          </div>
        </main>
      </form>
    );
  }

  return (
    <form className="composer-edit-form" onSubmit={handleSubmit} {...formDragHandlers}>
      {errorSummaryEl}
      {dropOverlayEl}
      <div className="composer-top-row">
        <div className="composer-type-switch" role="group" aria-label={t('admin.compose.typeLabel')}>
          <button
            type="button"
            className={`composer-type-btn ${type === 'news' ? 'is-active' : ''}`}
            onClick={() => selectType('news')}
            aria-pressed={type === 'news'}
            aria-label={t('admin.compose.type.news')}
          >
            <NewspaperIcon width={15} height={15} />
            <span>{t('admin.compose.type.news')}</span>
          </button>
          <button
            type="button"
            className={`composer-type-btn ${type === 'note' ? 'is-active' : ''}`}
            onClick={() => selectType('note')}
            aria-pressed={type === 'note'}
            aria-label={t('admin.compose.type.note')}
          >
            <FileTextIcon width={15} height={15} />
            <span>{t('admin.compose.type.note')}</span>
          </button>
        </div>

        <div className="composer-mini-actions">
          {notePreviewBtn}
          {pinnedToggleBtn}
        </div>
      </div>

      {type === 'note' && (
        <>
          <label className="composer-field-label" htmlFor={`${uid}-title`}>
            {t('admin.compose.field.title')}
          </label>
          <input
            id={`${uid}-title`}
            type="text"
            className="composer-title-field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('admin.compose.field.title')}
            maxLength={200}
            aria-label={t('admin.compose.field.title')}
          />
        </>
      )}

      {bodyFieldEl}

      <div>
        <label className="composer-field-label" htmlFor={`${uid}-link`}>
          {t('admin.compose.field.linkUrl')}
        </label>
        {linkFieldBody}
      </div>

      {linkPreviewCardEl}

      <div>
        <label className="composer-field-label" htmlFor={`${uid}-tag`}>
          {t('admin.compose.field.tags')}
        </label>
        <div className="composer-tag-box">
          {tags.map((tag) => (
            <span key={tag} className="composer-tag-chip">
              #{tag}
              <button
                type="button"
                className="composer-tag-remove"
                aria-label={`${tag} ${t('common.close')}`}
                onClick={() => setTags((prev) => prev.filter((item) => item !== tag))}
              >
                ×
              </button>
            </span>
          ))}
          <input
            id={`${uid}-tag`}
            type="text"
            className="composer-tag-input"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                addTag(tagInput);
              } else if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
                setTags((prev) => prev.slice(0, -1));
              }
            }}
            placeholder={t('admin.compose.tagsPlaceholder', { n: MAX_TAGS })}
            aria-label={t('admin.compose.field.tags')}
          />
          {tagInput.trim() && (
            <button
              type="button"
              className="sidebar-reset-link"
              aria-label={t('admin.compose.field.tags')}
              onClick={() => addTag(tagInput)}
            >
              +
            </button>
          )}
        </div>

        {suggestedTags.length > 0 && (
          <div className="tag-suggest-row">
            {suggestedTags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                className="tag-suggest-btn"
                onClick={() => addTag(tag.name)}
              >
                + #{tag.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {mediaGridEl}
      {uploadStatusEl}

      <div className="composer-footer">
        <div className="composer-tools">
          {mediaFileInputEl}
          {mediaAttachBtn}
          {mediaRetryBtn}
        </div>

        <div className="composer-submit-row">
          {onCancel && (
            <button
              type="button"
              className="glass-btn"
              onClick={onCancel}
              disabled={submitting || uploadingMedia}
            >
              {t('modal.delete.cancel')}
            </button>
          )}
          <button
            type="submit"
            className="glass-btn-primary"
            disabled={submitting || uploadingMedia}
            aria-busy={submitting}
          >
            {submitting ? t('admin.compose.publishing') : t('admin.compose.publish')}
          </button>
        </div>
      </div>
    </form>
  );
}
