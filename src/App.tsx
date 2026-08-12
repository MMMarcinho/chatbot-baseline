import type { IMessageItem, IMessageListRef } from '@/index';
import {
  ChatSender,
  CLASS_PREFIX,
  MessageItemRole,
  MessageList,
} from '@/index';
import '@/ConversationLayout/index.less';
import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const messageListRef = useRef<IMessageListRef>(null);
  const { loading, messages, setMessages, streaming } = useConversationRuntime(
    selectedConversationId,
  );

  const handleSelectSession = useCallback(
    (conversationId: string) => {
      setSelectedConversationId(conversationId);
      setMobileDrawerOpen(false);
    },
    [],
  );

  useEffect(() => {
    if (!mobileDrawerOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileDrawerOpen(false);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileDrawerOpen]);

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
    window.requestAnimationFrame(() => {
      messageListRef.current?.scrollToBottom();
    });
  }

  const renderSessionList = () => (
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
  );

  return (
    <main className={styles.viewport} data-testid="eval-viewport">
      <div className={layoutStyles.root}>
        <div className={layoutStyles.sidebar}>
          {renderSessionList()}
        </div>
        <div className={layoutStyles.conversationWrap}>
          <button
            className={layoutStyles.menuButton}
            type="button"
            aria-label="打开会话列表"
            onClick={() => setMobileDrawerOpen(true)}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 7.5h16M4 12h11M4 16.5h7"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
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

      {mobileDrawerOpen && (
        <div
          className={layoutStyles.drawerScrim}
          role="presentation"
          aria-label="关闭会话列表"
          onClick={() => setMobileDrawerOpen(false)}
        />
      )}

      <aside
        className={[
          layoutStyles.drawer,
          mobileDrawerOpen ? layoutStyles.drawerOpen : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label="会话列表"
      >
        <div className={layoutStyles.drawerHeader}>
          <button
            className={layoutStyles.drawerClose}
            type="button"
            aria-label="关闭会话列表"
            onClick={() => setMobileDrawerOpen(false)}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="m7 7 10 10M17 7 7 17"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        {renderSessionList()}
      </aside>
    </main>
  );
}

export default App;
