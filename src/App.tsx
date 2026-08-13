import type { IMessageItem, IMessageListRef } from '@/index';
import {
  ChatSender,
  CLASS_PREFIX,
  MessageItemRole,
  MessageList,
} from '@/index';
import '@/ConversationLayout/index.less';
import cls from 'classnames';
import { Menu, MoreHorizontal, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import styles from './App.module.less';
import { useConversationRuntime } from './eval/useConversationRuntime';
import type { ConversationSummary } from './types';
import layoutStyles from './ui/layout.module.less';
import SessionList from './ui/SessionList';

const AGENT_ID = 'chatbot-demo-agent';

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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const messageListRef = useRef<IMessageListRef>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const { loading, messages, setMessages, streaming } = useConversationRuntime(
    selectedConversationId,
  );

  const currentSession = sessions.find(
    (session) => session.conversationId === selectedConversationId,
  );

  /**
   * 选择会话后完成切换，并关闭移动端抽屉。
   */
  function handleSelectSession(conversationId: string) {
    setSelectedConversationId(conversationId);
    setDrawerOpen(false);
  }

  /**
   * 抽屉打开时：支持 Escape 关闭、把焦点移入关闭按钮；
   * 关闭时：焦点归还给打开按钮。抽屉以固定定位浮层展示，不影响消息区滚动位置。
   */
  useEffect(() => {
    if (!drawerOpen) {
      return undefined;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      menuButtonRef.current?.focus();
    };
  }, [drawerOpen]);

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
    // 用户主动发送后，回到底部并恢复后续自动跟随。
    messageListRef.current?.scrollToBottom();
  }

  return (
    <main className={styles.viewport} data-testid="eval-viewport">
      <div
        className={cls(
          layoutStyles.root,
          drawerOpen && layoutStyles.drawerOpen,
        )}
      >
        <aside className={layoutStyles.sidebar}>
          <div className={layoutStyles.drawerHeader}>
            <div className={layoutStyles.drawerTitle}>
              <span className={layoutStyles.agentMark} aria-hidden="true">
                AI
              </span>
              <div className={layoutStyles.drawerTitleText}>
                <strong>AI Code Agent</strong>
                <small>{sessions.length} 个会话 · 设备已连接</small>
              </div>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              className={layoutStyles.drawerClose}
              aria-label="关闭会话列表"
              onClick={() => setDrawerOpen(false)}
            >
              <X size={19} aria-hidden="true" />
            </button>
          </div>
          <SessionList
            sessions={sessions}
            loading={false}
            loaded
            agentId={AGENT_ID}
            selectedConversationId={selectedConversationId}
            onSelect={handleSelectSession}
            onCreate={() => undefined}
            creating={false}
            ready
          />
        </aside>

        <div
          className={layoutStyles.scrim}
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
        />

        <div className={layoutStyles.conversationWrap}>
          <header className={layoutStyles.mobileHeader}>
            <button
              ref={menuButtonRef}
              type="button"
              className={layoutStyles.menuButton}
              aria-label="打开会话列表"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={21} aria-hidden="true" />
            </button>
            <div className={layoutStyles.mobileHeading}>
              <strong>{currentSession?.title || '新会话'}</strong>
              <span className={layoutStyles.presence}>AI Code Agent · 运行中</span>
            </div>
            <button
              type="button"
              className={layoutStyles.moreButton}
              aria-label="更多选项"
            >
              <MoreHorizontal size={21} aria-hidden="true" />
            </button>
          </header>

          <section
            className={conversationClass}
            data-testid="conversation"
            data-conversation-id={selectedConversationId}
            data-loading={loading ? 'true' : 'false'}
          >
            <MessageList
              ref={messageListRef}
              key={selectedConversationId}
              className={`${conversationClass}__message-list`}
              data={messages}
              agentName="AI Code Agent"
              loading={loading}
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
