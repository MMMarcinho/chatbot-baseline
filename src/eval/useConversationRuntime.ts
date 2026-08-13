import type { IMessageItem } from '@/index';
import { MessageChunkType, MessageItemRole } from '@/index';
import type { IConversationChunkMessage } from '@/utils/msg';
import {
  formatConversationChunkMessages,
  mergeChunkToContent,
} from '@/utils/msg';
import { useEffect, useState } from 'react';
import {
  publishSelectedConversation,
  queryConversation,
  subscribeConversation,
} from './mockConversation';

function applyChunk(
  current: IMessageItem[],
  event: IConversationChunkMessage,
): IMessageItem[] {
  const { chunk } = event;
  if (!chunk?.type || chunk.type === MessageChunkType.Status) return current;

  if (chunk.type === MessageChunkType.ToolResult) {
    const [toolResult] = formatConversationChunkMessages([event]);
    return toolResult ? [...current, toolResult] : current;
  }

  const turnId = event.turnId || event.taskId;
  let assistantIndex = -1;
  for (let index = current.length - 1; index >= 0; index -= 1) {
    const message = current[index];
    if (
      message.turnId === turnId &&
      message.role === MessageItemRole.Assistant
    ) {
      assistantIndex = index;
      break;
    }
  }

  if (assistantIndex < 0) {
    const [assistant] = formatConversationChunkMessages([event]);
    return assistant ? [...current, assistant] : current;
  }

  const next = [...current];
  const assistant = next[assistantIndex];
  next[assistantIndex] = {
    ...assistant,
    content: mergeChunkToContent({ content: assistant.content, chunk }),
  };
  return next;
}

/** 统一负责当前会话的历史加载与增量消息订阅。 */
export function useConversationRuntime(conversationId: string) {
  const [messages, setMessages] = useState<IMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [streaming, setStreaming] = useState(false);
  const [renderedConversationId, setRenderedConversationId] =
    useState(conversationId);

  // 切换会话时同步进入加载态，避免出现「新会话 id + 旧会话消息」的中间帧，
  // 否则消费方会把旧消息当成新会话的首屏内容来定位滚动。
  if (renderedConversationId !== conversationId) {
    setRenderedConversationId(conversationId);
    setMessages([]);
    setLoading(true);
    setStreaming(false);
  }

  useEffect(() => {
    let disposed = false;

    setLoading(true);
    publishSelectedConversation(conversationId);

    queryConversation(conversationId)
      .then((history) => {
        if (disposed) return;
        setMessages(history);
      })
      .finally(() => {
        if (disposed) return;
        setLoading(false);
      });

    const unsubscribe = subscribeConversation(conversationId, (event) => {
      if (event.chunk?.type === MessageChunkType.Status) {
        setStreaming(event.chunk?.status !== 'completed');
      }
      setMessages((current) => applyChunk(current, event));
    });

    // 退订上一会话，避免旧会话的 chunk 继续写入当前会话的消息列表。
    return () => {
      disposed = true;
      unsubscribe();
    };
  }, [conversationId]);

  return {
    loading,
    messages,
    setMessages,
    streaming,
  };
}
