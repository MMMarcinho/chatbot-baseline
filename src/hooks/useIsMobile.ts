import { useEffect, useState } from 'react';

/**
 * 移动端断点：与样式中的 `@media (max-width: 768px)` 保持一致，
 * 769px 及以上维持桌面端两栏布局。
 */
const MOBILE_MEDIA_QUERY = '(max-width: 768px)';

/**
 * 响应式判断当前视口是否处于移动端宽度，断点跨越时自动更新。
 */
export function useIsMobile() {
  const [isMobile, setIsMobile] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia(MOBILE_MEDIA_QUERY).matches,
  );

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;

    const mediaQueryList = window.matchMedia(MOBILE_MEDIA_QUERY);

    function handleChange(event: MediaQueryListEvent) {
      setIsMobile(event.matches);
    }

    setIsMobile(mediaQueryList.matches);
    mediaQueryList.addEventListener('change', handleChange);

    return () => {
      mediaQueryList.removeEventListener('change', handleChange);
    };
  }, []);

  return isMobile;
}
