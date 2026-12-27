import { z } from 'zod';

const httpUrlSchema = z
  .string()
  .trim()
  .max(2000, '링크 URL이 너무 깁니다.')
  .refine(
    (value) => {
      try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: '링크 URL은 http/https 주소만 허용됩니다.' }
  );

const mirroredImageSchema = z
  .string()
  .trim()
  .regex(
    /^r2:og\/\d{4}\/\d{2}\/[a-zA-Z0-9_-]+\.(jpg|png|webp|gif|avif)$/,
    '유효하지 않은 미러 이미지 경로입니다.'
  );

const nullableTrimmedString = (max: number, message: string) =>
  z
    .string()
    .nullable()
    .optional()
    .transform((value) => (typeof value === 'string' && value.trim() ? value.trim() : null))
    .refine((value) => value === null || value.length <= max, { message });

const mediaSchema = z.object({
  id: z.string().min(1),
  alt: z.string().max(180).optional(),
});

export const savePostPayloadSchema = z
  .object({
    type: z.enum(['note', 'news']),
    title: nullableTrimmedString(200, '제목은 200자 이하여야 합니다.'),
    body: z
      .string()
      .trim()
      .max(50_000, '본문은 50,000자 이하여야 합니다.'),
    linkUrl: httpUrlSchema.nullable().optional(),
    linkTitle: nullableTrimmedString(500, '링크 제목이 너무 깁니다.'),
    linkDescription: nullableTrimmedString(2000, '링크 설명이 너무 깁니다.'),
    linkImage: z.union([httpUrlSchema, mirroredImageSchema]).nullable().optional(),
    isPinned: z.boolean().optional(),
    allowDuplicate: z.boolean().optional(),
    tags: z.array(z.string()).max(50).optional(),
    media: z.array(mediaSchema).max(4).optional(),
  })
  .superRefine((data, ctx) => {
    const body = data.body ?? '';
    const linkUrl = data.linkUrl ?? null;
    if (!body && !linkUrl) {
      ctx.addIssue({
        code: 'custom',
        path: ['body'],
        message: '본문 또는 링크 URL 중 하나는 반드시 입력해야 합니다.',
      });
    }
    if (data.type === 'note' && !data.title && !body) {
      ctx.addIssue({
        code: 'custom',
        path: ['title'],
        message: 'Note 제목 또는 본문을 입력해 주세요.',
      });
    }
  });

export const bookmarkPatchSchema = z.object({
  isRead: z.boolean(),
});

export const bookmarkImportSchema = z.object({
  ids: z.array(z.string().min(1).max(64)).max(200),
});

export const batchPostsSchema = z.object({
  ids: z.array(z.string().min(1).max(64)).max(50),
});

export const linkPreviewSchema = z.object({
  url: z.string().trim().min(1, 'URL을 입력해 주세요.').max(2000, 'URL이 너무 깁니다.'),
});
