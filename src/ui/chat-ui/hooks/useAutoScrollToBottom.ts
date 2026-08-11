import type { IScrollViewRef } from '@/primitives/ScrollView';
import React from 'react';
import { useStickToBottom } from 'use-stick-to-bottom';

interface IGetScrollRootOptions {
  scrollViewElement?: IScrollViewRef | null;
  bottomElement?: HTMLDivElement | null;
}

interface IScrollPosition {
  scrollTop: number;
  scrollHeight: number;
  anchor?: IScrollAnchorPosition;
  revealOffset: number;
}

interface IScrollAnchorPosition {
  element: HTMLDivElement;
  offsetTop: number;
}

interface IGetVisibleScrollAnchorOptions {
  scrollRoot: HTMLDivElement;
  contentElement?: HTMLElement | null;
}

interface IRestoreScrollAnchorOptions {
  scrollRoot: HTMLDivElement;
  anchor?: IScrollAnchorPosition;
  revealOffset: number;
}

interface IHasScrollableAncestorBeforeRootOptions {
  target: EventTarget | null;
  scrollRoot: HTMLDivElement;
}

export interface IUseAutoScrollToBottomResult {
  scrollViewRef: React.RefObject<IScrollViewRef>;
  scrollRootRef: React.MutableRefObject<HTMLDivElement | null>;
  bottomRef: React.RefObject<HTMLDivElement>;
  captureScrollPosition: (revealOffset?: number) => void;
  prepareScrollToTopAfterLoad: () => void;
  forceScrollToBottom: () => void;
  isAtBottom: boolean;
  hasNewContent: boolean;
  acknowledgeNewContent: () => void;
}

function isScrollableElement(element?: HTMLElement | null) {
  if (!element) {
    return false;
  }

  const style = window.getComputedStyle(element);

  return ['auto', 'scroll'].includes(style.overflowY);
}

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

  if (Math.abs(scrollAdjustment) < 1) {
    return true;
  }

  scrollRoot.scrollTop += scrollAdjustment;
  return true;
}

export function useAutoScrollToBottom(
  watchValues: React.DependencyList,
): IUseAutoScrollToBottomResult {
  const scrollViewRef = React.useRef<IScrollViewRef>(null);
  const scrollRootRef = React.useRef<HTMLDivElement | null>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const restoreScrollFrameRef = React.useRef<number>();
  const settleTopScrollFrameRef = React.useRef<number>();
  const settleTopScrollTimerRef = React.useRef<number>();
  const settleRestoreScrollFrameRef = React.useRef<number>();
  const settleRestoreScrollTimerRef = React.useRef<number>();
  const preservedScrollPositionRef = React.useRef<IScrollPosition>();
  const shouldScrollToTopAfterLoadRef = React.useRef(false);
  const scrollIntentCleanupRef = React.useRef<() => void>();
  const [hasNewContent, setHasNewContent] = React.useState(false);
  const wasAtBottomRef = React.useRef(true);
  const previousWatchValuesRef = React.useRef<React.DependencyList>([]);
  const {
    scrollRef: stickScrollRef,
    contentRef: stickContentRef,
    scrollToBottom,
    stopScroll,
    isAtBottom,
  } = useStickToBottom({
    initial: 'instant',
    resize: 'instant',
  });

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

  function cleanupScrollIntentListener() {
    scrollIntentCleanupRef.current?.();
    scrollIntentCleanupRef.current = undefined;
  }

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

  function bindScrollIntentListener(scrollRoot: HTMLDivElement) {
    let previousTouchY: number | undefined;

    function handleWheel(event: WheelEvent) {
      if (
        event.deltaY < 0 &&
        !hasScrollableAncestorBeforeRoot({
          target: event.target,
          scrollRoot,
        })
      ) {
        stopScroll();
      }
    }

    function handleTouchStart(event: TouchEvent) {
      previousTouchY = event.touches[0]?.clientY;
    }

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
        stopScroll();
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

    scrollIntentCleanupRef.current = () => {
      scrollRoot.removeEventListener('wheel', handleWheel);
      scrollRoot.removeEventListener('touchstart', handleTouchStart);
      scrollRoot.removeEventListener('touchmove', handleTouchMove);
    };
  }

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

  function captureScrollPosition(revealOffset = 0) {
    const scrollRoot = resolveScrollRoot();

    if (!scrollRoot) {
      return;
    }

    cancelRestoreSettlement();
    stopScroll();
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

  function prepareScrollToTopAfterLoad() {
    stopScroll();
    shouldScrollToTopAfterLoadRef.current = true;
  }

  function scrollToTop() {
    const scrollRoot = resolveScrollRoot();

    if (scrollRoot) {
      scrollRoot.scrollTop = 0;
    }
  }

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

  function forceScrollToBottom() {
    setHasNewContent(false);
    void scrollToBottom({
      animation: 'instant',
      duration: 120,
      ignoreEscapes: true,
    });
  }

  function acknowledgeNewContent() {
    setHasNewContent(false);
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
        | 'acknowledgeNewContent'
      >
    >();

  captureScrollPositionHandlerRef.current = captureScrollPosition;
  prepareScrollToTopAfterLoadHandlerRef.current = prepareScrollToTopAfterLoad;
  forceScrollToBottomHandlerRef.current = forceScrollToBottom;

  if (!stableActionsRef.current) {
    stableActionsRef.current = {
      captureScrollPosition(revealOffset) {
        captureScrollPositionHandlerRef.current(revealOffset);
      },
      prepareScrollToTopAfterLoad() {
        prepareScrollToTopAfterLoadHandlerRef.current();
      },
      forceScrollToBottom() {
        forceScrollToBottomHandlerRef.current();
      },
      acknowledgeNewContent() {
        forceScrollToBottomHandlerRef.current();
      },
    };
  }

  React.useLayoutEffect(() => {
    syncStickToBottomElements();
    restoreScrollPosition();

    const previousData = previousWatchValuesRef.current[0];
    const currentData = watchValues[0];
    const hasNewMessages =
      Array.isArray(previousData) &&
      Array.isArray(currentData) &&
      currentData.length > previousData.length;

    if (hasNewMessages && !isAtBottom) {
      setHasNewContent(true);
    }

    previousWatchValuesRef.current = watchValues;
  }, watchValues);

  React.useEffect(() => {
    if (isAtBottom && hasNewContent) {
      setHasNewContent(false);
      void scrollToBottom({
        animation: 'instant',
        ignoreEscapes: true,
      });
    }
  }, [isAtBottom, hasNewContent]);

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
    isAtBottom,
    hasNewContent,
    ...stableActionsRef.current,
  };
}
