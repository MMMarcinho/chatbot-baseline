import { useEffect, useState } from 'react';

/**
 * 通过 matchMedia 监听视口宽度是否进入移动端断点。
 * 断点与布局 CSS 保持一致：<= 768px 视为移动端，769px 及以上保留桌面端两栏。
 */
export function useIsMobile(breakpoint = 768): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia(`(max-width: ${breakpoint}px)`).matches;
  });

  useEffect(() => {
    const mediaQuery = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const handleChange = (event: MediaQueryListEvent) => {
      setIsMobile(event.matches);
    };

    // 初次挂载时同步一次，避免 SSR/初始值与应用启动时的实际宽度不一致。
    setIsMobile(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [breakpoint]);

  return isMobile;
}
