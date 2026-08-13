import { useCallback, useSyncExternalStore } from 'react';

/**
 * 订阅 CSS 媒体查询的匹配结果。
 *
 * 断点判定与样式表使用同一份媒体查询条件，避免 JS 与 CSS 各自维护一套阈值后出现错位。
 */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (typeof window === 'undefined' || !window.matchMedia) {
        return () => undefined;
      }

      const mediaQueryList = window.matchMedia(query);

      mediaQueryList.addEventListener('change', onStoreChange);

      return () => {
        mediaQueryList.removeEventListener('change', onStoreChange);
      };
    },
    [query],
  );

  const getSnapshot = useCallback(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return false;
    }

    return window.matchMedia(query).matches;
  }, [query]);

  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

/** 移动端断点：与各样式文件中的 `max-width: 768px` 保持一致。 */
export const MOBILE_MEDIA_QUERY = '(max-width: 768px)';

/**
 * 当前视口是否处于移动端断点。
 */
export function useIsMobile() {
  return useMediaQuery(MOBILE_MEDIA_QUERY);
}
