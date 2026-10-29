'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, AlertCircle, Sparkles, RefreshCw } from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
}

const QUICK_PROMPTS = [
  'كيف أتعامل مع ثبات الوزن العنيد؟',
  'ما أفضل وجبة خفيفة تقلل مقاومة الإنسولين؟',
  'اشرح لي كيف تؤثر نسبة الخصر للطول على دهون البطن؟',
  'هل يمكن تبديل مصادر البروتين في وجبة الغداء؟',
];

let messageCounter = 0;
function createMessageId(prefix: string): string {
  messageCounter += 1;
  return `${prefix}-${messageCounter}`;
}

function getFormattedTime(): string {
  return new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
}

export function AiConsultationChat({ userName }: { userName: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'ai',
      text: `أهلاً بكِ ${userName} 👋 أنا المساعد الذكي الإكلينيكي لنيوتري شيفت. ملفك الطبي وعلاماتك الحيوية محدثة أمامي، كيف يمكنني مساعدتك اليوم في خطتك الغذائية أو استفساراتك الصحية؟`,
      timestamp: getFormattedTime(),
    },
  ]);

  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isStreaming]);

  const handleSend = async (customPrompt?: string) => {
    const textToSend = (customPrompt || input).trim();
    if (!textToSend || isStreaming) return;

    setQuotaError(null);
    setInput('');

    const userMsgId = createMessageId('msg');
    const userMessage: ChatMessage = {
      id: userMsgId,
      sender: 'user',
      text: textToSend,
      timestamp: getFormattedTime(),
    };

    const aiMsgId = createMessageId('ai');
    const initialAiMessage: ChatMessage = {
      id: aiMsgId,
      sender: 'ai',
      text: '',
      timestamp: getFormattedTime(),
    };

    setMessages((prev) => [...prev, userMessage, initialAiMessage]);
    setIsStreaming(true);

    try {
      const response = await fetch('/api/ai/consult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: textToSend }),
      });

      if (!response.ok) {
        const errorJson = await response.json();
        if (response.status === 429) {
          setQuotaError(errorJson.error || 'تم استنفاد رصيد الاستشارات اليومي.');
        } else {
          setQuotaError(errorJson.error || 'حدث خطأ أثناء الاتصال بالخادم.');
        }
        // Remove empty placeholder message
        setMessages((prev) => prev.filter((m) => m.id !== aiMsgId));
        setIsStreaming(false);
        return;
      }

      if (!response.body) {
        throw new Error('Response body missing');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      const textChunks: string[] = [];

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunkStr = decoder.decode(value, { stream: true });
        const lines = chunkStr.split('\n\n');

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const dataContent = line.slice(6).trim();

          if (dataContent === '[DONE]') {
            break;
          }

          try {
            const parsed = JSON.parse(dataContent);
            if (parsed.text) {
              textChunks.push(parsed.text);
              const fullResponseText = textChunks.join('');
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === aiMsgId ? { ...msg, text: fullResponseText } : msg
                )
              );
            }
            if (parsed.error) {
              setQuotaError(parsed.error);
            }
          } catch {
            // Ignore partial JSON chunks
          }
        }
      }
    } catch (err) {
      console.error('[Chat Stream Failure]:', err);
      setQuotaError('عذراً، حدث انقطاع أثناء استلام الرد. يرجى إعادة المحاولة.');
      setMessages((prev) => prev.filter((m) => m.id !== aiMsgId));
    } finally {
      setIsStreaming(false);
    }
  };

  return (
    <div className="bento-card bg-[#121A15] border border-forest rounded-3xl overflow-hidden flex flex-col h-[650px] shadow-2xl">
      {/* Alert banner if quota exhausted */}
      {quotaError && (
        <div className="bg-ochre/15 border-b border-ochre/30 p-3.5 px-6 flex items-center gap-3 text-ochre text-xs font-cairo">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{quotaError}</span>
        </div>
      )}

      {/* Messages Canvas */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start gap-3 ${
              msg.sender === 'user' ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 text-xs font-bold ${
                msg.sender === 'user'
                  ? 'bg-forest text-sand-50 border border-forest-hover'
                  : 'bg-ochre/15 text-ochre border border-ochre/30'
              }`}
            >
              {msg.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>

            <div
              className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 text-xs font-cairo leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-forest text-sand-50 border border-forest-hover rounded-tr-none'
                  : 'bg-black/30 text-sand-100 border border-forest/50 rounded-tl-none whitespace-pre-wrap'
              }`}
            >
              {msg.text || (isStreaming && msg.sender === 'ai' ? (
                <span className="inline-flex items-center gap-1.5 text-sand-200/60 font-mono">
                  <RefreshCw className="w-3 h-3 animate-spin text-ochre" />
                  جاري التفكير وصياغة التوجيه الإكلينيكي...
                </span>
              ) : null)}
              <div className="text-[10px] text-sand-200/40 mt-2 font-mono text-left">
                {msg.timestamp}
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Quick Chips */}
      <div className="px-4 py-2 border-t border-forest/40 flex items-center gap-2 overflow-x-auto scrollbar-none">
        <span className="text-[11px] font-bold text-ochre shrink-0 flex items-center gap-1">
          <Sparkles className="w-3 h-3" />
          اقتراحات:
        </span>
        {QUICK_PROMPTS.map((prompt, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSend(prompt)}
            disabled={isStreaming}
            className="text-[11px] text-sand-200/80 bg-forest/40 hover:bg-forest border border-forest-hover px-3 py-1 rounded-full whitespace-nowrap transition-colors disabled:opacity-50 cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <div className="p-4 bg-black/40 border-t border-forest">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="اكتب استفسارك التغذوي هنا (مثال: هل الشوفان مناسب لمقاومة الإنسولين؟)..."
            disabled={isStreaming}
            className="flex-1 bg-forest/30 border border-forest hover:border-ochre/40 focus:border-ochre text-sand-50 placeholder:text-sand-200/40 text-xs rounded-2xl px-4 py-3.5 outline-none transition-colors disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!input.trim() || isStreaming}
            className="px-5 py-3.5 rounded-2xl bento-ochre-gradient text-forest-deep font-cairo font-black text-xs shadow-md hover:opacity-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {isStreaming ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>إرسال</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
