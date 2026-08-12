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
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const messageListRef = useRef<IMessageListRef>(null);
  const { loading, messages, setMessages, streaming } = useConversationRuntime(
    selectedConversationId,
  );

  const handleSelectSession = useCallback(
    (conversationId: string) => {
      setSelectedConversationId(conversationId);
      setIsDrawerOpen(false);
    },
    [],
  );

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
  }

  useEffect(() => {
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape' && isDrawerOpen) {
        setIsDrawerOpen(false);
      }
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isDrawerOpen]);

  function handleDrawerToggle() {
    setIsDrawerOpen((prev) => !prev);
  }

  return (
    <main className={styles.viewport} data-testid="eval-viewport">
      <div className={layoutStyles.root}>
        <div
          className={`${layoutStyles.sidebar} ${
            isDrawerOpen ? layoutStyles.sidebarOpen : ''
          }`}
        >
          {isDrawerOpen && (
            <div
              className={layoutStyles.drawerScrim}
              role="button"
              tabIndex={0}
              aria-label="关闭会话列表"
              onClick={() => setIsDrawerOpen(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setIsDrawerOpen(false);
              }}
            />
          )}
          <div className={layoutStyles.sidebarPanel}>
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
          </div>
        </div>
        <div className={layoutStyles.conversationWrap}>
          <nav className={layoutStyles.topbar} aria-label="会话导航">
            <button
              className={layoutStyles.menuButton}
              type="button"
              onClick={handleDrawerToggle}
              aria-label="打开会话列表"
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" width="21" height="21">
                <path
                  d="M4 7.5h16M4 12h11M4 16.5h7"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <div className={layoutStyles.topbarTitle}>
              <strong>
                {sessions.find((s) => s.conversationId === selectedConversationId)
                  ?.title || '新会话'}
              </strong>
              <span className={layoutStyles.topbarPresence}>
                AI Code Agent{streaming ? ' · 运行中' : ''}
              </span>
            </div>
            <button
              className={layoutStyles.menuButton}
              type="button"
              aria-label="更多选项"
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" width="21" height="21">
                <circle cx="6" cy="12" r="1.4" fill="currentColor" />
                <circle cx="12" cy="12" r="1.4" fill="currentColor" />
                <circle cx="18" cy="12" r="1.4" fill="currentColor" />
              </svg>
            </button>
          </nav>
          <section
            className={conversationClass}
            data-testid="conversation"
            data-conversation-id={selectedConversationId}
            data-loading={loading ? 'true' : 'false'}
          >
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
