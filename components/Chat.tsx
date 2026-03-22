"use client";

import { useState, useEffect, useRef } from "react";
import { Send, User as UserIcon } from "lucide-react";
import { Socket } from "socket.io-client";

interface Message {
  id: string;
  userId: string;
  userName: string;
  text: string;
  timestamp: Date;
}

interface ChatProps {
  socket: Socket | null;
  projectId: string;
  currentUser: { id: string; email: string };
}

export default function Chat({ socket, projectId, currentUser }: ChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!socket) return;

    const handleMessage = (msg: Message) => {
      setMessages((prev) => [...prev, msg]);
    };

    socket.on("chat_message", handleMessage);
    return () => {
      socket.off("chat_message");
    };
  }, [socket]);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [messages]);

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !socket) return;

    const msg: Message = {
      id: Math.random().toString(36).substr(2, 9),
      userId: currentUser.id,
      userName: currentUser.email.split("@")[0],
      text: input,
      timestamp: new Date(),
    };

    socket.emit("send_chat", { projectId, message: msg });
    setMessages((prev) => [...prev, msg]);
    setInput("");
  };

  return (
    <div className="flex flex-col h-full bg-[#050505] border-l border-border w-80">
      <div className="p-4 border-b border-border flex items-center justify-between bg-[#0a0a0a]">
        <h3 className="text-xs font-bold uppercase tracking-widest text-foreground/50">Project Chat</h3>
      </div>
      
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide"
      >
        {messages.map((msg) => (
          <div key={msg.id} className={`flex flex-col ${msg.userId === currentUser.id ? 'items-end' : 'items-start'}`}>
            <span className="text-[10px] text-foreground/40 mb-1 px-1">{msg.userName}</span>
            <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm shadow-sm ${
              msg.userId === currentUser.id 
                ? 'bg-primary text-white rounded-tr-none' 
                : 'bg-surface-hover text-foreground/90 rounded-tl-none border border-border'
            }`}>
              {msg.text}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={sendMessage} className="p-4 border-t border-border bg-[#0a0a0a]">
        <div className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a message..."
            className="w-full bg-[#1a1a1a] border border-border rounded-full py-2 pl-4 pr-10 text-sm focus:outline-none focus:border-primary transition-colors"
          />
          <button 
            type="submit"
            className="absolute right-1 top-1 p-1.5 bg-primary text-white rounded-full hover:bg-primary-hover transition-colors"
          >
            <Send size={14} />
          </button>
        </div>
      </form>
    </div>
  );
}
