import type { IScrollViewRef } from '@/primitives/ScrollView';
import React from 'react';
import { useStickToBottom } from 'use-stick-to-bottom';

interface IGetScrollRootOptions {
  /**
   * ScrollView 组件暴露的真实滚动节点。
   */
  scrollViewElement?: IScrollViewRef | null;
  /**
   * 列表底部占位元素，用于在 ref 不可用时向上查找滚动容器。
   */
  bottomElement?: HTMLDivElement | null;
}

interface IScrollPosition {
  /**
   * 记录时的滚动距离。
   */
  scrollTop: number;
  /**
   * 记录时内容区域的总高度。
   */
  scrollHeight: number;
  /**
   * 记录时首个可视消息组的锚点。
   */
  anchor?: IScrollAnchorPosition;
  /**
   * 加载完成后在参照消息上方额外露出的历史内容高度。
   */
  revealOffset: number;
}

interface IScrollAnchorPosition {
  /**
   * React 通过稳定 key 保留的消息节点。
   */
  element: HTMLDivElement;
  /**
   * 锚点相对滚动容器顶部的距离。
   */
  offsetTop: number;
}

interface IGetVisibleScrollAnchorOptions {
  /**
   * 实际负责滚动的容器。
   */
  scrollRoot: HTMLDivElement;
  /**
   * 包含全部消息节点的内容容器。
   */
  contentElement?: HTMLElement | null;
}

interface IRestoreScrollAnchorOptions {
  /**
   * 实际负责滚动的容器。
   */
  scrollRoot: HTMLDivElement;
  /**
   * 加载前记录的锚点。
   */
  anchor?: IScrollAnchorPosition;
  /**
   * 在参照消息上方额外露出的历史内容高度。
   */
  revealOffset: number;
}

interface IHasScrollableAncestorBeforeRootOptions {
  /**
   * 当前滚动事件的原始目标。
   */
  target: EventTarget | null;
  /**
   * 消息列表的滚动容器。
   */
  scrollRoot: HTMLDivElement;
}

/**
 * 判定“视口仍停留在底部”的像素阈值。
 *
 * 该阈值只用于回答“用户当前是否还在底部”，不参与任何时间控制；
 * 取值与 use-stick-to-bottom 的贴底判定同量级，保证两侧状态不会互相打架。
 */
const FOLLOW_BOTTOM_THRESHOLD_PX = 48;

/**
 * 忽略亚像素抖动的最小上滚位移，避免浏览器回填 scrollTop 时误判为用户上滑。
 */
const SCROLL_UP_TOLERANCE_PX = 1;

export interface IUseAutoScrollToBottomResult {
  /**
   * 挂到 ScrollView 上，用于获取真实滚动节点。
   */
  scrollViewRef: React.RefObject<IScrollViewRef>;
  /**
   * ScrollView 内部实际负责滚动的 DOM 节点。
   */
  scrollRootRef: React.MutableRefObject<HTMLDivElement | null>;
  /**
   * 挂到列表底部占位元素，用于定位内容节点。
   */
  bottomRef: React.RefObject<HTMLDivElement>;
  /**
   * 加载历史消息前记录当前位置，供新消息插入列表头部后恢复。
   */
  captureScrollPosition: (revealOffset?: number) => void;
  /**
   * 标记下一次历史消息渲染后需要停留在顶部。
   */
  prepareScrollToTopAfterLoad: () => void;
  /**
   * 主动滚动到底部，并恢复后续消息的自动跟随。
   */
  forceScrollToBottom: () => void;
  /**
   * 用户是否仍愿意跟随最新内容。
   *
   * true 表示视口停留在底部区域，新内容可以继续贴底；
   * false 表示用户已主动向上浏览历史，新内容不得改变其阅读位置。
   */
  isFollowingLatest: boolean;
}

/**
 * 判断当前元素是否是纵向滚动容器。
 */
function isScrollableElement(element?: HTMLElement | null) {
  if (!element) {
    return false;
  }

  const style = window.getComputedStyle(element);

  return ['auto', 'scroll'].includes(style.overflowY);
}

/**
 * 获取 ScrollView 内部真正负责滚动的 DOM 节点。
 */
function getScrollRoot(options: IGetScrollRootOptions) {
  const { scrollViewElement, bottomElement } = options;

  if (scrollViewElement instanceof HTMLDivElement) {
    return scrollViewElement;
  }

  let currentElement = bottomElement?.parentElement;

  while (currentElement) {
    if (
      currentElement instanceof HTMLDivElement &&
      isScrollableElement(currentElement)
    ) {
      return currentElement;
    }

    currentElement = currentElement.parentElement;
  }

  return undefined;
}

/**
 * 获取当前视口内第一个消息组的稳定锚点和像素位置。
 */
function getVisibleScrollAnchor(
  options: IGetVisibleScrollAnchorOptions,
): IScrollAnchorPosition | undefined {
  const { scrollRoot, contentElement } = options;

  if (!contentElement) {
    return undefined;
  }

  const scrollRootRect = scrollRoot.getBoundingClientRect();
  const childElements = contentElement.children;

  for (let index = 0; index < childElements.length; index += 1) {
    const childElement = childElements[index];

    if (
      !(childElement instanceof HTMLDivElement) ||
      !childElement.classList.contains('scroll-item')
    ) {
      continue;
    }

    const scrollItemRect = childElement.getBoundingClientRect();
    const isVisible =
      scrollItemRect.bottom > scrollRootRect.top &&
      scrollItemRect.top < scrollRootRect.bottom;

    if (isVisible) {
      return {
        element: childElement,
        offsetTop: scrollItemRect.top - scrollRootRect.top,
      };
    }
  }

  return undefined;
}

/**
 * 根据加载前记录的消息锚点校准滚动位置，抵消组件后续的锚点恢复。
 */
function restoreScrollAnchor(options: IRestoreScrollAnchorOptions) {
  const { scrollRoot, anchor, revealOffset } = options;

  if (
    !anchor ||
    !anchor.element.isConnected ||
    !scrollRoot.contains(anchor.element)
  ) {
    return false;
  }

  const currentOffsetTop =
    anchor.element.getBoundingClientRect().top -
    scrollRoot.getBoundingClientRect().top;
  const scrollAdjustment = currentOffsetTop - (anchor.offsetTop + revealOffset);

  // 后续兜底校准通常无需移动，跳过无效写入以免额外触发滚动监听。
  if (Math.abs(scrollAdjustment) < 1) {
    return true;
  }

  scrollRoot.scrollTop += scrollAdjustment;
  return true;
}

/**
 * 在内容更新时自动贴底，并在加载历史消息后恢复原有视口。
 */
export function useAutoScrollToBottom(
  watchValues: React.DependencyList,
): IUseAutoScrollToBottomResult {
  const scrollViewRef = React.useRef<IScrollViewRef>(null);
  const scrollRootRef = React.useRef<HTMLDivElement | null>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  // 普通向上加载历史消息：先补偿新增高度，再按配置向上露出少量历史内容。
  const restoreScrollFrameRef = React.useRef<number>();
  // “下一帧回顶校准任务”的句柄
  const settleTopScrollFrameRef = React.useRef<number>();
  // “延迟回顶兜底任务”的句柄
  const settleTopScrollTimerRef = React.useRef<number>();
  // 普通历史加载完成后，下一帧再次校准可视消息锚点。
  const settleRestoreScrollFrameRef = React.useRef<number>();
  // 普通历史加载完成后，短延时兜底校准可视消息锚点。
  const settleRestoreScrollTimerRef = React.useRef<number>();
  const preservedScrollPositionRef = React.useRef<IScrollPosition>();
  const shouldScrollToTopAfterLoadRef = React.useRef(false);
  const scrollIntentCleanupRef = React.useRef<() => void>();
  // 跟随意图的唯一事实来源：ref 供事件回调同步读写，state 供渲染层展示提示。
  const isFollowingLatestRef = React.useRef(true);
  const [isFollowingLatest, setIsFollowingLatest] = React.useState(true);
  // 上一次观察到的滚动位置，用于区分“视口向上移动”和“内容向下增高”。
  const previousScrollTopRef = React.useRef(0);
  const {
    scrollRef: stickScrollRef,
    contentRef: stickContentRef,
    scrollToBottom,
    stopScroll,
  } = useStickToBottom({
    initial: 'instant',
    resize: 'instant',
  });

  /**
   * 优先复用已确认的滚动容器，仅在节点失效或列表迁移后重新查找。
   */
  function resolveScrollRoot() {
    const cachedScrollRoot = scrollRootRef.current;
    const bottomElement = bottomRef.current;

    if (
      cachedScrollRoot?.isConnected &&
      (!bottomElement || cachedScrollRoot.contains(bottomElement))
    ) {
      return cachedScrollRoot;
    }

    return getScrollRoot({
      scrollViewElement: scrollViewRef.current,
      bottomElement,
    });
  }

  /**
   * 取消普通历史加载后尚未执行的锚点校准任务。
   */
  function cancelRestoreSettlement() {
    if (typeof settleRestoreScrollFrameRef.current === 'number') {
      window.cancelAnimationFrame(settleRestoreScrollFrameRef.current);
      settleRestoreScrollFrameRef.current = undefined;
    }

    if (typeof settleRestoreScrollTimerRef.current === 'number') {
      window.clearTimeout(settleRestoreScrollTimerRef.current);
      settleRestoreScrollTimerRef.current = undefined;
    }
  }

  /**
   * 移除旧滚动容器上的用户滚动意图监听，避免列表迁移后重复响应。
   */
  function cleanupScrollIntentListener() {
    scrollIntentCleanupRef.current?.();
    scrollIntentCleanupRef.current = undefined;
  }

  /**
   * 更新跟随意图，并保持 ref 与 state 一致。
   */
  function setFollowingLatest(nextIsFollowingLatest: boolean) {
    if (isFollowingLatestRef.current === nextIsFollowingLatest) {
      return;
    }

    isFollowingLatestRef.current = nextIsFollowingLatest;
    setIsFollowingLatest(nextIsFollowingLatest);
  }

  /**
   * 用户开始浏览历史：退出跟随，并让贴底控制器停止追赶新内容。
   */
  function detachFollow() {
    setFollowingLatest(false);
    stopScroll();
  }

  /**
   * 视口重新回到底部区域：恢复跟随意图。
   *
   * 这里只改意图，不主动滚动；真正的贴底由内容更新时的 followLatestContent 承担，
   * 避免在用户手势尚未结束时插入程序滚动造成抖动。
   */
  function attachFollow() {
    setFollowingLatest(true);
  }

  /**
   * 内容更新后，在用户仍愿意跟随时贴到底部。
   */
  function followLatestContent() {
    void scrollToBottom({ animation: 'instant' });
  }

  /**
   * 读取滚动容器当前到底部的剩余距离。
   */
  function getDistanceToBottom(scrollRoot: HTMLDivElement) {
    return Math.max(
      0,
      scrollRoot.scrollHeight - scrollRoot.clientHeight - scrollRoot.scrollTop,
    );
  }

  /**
   * 判断事件目标内是否存在仍可继续向上滚动的嵌套容器。
   */
  function hasScrollableAncestorBeforeRoot(
    options: IHasScrollableAncestorBeforeRootOptions,
  ) {
    const { target, scrollRoot } = options;
    let currentElement = target instanceof HTMLElement ? target : null;

    while (currentElement && currentElement !== scrollRoot) {
      const style = window.getComputedStyle(currentElement);
      const canScrollUp =
        ['auto', 'scroll'].includes(style.overflowY) &&
        currentElement.scrollHeight > currentElement.clientHeight &&
        currentElement.scrollTop > 0;

      if (canScrollUp) {
        return true;
      }

      currentElement = currentElement.parentElement;
    }

    return false;
  }

  /**
   * 监听用户主动向上滚动的意图，绕开第三方库对 overflow 简写值的误判。
   */
  function bindScrollIntentListener(scrollRoot: HTMLDivElement) {
    let previousTouchY: number | undefined;

    previousScrollTopRef.current = scrollRoot.scrollTop;

    /**
     * 依据滚动位置本身维护跟随意图，覆盖滚动条拖拽、键盘翻页等无手势事件的场景。
     *
     * 判定只看两件事实：
     * 1. 视口是否落在底部阈值内 —— 是则恢复跟随；
     * 2. scrollTop 是否真的变小 —— 只有视口上移才算离开底部。
     * 流式内容增高只会增大 scrollHeight、不会减小 scrollTop，因此不会被误判成用户上滑；
     * 程序贴底则是向下移动，同样不会触发离开。
     */
    function handleScroll() {
      const previousScrollTop = previousScrollTopRef.current;
      const currentScrollTop = scrollRoot.scrollTop;

      previousScrollTopRef.current = currentScrollTop;

      if (getDistanceToBottom(scrollRoot) <= FOLLOW_BOTTOM_THRESHOLD_PX) {
        attachFollow();
        return;
      }

      if (currentScrollTop < previousScrollTop - SCROLL_UP_TOLERANCE_PX) {
        detachFollow();
      }
    }

    /**
     * 鼠标滚轮或触控板向上滚动时立即退出贴底状态。
     */
    function handleWheel(event: WheelEvent) {
      if (
        event.deltaY < 0 &&
        !hasScrollableAncestorBeforeRoot({
          target: event.target,
          scrollRoot,
        })
      ) {
        detachFollow();
      }
    }

    /**
     * 记录触摸起点，用于判断后续手势是否正在向上浏览历史消息。
     */
    function handleTouchStart(event: TouchEvent) {
      previousTouchY = event.touches[0]?.clientY;
    }

    /**
     * 手指向下移动代表列表内容向上滚动，此时立即退出贴底状态。
     */
    function handleTouchMove(event: TouchEvent) {
      const currentTouchY = event.touches[0]?.clientY;

      if (
        typeof previousTouchY === 'number' &&
        typeof currentTouchY === 'number' &&
        currentTouchY > previousTouchY &&
        !hasScrollableAncestorBeforeRoot({
          target: event.target,
          scrollRoot,
        })
      ) {
        detachFollow();
      }

      previousTouchY = currentTouchY;
    }

    scrollRoot.addEventListener('scroll', handleScroll, { passive: true });
    scrollRoot.addEventListener('wheel', handleWheel, { passive: true });
    scrollRoot.addEventListener('touchstart', handleTouchStart, {
      passive: true,
    });
    scrollRoot.addEventListener('touchmove', handleTouchMove, {
      passive: true,
    });

    scrollIntentCleanupRef.current = () => {
      scrollRoot.removeEventListener('scroll', handleScroll);
      scrollRoot.removeEventListener('wheel', handleWheel);
      scrollRoot.removeEventListener('touchstart', handleTouchStart);
      scrollRoot.removeEventListener('touchmove', handleTouchMove);
    };
  }

  /**
   * 将 ScrollView 的真实节点接入成熟的贴底控制器。
   */
  function syncStickToBottomElements() {
    const scrollRoot = resolveScrollRoot();
    const contentElement = bottomRef.current?.parentElement || null;

    if (scrollRootRef.current !== scrollRoot) {
      cleanupScrollIntentListener();
      stickScrollRef(scrollRoot || null);
      scrollRootRef.current = scrollRoot || null;

      if (scrollRoot) {
        bindScrollIntentListener(scrollRoot);
      }
    }

    if (stickContentRef.current !== contentElement) {
      stickContentRef(contentElement);
    }
  }

  /**
   * 加载更早历史消息前记录当前位置，并暂停底部跟随。
   */
  function captureScrollPosition(revealOffset = 0) {
    const scrollRoot = resolveScrollRoot();

    if (!scrollRoot) {
      return;
    }

    cancelRestoreSettlement();
    // 加载更早历史属于“浏览历史”，明确退出跟随。
    detachFollow();
    preservedScrollPositionRef.current = {
      scrollTop: scrollRoot.scrollTop,
      scrollHeight: scrollRoot.scrollHeight,
      anchor: getVisibleScrollAnchor({
        scrollRoot,
        contentElement: bottomRef.current?.parentElement,
      }),
      revealOffset,
    };
  }

  /**
   * 标记由快捷回顶触发的历史加载，使新增历史后继续定位到顶部。
   */
  function prepareScrollToTopAfterLoad() {
    detachFollow();
    shouldScrollToTopAfterLoadRef.current = true;
  }

  /**
   * 将列表定位到顶部，用于覆盖 ScrollView 在列表项挂载后的锚点恢复。
   */
  function scrollToTop() {
    const scrollRoot = resolveScrollRoot();

    if (scrollRoot) {
      scrollRoot.scrollTop = 0;
    }
  }

  /**
   * 滚动到顶部，需要分页加载全量数据
   */
  function keepScrollAtTop() {
    scrollToTop();

    settleTopScrollFrameRef.current = window.requestAnimationFrame(() => {
      scrollToTop();
      settleTopScrollFrameRef.current = undefined;
    });

    settleTopScrollTimerRef.current = window.setTimeout(() => {
      scrollToTop();
      settleTopScrollTimerRef.current = undefined;
    }, 80);
  }

  /**
   * 在历史消息渲染完成后补偿列表高度差，并按需露出少量新历史内容。
   */
  function restoreScrollPosition() {
    const preservedScrollPosition = preservedScrollPositionRef.current;

    if (!preservedScrollPosition && !shouldScrollToTopAfterLoadRef.current) {
      return;
    }

    if (typeof restoreScrollFrameRef.current === 'number') {
      window.cancelAnimationFrame(restoreScrollFrameRef.current);
    }

    restoreScrollFrameRef.current = window.requestAnimationFrame(() => {
      const scrollRoot = resolveScrollRoot();

      if (scrollRoot) {
        if (shouldScrollToTopAfterLoadRef.current) {
          keepScrollAtTop();
        } else if (preservedScrollPosition) {
          const hasRestoredAnchor = restoreScrollAnchor({
            scrollRoot,
            anchor: preservedScrollPosition.anchor,
            revealOffset: preservedScrollPosition.revealOffset,
          });

          // 消息节点被替换时，回退到内容高度差补偿，避免视口跳到列表顶部。
          if (!hasRestoredAnchor) {
            const scrollHeightDiff =
              scrollRoot.scrollHeight - preservedScrollPosition.scrollHeight;

            scrollRoot.scrollTop = Math.max(
              0,
              preservedScrollPosition.scrollTop +
                scrollHeightDiff -
                preservedScrollPosition.revealOffset,
            );
          }

          settleRestoreScrollFrameRef.current = window.requestAnimationFrame(
            () => {
              restoreScrollAnchor({
                scrollRoot,
                anchor: preservedScrollPosition.anchor,
                revealOffset: preservedScrollPosition.revealOffset,
              });
              settleRestoreScrollFrameRef.current = undefined;
            },
          );

          settleRestoreScrollTimerRef.current = window.setTimeout(() => {
            restoreScrollAnchor({
              scrollRoot,
              anchor: preservedScrollPosition.anchor,
              revealOffset: preservedScrollPosition.revealOffset,
            });
            settleRestoreScrollTimerRef.current = undefined;
          }, 80);
        }
      }

      preservedScrollPositionRef.current = undefined;
      shouldScrollToTopAfterLoadRef.current = false;
      restoreScrollFrameRef.current = undefined;
    });
  }

  /**
   * 用户明确要求回到底部（进入会话、切换会话、发送消息、点击新消息提示）时调用。
   *
   * 这是唯一一处无条件贴底的入口，且只由用户意图触发；
   * duration 用于覆盖消息上屏期间的布局抖动，不承担“等新消息到达”的职责。
   */
  function forceScrollToBottom() {
    // 历史定位任务与“回到底部”互斥，先作废避免两者互相拉扯。
    cancelRestoreSettlement();
    preservedScrollPositionRef.current = undefined;
    shouldScrollToTopAfterLoadRef.current = false;
    setFollowingLatest(true);
    void scrollToBottom({
      animation: 'instant',
      duration: 120,
      ignoreEscapes: true,
    });
  }

  const captureScrollPositionHandlerRef = React.useRef(captureScrollPosition);
  const prepareScrollToTopAfterLoadHandlerRef = React.useRef(
    prepareScrollToTopAfterLoad,
  );
  const forceScrollToBottomHandlerRef = React.useRef(forceScrollToBottom);
  const stableActionsRef =
    React.useRef<
      Pick<
        IUseAutoScrollToBottomResult,
        | 'captureScrollPosition'
        | 'prepareScrollToTopAfterLoad'
        | 'forceScrollToBottom'
      >
    >();

  captureScrollPositionHandlerRef.current = captureScrollPosition;
  prepareScrollToTopAfterLoadHandlerRef.current = prepareScrollToTopAfterLoad;
  forceScrollToBottomHandlerRef.current = forceScrollToBottom;

  if (!stableActionsRef.current) {
    stableActionsRef.current = {
      /**
       * 通过 ref 调用最新实现，避免消费方因函数引用变化重复执行副作用。
       */
      captureScrollPosition(revealOffset) {
        captureScrollPositionHandlerRef.current(revealOffset);
      },
      /**
       * 通过 ref 调用最新实现，并保持对外函数引用稳定。
       */
      prepareScrollToTopAfterLoad() {
        prepareScrollToTopAfterLoadHandlerRef.current();
      },
      /**
       * 通过 ref 调用最新实现，并保持命令式句柄稳定。
       */
      forceScrollToBottom() {
        forceScrollToBottomHandlerRef.current();
      },
    };
  }

  React.useLayoutEffect(() => {
    syncStickToBottomElements();

    // 历史定位与贴底互斥：本次更新若来自向上加载历史，则完全交给位置恢复处理。
    const hasPendingHistoryRestore =
      !!preservedScrollPositionRef.current ||
      shouldScrollToTopAfterLoadRef.current;

    restoreScrollPosition();

    if (!hasPendingHistoryRestore && isFollowingLatestRef.current) {
      followLatestContent();
    }
  }, watchValues);

  /**
   * 清理贴底控制器绑定的节点和等待中的视口恢复任务。
   */
  function cleanupAutoScroll() {
    if (typeof restoreScrollFrameRef.current === 'number') {
      window.cancelAnimationFrame(restoreScrollFrameRef.current);
    }

    if (typeof settleTopScrollFrameRef.current === 'number') {
      window.cancelAnimationFrame(settleTopScrollFrameRef.current);
    }

    if (typeof settleTopScrollTimerRef.current === 'number') {
      window.clearTimeout(settleTopScrollTimerRef.current);
    }

    cancelRestoreSettlement();
    cleanupScrollIntentListener();

    stickContentRef(null);
    stickScrollRef(null);
    scrollRootRef.current = null;
  }

  React.useEffect(() => {
    return cleanupAutoScroll;
  }, []);

  return {
    scrollViewRef,
    scrollRootRef,
    bottomRef,
    isFollowingLatest,
    ...stableActionsRef.current,
  };
}
