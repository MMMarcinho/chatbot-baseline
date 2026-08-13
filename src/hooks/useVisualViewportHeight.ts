import { useEffect } from 'react';

/** 可见视口高度的 CSS 变量名，由 `src/App.module.less` 在移动端断点下消费。 */
export const VISUAL_VIEWPORT_HEIGHT_VARIABLE = '--app-visual-viewport-height';

/**
 * 把浏览器上报的可见视口高度同步到根元素 CSS 变量。
 *
 * iOS Safari 弹出软键盘时只收缩 visual viewport，布局视口和 `100dvh` 都不变，
 * 底部输入区会被键盘顶出屏幕。这里以浏览器上报的真实可见高度为准让根容器跟随收缩，
 * 而不是用固定偏移量去猜键盘高度；变量缺失时样式侧回退到 `100dvh`。
 *
 * `enabled` 为 false（桌面端断点）时不注册任何监听，也不写入变量，桌面端行为保持不变。
 */
export function useVisualViewportHeight(enabled: boolean) {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!enabled || !viewport) return undefined;

    const rootStyle = document.documentElement.style;

    function syncHeight() {
      rootStyle.setProperty(
        VISUAL_VIEWPORT_HEIGHT_VARIABLE,
        `${viewport!.height}px`,
      );
    }

    syncHeight();
    // resize 覆盖键盘弹出/收起与工具栏收缩，scroll 覆盖 iOS 键盘导致的视口位移。
    viewport.addEventListener('resize', syncHeight);
    viewport.addEventListener('scroll', syncHeight);

    return () => {
      viewport.removeEventListener('resize', syncHeight);
      viewport.removeEventListener('scroll', syncHeight);
      rootStyle.removeProperty(VISUAL_VIEWPORT_HEIGHT_VARIABLE);
    };
  }, [enabled]);
}
