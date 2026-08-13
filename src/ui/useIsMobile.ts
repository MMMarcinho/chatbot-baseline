import React from 'react';

/**
 * 移动端断点，需与各 LESS 文件中的媒体查询保持一致。
 */
export const MOBILE_MEDIA_QUERY = '(max-width: 768px)';

/**
 * 跟随视口宽度返回当前是否处于移动端断点。
 *
 * 仅用于必须由 JS 参与的行为差异（抽屉的对话框语义、焦点归还），
 * 布局差异仍全部交给同一断点的 CSS 媒体查询，避免两套判断产生分歧。
 */
export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia(MOBILE_MEDIA_QUERY).matches,
  );

  React.useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const mediaQueryList = window.matchMedia(MOBILE_MEDIA_QUERY);

    /**
     * 断点变化时同步状态。
     */
    function handleChange(event: MediaQueryListEvent) {
      setIsMobile(event.matches);
    }

    // 首次挂载与 StrictMode 重挂载时都以真实断点为准。
    setIsMobile(mediaQueryList.matches);
    mediaQueryList.addEventListener('change', handleChange);

    return () => {
      mediaQueryList.removeEventListener('change', handleChange);
    };
  }, []);

  return isMobile;
}
