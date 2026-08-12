import type { IMessageItem, IMessageListRef } from '@/index';
import {
  ChatSender,
  CLASS_PREFIX,
  MessageItemRole,
  MessageList,
} from '@/index';
import '@/ConversationLayout/index.less';
import { CloseOutlined, MenuOutlined } from '@ant-design/icons';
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
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const { loading, messages, setMessages, streaming } = useConversationRuntime(
    selectedConversationId,
  );

  const selectedSession = sessions.find(
    (session) => session.conversationId === selectedConversationId,
  );

  useEffect(() => {
    if (!drawerOpen) return undefined;

    drawerCloseRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setDrawerOpen(false);
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen]);

  function handleSelectConversation(conversationId: string) {
    setSelectedConversationId(conversationId);
    setDrawerOpen(false);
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
  }

  return (
    <main className={styles.viewport} data-testid="eval-viewport">
      <div className={layoutStyles.root}>
        <div
          className={layoutStyles.drawerScrim}
          data-open={drawerOpen ? 'true' : 'false'}
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
        <aside
          className={layoutStyles.sessionPanel}
          data-open={drawerOpen ? 'true' : 'false'}
          aria-label="会话列表"
        >
          <div className={layoutStyles.drawerHeader}>
            <div className={layoutStyles.drawerTitle}>
              <span className={layoutStyles.agentMark}>AI</span>
              <span>
                <strong>AI Code Agent</strong>
                <small>{sessions.length} 个会话 · 设备已连接</small>
              </span>
            </div>
            <button
              ref={drawerCloseRef}
              type="button"
              className={layoutStyles.drawerClose}
              aria-label="关闭会话列表"
              onClick={() => setDrawerOpen(false)}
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
          <header className={layoutStyles.mobileHeader}>
            <button
              type="button"
              className={layoutStyles.mobileMenuButton}
              aria-label="打开会话列表"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <MenuOutlined />
            </button>
            <div className={layoutStyles.conversationHeading}>
              <strong>{selectedSession?.title || '新会话'}</strong>
              <span>AI Code Agent · {streaming ? '运行中' : '已连接'}</span>
            </div>
            <span className={layoutStyles.mobileHeaderSpacer} />
          </header>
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
