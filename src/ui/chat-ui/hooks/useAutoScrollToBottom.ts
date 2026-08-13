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

interface IFollowState {
  /**
   * 用户当前是否愿意继续跟随最新内容。
   */
  isFollowing: boolean;
  /**
   * 用户离开底部期间是否已经收到新内容。
   */
  hasNewContent: boolean;
}

/**
 * 判定“用户仍停留在底部附近”的像素阈值。
 *
 * 这里不是用来替代逻辑的延时魔数：滚动容器存在亚像素误差与内容抖动，
 * 必须有一个明确的邻近区间才能把“贴底”表达成稳定的布尔不变量。
 */
const BOTTOM_PROXIMITY_THRESHOLD = 40;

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
   * 重置跟随意图，供切换会话等“重新进入”场景使用。
   */
  resetFollowIntent: () => void;
  /**
   * 当前是否仍在自动跟随最新内容。
   */
  isFollowing: boolean;
  /**
   * 用户离开底部期间是否已经产生了尚未查看的新内容。
   */
  hasNewContent: boolean;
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
 * 判断滚动容器当前是否停留在底部邻近区间内。
 */
function isNearBottom(scrollRoot: HTMLDivElement) {
  const distanceToBottom =
    scrollRoot.scrollHeight - scrollRoot.scrollTop - scrollRoot.clientHeight;

  return distanceToBottom <= BOTTOM_PROXIMITY_THRESHOLD;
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
  // 用户是否愿意继续跟随最新内容，是整套滚动行为的唯一不变量。
  const isFollowingRef = React.useRef(true);
  // 脱离跟随期间是否已经收到新内容，用于驱动“有新消息”提示。
  const hasNewContentRef = React.useRef(false);
  // 上一次滚动事件的位置，用于识别位移方向。
  const lastScrollTopRef = React.useRef(0);
  const [followState, setFollowState] = React.useState<IFollowState>({
    isFollowing: true,
    hasNewContent: false,
  });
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
   * 把跟随意图的 ref 同步给 React 状态，仅在结论真正变化时触发渲染。
   */
  function syncFollowState() {
    setFollowState((previousState) =>
      previousState.isFollowing === isFollowingRef.current &&
      previousState.hasNewContent === hasNewContentRef.current
        ? previousState
        : {
            isFollowing: isFollowingRef.current,
            hasNewContent: hasNewContentRef.current,
          },
    );
  }

  /**
   * 记录“愿意继续跟随”的意图并清空新消息提示，返回本次是否发生了状态变化。
   */
  function markFollowing() {
    if (isFollowingRef.current && !hasNewContentRef.current) {
      return false;
    }

    isFollowingRef.current = true;
    hasNewContentRef.current = false;
    syncFollowState();
    return true;
  }

  /**
   * 记录“用户已离开底部”的意图，并让贴底控制器交还滚动控制权。
   */
  function detachFollow() {
    // 无论状态是否变化都交还控制权，避免贴底控制器因内容尺寸变化自行复位。
    stopScroll();

    if (!isFollowingRef.current) {
      return;
    }

    isFollowingRef.current = false;
    syncFollowState();
  }

  /**
   * 执行一次贴底，仅在跟随意图已确认时调用。
   */
  function scrollToLatestContent() {
    void scrollToBottom({
      animation: 'instant',
      duration: 120,
      ignoreEscapes: true,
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

    lastScrollTopRef.current = scrollRoot.scrollTop;

    /**
     * 判断当前手势是否真的能把消息列表向上带走。
     *
     * 内容不足一屏或已经在顶部时向上滑动不会改变位置，此时保持跟随，
     * 避免出现“无法通过任何滚动恢复”的死状态。
     */
    function canLeaveBottomByGesture(target: EventTarget | null) {
      return (
        scrollRoot.scrollTop > 0 &&
        !hasScrollableAncestorBeforeRoot({ target, scrollRoot })
      );
    }

    /**
     * 鼠标滚轮或触控板向上滚动时立即退出贴底状态。
     */
    function handleWheel(event: WheelEvent) {
      if (event.deltaY < 0 && canLeaveBottomByGesture(event.target)) {
        detachFollow();
      }
    }

    /**
     * 依据滚动位移方向裁决跟随意图。
     *
     * 自动跟随只会把内容往下推，因此“向上位移”必然来自用户手势、
     * 键盘、滚动条或历史定位；“落回底部邻近区间”则一定意味着用户
     * 愿意重新跟随。无需时间窗口或标志位即可区分两类滚动来源。
     */
    function handleScroll() {
      const previousScrollTop = lastScrollTopRef.current;
      const currentScrollTop = scrollRoot.scrollTop;

      lastScrollTopRef.current = currentScrollTop;

      if (isNearBottom(scrollRoot)) {
        if (markFollowing()) {
          scrollToLatestContent();
        }
        return;
      }

      if (currentScrollTop < previousScrollTop) {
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
        canLeaveBottomByGesture(event.target)
      ) {
        detachFollow();
      }

      previousTouchY = currentTouchY;
    }

    scrollRoot.addEventListener('wheel', handleWheel, { passive: true });
    scrollRoot.addEventListener('touchstart', handleTouchStart, {
      passive: true,
    });
    scrollRoot.addEventListener('touchmove', handleTouchMove, {
      passive: true,
    });
    scrollRoot.addEventListener('scroll', handleScroll, { passive: true });

    scrollIntentCleanupRef.current = () => {
      scrollRoot.removeEventListener('wheel', handleWheel);
      scrollRoot.removeEventListener('touchstart', handleTouchStart);
      scrollRoot.removeEventListener('touchmove', handleTouchMove);
      scrollRoot.removeEventListener('scroll', handleScroll);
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
    // 向上翻阅历史本身就是明确的“不再跟随”意图。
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
   * 主动回到底部，并把跟随意图恢复为“继续跟随”。
   *
   * 用于发送消息、首次进入会话、点击“有新消息”等明确的用户动作。
   */
  function forceScrollToBottom() {
    markFollowing();
    scrollToLatestContent();
  }

  /**
   * 重置跟随意图，使新会话从“愿意跟随”的初始状态开始。
   */
  function resetFollowIntent() {
    isFollowingRef.current = true;
    hasNewContentRef.current = false;
    lastScrollTopRef.current = 0;
    syncFollowState();
  }

  /**
   * 内容变化后按当前跟随意图决定滚动行为。
   *
   * 跟随中就贴底（覆盖流式增长、Markdown/代码块渲染、附件加载带来的高度变化）；
   * 已脱离但仍停留在底部邻近区间则重新接管；否则只记录“有新消息”，绝不移动视口。
   */
  function handleContentUpdate(isRestoringHistory: boolean) {
    const scrollRoot = resolveScrollRoot();

    // 历史消息回填由 restoreScrollPosition 负责定位，避免两套逻辑互相抢滚动。
    if (!scrollRoot || isRestoringHistory) {
      return;
    }

    if (isFollowingRef.current) {
      scrollToLatestContent();
      return;
    }

    if (isNearBottom(scrollRoot)) {
      markFollowing();
      scrollToLatestContent();
      return;
    }

    if (!hasNewContentRef.current) {
      hasNewContentRef.current = true;
      syncFollowState();
    }
  }

  const captureScrollPositionHandlerRef = React.useRef(captureScrollPosition);
  const prepareScrollToTopAfterLoadHandlerRef = React.useRef(
    prepareScrollToTopAfterLoad,
  );
  const forceScrollToBottomHandlerRef = React.useRef(forceScrollToBottom);
  const resetFollowIntentHandlerRef = React.useRef(resetFollowIntent);
  const stableActionsRef =
    React.useRef<
      Pick<
        IUseAutoScrollToBottomResult,
        | 'captureScrollPosition'
        | 'prepareScrollToTopAfterLoad'
        | 'forceScrollToBottom'
        | 'resetFollowIntent'
      >
    >();

  captureScrollPositionHandlerRef.current = captureScrollPosition;
  prepareScrollToTopAfterLoadHandlerRef.current = prepareScrollToTopAfterLoad;
  forceScrollToBottomHandlerRef.current = forceScrollToBottom;
  resetFollowIntentHandlerRef.current = resetFollowIntent;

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
      /**
       * 通过 ref 调用最新实现，避免切换会话副作用被函数引用触发。
       */
      resetFollowIntent() {
        resetFollowIntentHandlerRef.current();
      },
    };
  }

  React.useLayoutEffect(() => {
    syncStickToBottomElements();

    // restoreScrollPosition 会清空标记，需要在调用前判定本次是否属于历史回填。
    const isRestoringHistory =
      Boolean(preservedScrollPositionRef.current) ||
      shouldScrollToTopAfterLoadRef.current;

    restoreScrollPosition();
    handleContentUpdate(isRestoringHistory);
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
    isFollowing: followState.isFollowing,
    hasNewContent: followState.hasNewContent,
    ...stableActionsRef.current,
  };
}
