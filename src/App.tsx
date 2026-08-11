import type { IMessageItem, IMessageListRef } from '@/index';
import {
  ChatSender,
  CLASS_PREFIX,
  MessageItemRole,
  MessageList,
} from '@/index';
import '@/ConversationLayout/index.less';
import { Menu, X } from 'lucide-react';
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
  const [sessionDrawerOpen, setSessionDrawerOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    window.matchMedia('(max-width: 768px)').matches,
  );
  const messageListRef = useRef<IMessageListRef>(null);
  const { loading, messages, setMessages, streaming } = useConversationRuntime(
    selectedConversationId,
  );

  const selectedSession = sessions.find(
    (session) => session.conversationId === selectedConversationId,
  );

  useEffect(() => {
    if (!sessionDrawerOpen) return undefined;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setSessionDrawerOpen(false);
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sessionDrawerOpen]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 768px)');
    const handleChange = () => {
      setIsMobile(mediaQuery.matches);
      if (!mediaQuery.matches) setSessionDrawerOpen(false);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  function handleSelectConversation(conversationId: string) {
    setSelectedConversationId(conversationId);
    setSessionDrawerOpen(false);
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
          className={layoutStyles.drawerScrim}
          aria-label="关闭会话列表"
          aria-hidden={!sessionDrawerOpen}
          tabIndex={sessionDrawerOpen ? 0 : -1}
          data-open={sessionDrawerOpen ? 'true' : 'false'}
          onClick={() => setSessionDrawerOpen(false)}
        />
        <aside
          className={layoutStyles.sessionRail}
          data-open={sessionDrawerOpen ? 'true' : 'false'}
          aria-label="会话列表"
          aria-hidden={isMobile && !sessionDrawerOpen}
          aria-modal={sessionDrawerOpen ? true : undefined}
          role={isMobile ? 'dialog' : 'navigation'}
        >
          <div className={layoutStyles.drawerHeader}>
            <div className={layoutStyles.drawerIdentity}>
              <span>AI</span>
              <div>
                <strong>AI Code Agent</strong>
                <small>{sessions.length} 个会话 · 设备已连接</small>
              </div>
            </div>
            <button
              type="button"
              aria-label="关闭会话列表"
              onClick={() => setSessionDrawerOpen(false)}
            >
              <X aria-hidden="true" />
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
          <div className={layoutStyles.drawerFooter}>会话仅保存在当前设备</div>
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
                type="button"
                aria-label="打开会话列表"
                aria-expanded={sessionDrawerOpen}
                onClick={() => setSessionDrawerOpen(true)}
              >
                <Menu aria-hidden="true" />
              </button>
              <div>
                <strong>{selectedSession?.title || '新会话'}</strong>
                <span>AI Code Agent · {streaming ? '运行中' : '已连接'}</span>
              </div>
              <span aria-hidden="true" />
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
