import type { BootstrapData } from '../../shared/types.ts';

/**
 * C2: 워커가 홈 HTML에 주입한 `<template id="bootstrap-data">` JSON을 읽는다.
 * template은 비실행 데이터 블록이라 CSP 인라인 스크립트 제약과 무관하다.
 */
export function readBootstrapData(): BootstrapData | null {
  if (typeof document === 'undefined') return null;
  try {
    const template = document.getElementById('bootstrap-data');
    const raw = template?.textContent?.trim();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BootstrapData>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.config ||
      !parsed.feed ||
      !Array.isArray(parsed.feed.items) ||
      !Array.isArray(parsed.tags) ||
      !parsed.stats
    ) {
      return null;
    }
    return parsed as BootstrapData;
  } catch {
    return null;
  }
}
