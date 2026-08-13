import type { IMessageItem, IMessageListRef } from '@/index';
import {
  ChatSender,
  CLASS_PREFIX,
  MessageItemRole,
  MessageList,
} from '@/index';
import '@/ConversationLayout/index.less';
import cls from 'classnames';
import { Menu, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import styles from './App.module.less';
import { useConversationRuntime } from './eval/useConversationRuntime';
import type { ConversationSummary } from './types';
import layoutStyles from './ui/layout.module.less';
import SessionList from './ui/SessionList';
import { useIsMobile } from './ui/useIsMobile';

const AGENT_ID = 'chatbot-demo-agent';

const SESSION_DRAWER_ID = 'session-drawer';

const sessions: ConversationSummary[] = [
  {
    conversationId: 'conversation-a',
    agentId: AGENT_ID,
    deviceId: 'device-demo',
    title: '项目进展讨论',
    creatorName: 'Marco',
    gmtModified: '2026-08-10T15:32:00+08:00',
  },
  {
    conversationId: 'conversation-b',
    agentId: AGENT_ID,
    deviceId: 'device-demo',
    title: '发布问题跟进',
    creatorName: '前端同学',
    gmtModified: '2026-08-10T15:20:00+08:00',
  },
  {
    conversationId: 'conversation-c',
    agentId: AGENT_ID,
    deviceId: 'device-demo',
    title: '文档与附件确认',
    creatorName: 'Marco',
    gmtModified: '2026-08-10T14:48:00+08:00',
  },
];

const conversationClass = `${CLASS_PREFIX}-ai-conversation`;

function App() {
  const [selectedConversationId, setSelectedConversationId] =
    useState('conversation-a');
  const [senderValue, setSenderValue] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const messageListRef = useRef<IMessageListRef>(null);
  const drawerToggleRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const hasOpenedDrawerRef = useRef(false);
  const isMobile = useIsMobile();
  const { loading, messages, setMessages, streaming } = useConversationRuntime(
    selectedConversationId,
  );
  const activeSession = sessions.find(
    (session) => session.conversationId === selectedConversationId,
  );

  /**
   * 回到桌面断点时收起抽屉，保证两栏布局不残留移动端状态。
   */
  useEffect(() => {
    if (!isMobile) {
      setIsDrawerOpen(false);
    }
  }, [isMobile]);

  /**
   * 抽屉展开期间支持 Escape 关闭。
   */
  useEffect(() => {
    if (!isDrawerOpen) {
      return undefined;
    }

    /** 捕获 Escape 键关闭抽屉。 */
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsDrawerOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDrawerOpen]);

  /**
   * 展开后把焦点移入抽屉，关闭后归还给触发按钮。
   */
  useEffect(() => {
    if (!isMobile) {
      return;
    }

    if (isDrawerOpen) {
      hasOpenedDrawerRef.current = true;
      drawerCloseRef.current?.focus();
      return;
    }

    // 首屏渲染时抽屉本就是关闭的，此处不应抢占焦点。
    if (hasOpenedDrawerRef.current) {
      drawerToggleRef.current?.focus();
    }
  }, [isDrawerOpen, isMobile]);

  /**
   * 选择会话后切换并收起抽屉，回到消息区域。
   */
  function handleSelectConversation(conversationId: string) {
    setSelectedConversationId(conversationId);
    setIsDrawerOpen(false);
  }

  function handleSend(value: string) {
    const text = value.trim();
    if (!text) return;
    const message: IMessageItem = {
      msgId: `local-${Date.now()}`,
      turnId: `local-turn-${Date.now()}`,
      timestamp: Date.now(),
      role: MessageItemRole.User,
      sender: { name: 'Marco' },
      content: text,
    };
    setMessages((current) => [...current, message]);
    setSenderValue('');
    // 主动发送是明确的跟随意图，需要回到底部并恢复自动跟随。
    messageListRef.current?.scrollToBottom();
  }

  return (
    <main className={styles.viewport} data-testid="eval-viewport">
      <div className={layoutStyles.root}>
        <header className={layoutStyles.mobileTopbar}>
          <button
            ref={drawerToggleRef}
            type="button"
            className={layoutStyles.drawerToggle}
            aria-label="打开会话列表"
            aria-controls={SESSION_DRAWER_ID}
            aria-expanded={isDrawerOpen}
            onClick={() => setIsDrawerOpen(true)}
          >
            <Menu aria-hidden="true" size={20} />
          </button>
          <h1 className={layoutStyles.mobileTitle}>
            {activeSession?.title || '会话'}
          </h1>
          <span aria-hidden="true" className={layoutStyles.mobileTopbarSpacer} />
        </header>

        {isMobile && isDrawerOpen ? (
          <div
            aria-hidden="true"
            className={layoutStyles.drawerScrim}
            onClick={() => setIsDrawerOpen(false)}
          />
        ) : null}

        <div
          id={SESSION_DRAWER_ID}
          className={cls(layoutStyles.sessionPanel, {
            [layoutStyles.sessionPanelOpen]: isDrawerOpen,
          })}
          role={isMobile ? 'dialog' : undefined}
          aria-modal={isMobile ? true : undefined}
          aria-label={isMobile ? '会话列表' : undefined}
        >
          <button
            ref={drawerCloseRef}
            type="button"
            className={layoutStyles.drawerClose}
            aria-label="关闭会话列表"
            onClick={() => setIsDrawerOpen(false)}
          >
            <X aria-hidden="true" size={18} />
          </button>
          <SessionList
            sessions={sessions}
            loading={false}
            loaded
            agentId={AGENT_ID}
            selectedConversationId={selectedConversationId}
            onSelect={handleSelectConversation}
            onCreate={() => undefined}
            creating={false}
            ready
          />
        </div>

        <div className={layoutStyles.conversationWrap}>
          <section
            className={conversationClass}
            data-testid="conversation"
            data-conversation-id={selectedConversationId}
            data-loading={loading ? 'true' : 'false'}
          >
            <MessageList
              ref={messageListRef}
              className={`${conversationClass}__message-list`}
              data={messages}
              agentName="AI Code Agent"
              loading={loading}
              sessionId={selectedConversationId}
              showAiTyping={streaming}
            />
            <ChatSender
              className={`${conversationClass}__sender`}
              value={senderValue}
              onChange={setSenderValue}
              onSend={handleSend}
              placeholder="请输入..."
            />
          </section>
        </div>
      </div>
    </main>
  );
}

export default App;
