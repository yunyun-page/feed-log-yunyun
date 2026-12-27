import type { BootstrapData } from '../../shared/types.ts';

/**
 * C2: 워커가 HTML에 주입한 `<template id="bootstrap-data">` JSON을 읽는다.
 * 홈(config+feed+tags+stats)과 상세(config+post) 부트스트랩을 모두 지원한다.
 */
export function readBootstrapData(): BootstrapData | null {
  if (typeof document === 'undefined') return null;
  try {
    const template = document.getElementById('bootstrap-data');
    const raw = template?.textContent?.trim();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BootstrapData>;
    if (!parsed || typeof parsed !== 'object' || !parsed.config) {
      return null;
    }
    const hasHome =
      Boolean(parsed.feed) &&
      Array.isArray(parsed.feed?.items) &&
      Array.isArray(parsed.tags) &&
      Boolean(parsed.stats);
    const hasPost = Boolean(parsed.post) && typeof parsed.post?.id === 'string';
    if (!hasHome && !hasPost) return null;
    return parsed as BootstrapData;
  } catch {
    return null;
  }
}
