import { useEffect } from 'react';

/**
 * 把移动端真实可视高度写入 `--app-viewport-height`。
 *
 * 移动端浏览器的 `100vh` 包含会动态收起的地址栏，软键盘弹出时也不会变化，
 * 因此直接用 `100vh` 会让输入区被推到可视区之外。这里以 `visualViewport.height`
 * 为准，使会话容器高度始终等于用户真正能看到的区域。
 *
 * 不支持 `visualViewport` 时不写入任何值，交给 CSS 侧的 `100dvh / 100vh` 回退。
 */
export function useViewportHeight(): void {
  useEffect(() => {
    const { visualViewport } = window;

    if (!visualViewport) {
      return undefined;
    }

    /** 同步当前可视高度到根节点的 CSS 变量。 */
    function syncViewportHeight() {
      // 键盘弹出时 visualViewport.height 会变小，会话容器随之收缩，
      // 输入区因此继续贴在可视区底部，不需要额外的滚动补偿。
      document.documentElement.style.setProperty(
        '--app-viewport-height',
        `${visualViewport!.height}px`,
      );
    }

    syncViewportHeight();
    visualViewport.addEventListener('resize', syncViewportHeight);

    return () => {
      visualViewport.removeEventListener('resize', syncViewportHeight);
      document.documentElement.style.removeProperty('--app-viewport-height');
    };
  }, []);
}
