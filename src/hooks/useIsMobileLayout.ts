import { useEffect, useState } from 'react';
import { MOBILE_MEDIA_QUERY } from '../ui/breakpoints';

/**
 * 读取当前是否命中移动端布局。
 *
 * 与 Less 侧使用同一个断点常量，保证 JS 行为（抽屉化）与 CSS 表现（样式覆盖）
 * 在同一个宽度上切换，不会出现「有抽屉按钮但仍显示侧栏」的中间态。
 */
export function useIsMobileLayout(): boolean {
  const [isMobileLayout, setIsMobileLayout] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return false;
    }

    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return undefined;
    }

    const mediaQueryList = window.matchMedia(MOBILE_MEDIA_QUERY);

    /** 断点变化时同步布局模式。 */
    function handleChange(event: MediaQueryListEvent) {
      setIsMobileLayout(event.matches);
    }

    // 订阅前先对齐一次，覆盖挂载与订阅之间发生的尺寸变化。
    setIsMobileLayout(mediaQueryList.matches);
    mediaQueryList.addEventListener('change', handleChange);

    return () => {
      mediaQueryList.removeEventListener('change', handleChange);
    };
  }, []);

  return isMobileLayout;
}
