import React, { useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { Loader2, Send, Trash2 } from 'lucide-react';
import { db, isFirebaseConfigured } from '../firebase';
import type { AppUser, ChatMessage } from '../types/app';

interface ChatScreenProps {
  user: AppUser | null;
}

const LOCAL_CHAT_KEY = 'viper_local_chat_v2';

const DEFAULT_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome-1',
    text: 'Welcome to Viper Chat. Messages sync to Firestore once VITE_FIREBASE_* keys are configured.',
    uid: 'system',
    displayName: 'System',
    photoURL: null,
    createdAt: Date.now() - 120000,
  },
];

function loadLocalMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(LOCAL_CHAT_KEY);
    if (!raw) return DEFAULT_MESSAGES;
    const parsed = JSON.parse(raw) as ChatMessage[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_MESSAGES;
  } catch {
    return DEFAULT_MESSAGES;
  }
}

const MessageAvatar: React.FC<{ displayName: string; photoURL: string | null }> = ({
  displayName,
  photoURL,
}) => {
  const [failed, setFailed] = useState(false);
  const initials = displayName.slice(0, 2).toUpperCase();

  if (photoURL && !failed) {
    return (
      <img
        src={photoURL}
        alt={displayName}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-7 h-7 rounded-full object-cover border border-slate-700 shrink-0"
      />
    );
  }

  return (
    <div className="w-7 h-7 rounded-full bg-[#1C2533] border border-slate-700 flex items-center justify-center text-[10px] font-semibold text-slate-300 shrink-0">
      {initials}
    </div>
  );
};

export const ChatScreen: React.FC<ChatScreenProps> = ({ user }) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    isFirebaseConfigured ? [] : loadLocalMessages()
  );
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const messagesRef = collection(db, 'messages');
    const q = query(messagesRef, orderBy('createdAt', 'asc'), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: ChatMessage[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const ts =
            data.createdAt && typeof data.createdAt.toMillis === 'function'
              ? data.createdAt.toMillis()
              : null;
          return {
            id: docSnap.id,
            text: typeof data.text === 'string' ? data.text : '',
            uid: typeof data.uid === 'string' ? data.uid : 'unknown',
            displayName: typeof data.displayName === 'string' ? data.displayName : 'Player',
            photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
            createdAt: ts,
          };
        });
        setMessages(next);
        setLoading(false);
      },
      (err) => {
        setErrorMsg(err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setErrorMsg(null);

    const displayName = user?.displayName || user?.email?.split('@')[0] || 'Player';
    const uid = user?.uid || 'local-player';
    const photoURL = user?.photoURL || null;

    if (!isFirebaseConfigured || !db) {
      const nextMsg: ChatMessage = {
        id: `local-${Date.now()}`,
        text,
        uid,
        displayName,
        photoURL,
        createdAt: Date.now(),
      };
      const updated = [...messages, nextMsg];
      setMessages(updated);
      try {
        localStorage.setItem(LOCAL_CHAT_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage quota errors
      }
      setDraft('');
      return;
    }

    setSending(true);
    try {
      await addDoc(collection(db, 'messages'), {
        text,
        uid,
        displayName,
        photoURL,
        createdAt: serverTimestamp(),
      });
      setDraft('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleClearLocal = () => {
    setMessages(DEFAULT_MESSAGES);
    try {
      localStorage.removeItem(LOCAL_CHAT_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const currentUid = user?.uid || 'local-player';

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col h-[calc(100dvh-148px)] md:h-[calc(100dvh-136px)] min-h-[420px] rounded-2xl bg-[#131922] border border-slate-800 overflow-hidden">
      {/* Chat Header */}
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
        <div>
          <h2 className="font-display text-base font-semibold text-white">Room Chat</h2>
          <p className="text-xs text-slate-400">
            {isFirebaseConfigured
              ? 'Firestore live channel · messages collection'
              : 'Local preview channel · stored on device'}
          </p>
        </div>

        {!isFirebaseConfigured && (
          <button
            type="button"
            onClick={handleClearLocal}
            aria-label="Reset local chat"
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-[#1C2533] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            Clear
          </button>
        )}
      </div>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3.5">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2.5 text-sm text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
            <span>Loading messages...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-500 text-center px-6">
            No messages yet. Send the first message below.
          </div>
        ) : (
          messages.map((msg) => {
            const isSelf = msg.uid === currentUid;
            const timeLabel = msg.createdAt
              ? new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Sending...';

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 max-w-[85%] ${
                  isSelf ? 'self-end flex-row-reverse' : 'self-start flex-row'
                }`}
              >
                <MessageAvatar displayName={msg.displayName} photoURL={msg.photoURL} />
                <div className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-1 px-1">
                    <span>{msg.displayName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{timeLabel}</span>
                  </div>
                  <div
                    className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                      isSelf
                        ? 'bg-emerald-500 text-slate-950 font-medium rounded-br-sm'
                        : 'bg-[#1C2533] text-slate-100 border border-slate-700/60 rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {errorMsg && (
        <div className="px-4 py-2 bg-rose-500/10 border-t border-rose-500/20 text-xs text-rose-400">
          {errorMsg}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="p-3 border-t border-slate-800 bg-[#0F151E] flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a message..."
          aria-label="Chat message"
          className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#131922] border border-slate-800 focus:border-emerald-500 focus:outline-none text-sm text-white placeholder:text-slate-500 transition-colors"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label="Send message"
          className="min-h-[46px] min-w-[46px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 transition-all shrink-0"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
};
