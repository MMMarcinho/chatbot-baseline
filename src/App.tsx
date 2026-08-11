import type { IMessageItem, IMessageListRef } from '@/index';
import {
  ChatSender,
  CLASS_PREFIX,
  MessageItemRole,
  MessageList,
} from '@/index';
import '@/ConversationLayout/index.less';
import { CloseOutlined, MenuOutlined } from '@ant-design/icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  const [isSessionDrawerOpen, setIsSessionDrawerOpen] = useState(false);
  const messageListRef = useRef<IMessageListRef>(null);
  const drawerCloseButtonRef = useRef<HTMLButtonElement>(null);
  const drawerTriggerRef = useRef<HTMLButtonElement>(null);
  const { loading, messages, setMessages, streaming } = useConversationRuntime(
    selectedConversationId,
  );

  const selectedSession = useMemo(
    () =>
      sessions.find(
        (session) => session.conversationId === selectedConversationId,
      ),
    [selectedConversationId],
  );

  useEffect(() => {
    if (!isSessionDrawerOpen) return undefined;

    drawerCloseButtonRef.current?.focus();
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsSessionDrawerOpen(false);
        drawerTriggerRef.current?.focus();
      }
    }

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isSessionDrawerOpen]);

  function closeSessionDrawer(restoreFocus = false) {
    setIsSessionDrawerOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => drawerTriggerRef.current?.focus());
    }
  }

  function handleSelectConversation(conversationId: string) {
    setSelectedConversationId(conversationId);
    closeSessionDrawer();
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
    messageListRef.current?.scrollToBottom();
  }

  return (
    <main className={styles.viewport} data-testid="eval-viewport">
      <div className={layoutStyles.root}>
        <button
          type="button"
          className={`${styles.drawerScrim} ${
            isSessionDrawerOpen ? styles.drawerScrimOpen : ''
          }`}
          aria-label="关闭会话列表"
          aria-hidden={!isSessionDrawerOpen}
          tabIndex={isSessionDrawerOpen ? 0 : -1}
          onClick={() => closeSessionDrawer(true)}
        />
        <aside
          className={`${styles.sessionDrawer} ${
            isSessionDrawerOpen ? styles.sessionDrawerOpen : ''
          }`}
          aria-label="会话列表"
          aria-modal={isSessionDrawerOpen ? 'true' : undefined}
          role={isSessionDrawerOpen ? 'dialog' : undefined}
        >
          <div className={styles.drawerHeader}>
            <div className={styles.drawerIdentity}>
              <span className={styles.agentMark}>AI</span>
              <span className={styles.drawerHeading}>
                <strong>AI Code Agent</strong>
                <small>{sessions.length} 个会话 · 设备已连接</small>
              </span>
            </div>
            <button
              ref={drawerCloseButtonRef}
              type="button"
              className={styles.drawerClose}
              aria-label="关闭会话列表"
              onClick={() => closeSessionDrawer(true)}
            >
              <CloseOutlined />
            </button>
          </div>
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
        </aside>
        <div className={layoutStyles.conversationWrap}>
          <section
            className={conversationClass}
            data-testid="conversation"
            data-conversation-id={selectedConversationId}
            data-loading={loading ? 'true' : 'false'}
          >
            <header className={styles.mobileHeader}>
              <button
                ref={drawerTriggerRef}
                type="button"
                className={styles.headerButton}
                aria-label="打开会话列表"
                aria-expanded={isSessionDrawerOpen}
                onClick={() => setIsSessionDrawerOpen(true)}
              >
                <MenuOutlined />
              </button>
              <div className={styles.conversationHeading}>
                <strong>{selectedSession?.title || '新会话'}</strong>
                <span className={styles.presence}>
                  AI Code Agent · {streaming ? '运行中' : '已就绪'}
                </span>
              </div>
              <span className={styles.headerSpacer} aria-hidden="true" />
            </header>
            <MessageList
              key={selectedConversationId}
              ref={messageListRef}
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
