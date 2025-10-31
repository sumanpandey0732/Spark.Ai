import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Chat } from "@google/genai";
import { createChat } from '../services/geminiService';
import { ChatMessage, MessageAuthor } from '../types';
import { SendIcon } from './icons/SendIcon';
import { ProIcon } from './icons/ProIcon';
import { ChatIcon } from './icons/ChatIcon';

interface ChatViewProps {
  model: string;
  title: string;
  subtitle: string;
  useStreaming: boolean;
  systemInstruction?: string;
}

const ChatView: React.FC<ChatViewProps> = ({ model, title, subtitle, useStreaming, systemInstruction }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chatInstanceRef = useRef<Chat | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatInstanceRef.current = createChat(model, systemInstruction);
    setMessages([]);
  }, [model, systemInstruction]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = useCallback(async (message: string) => {
    if (!message.trim() || isLoading) return;

    setError(null);
    setIsLoading(true);
    const userMessage: ChatMessage = { author: MessageAuthor.USER, text: message };
    setMessages(prev => [...prev, userMessage]);
    
    try {
      if (!chatInstanceRef.current) throw new Error("Chat not initialized");

      if (useStreaming) {
        setMessages(prev => [...prev, { author: MessageAuthor.BOT, text: "" }]);
        const stream = await chatInstanceRef.current.sendMessageStream({ message });
        for await (const chunk of stream) {
            setMessages(prev => {
                const newMessages = [...prev];
                const lastMessage = newMessages[newMessages.length - 1];
                if (lastMessage.author === MessageAuthor.BOT) {
                    lastMessage.text += chunk.text;
                }
                return newMessages;
            });
        }
      } else {
        const response = await chatInstanceRef.current.sendMessage({ message });
        const botMessage: ChatMessage = { author: MessageAuthor.BOT, text: response.text };
        setMessages(prev => [...prev, botMessage]);
      }

    } catch (e) {
      const errorMsg = e instanceof Error ? e.message : 'An unknown error occurred.';
      setError(errorMsg);
      setMessages(prev => prev.slice(0, -1)); // Remove user message on error
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, useStreaming]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(input);
    setInput('');
  };
  
  return (
    <div className="flex flex-col h-full bg-gray-800/50">
      <header className="py-4 pr-4 pl-16 md:p-4 border-b border-gray-700/50 backdrop-blur-sm bg-gray-900/30">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-gray-400">{subtitle}</p>
      </header>

      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
        {messages.map((msg, index) => (
          <div key={index} className={`flex items-start gap-3 ${msg.author === MessageAuthor.USER ? 'justify-end' : ''}`}>
            {msg.author === MessageAuthor.BOT && (
              <div className="w-8 h-8 flex-shrink-0 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                {model.includes('pro') ? <ProIcon className="w-5 h-5"/> : <ChatIcon className="w-5 h-5"/>}
              </div>
            )}
            <div className={`max-w-xl p-3 rounded-2xl shadow-md ${msg.author === MessageAuthor.USER 
              ? 'bg-indigo-600 rounded-br-none' 
              : 'bg-gray-700 rounded-bl-none'
            }`}>
              <p className="text-white whitespace-pre-wrap">{msg.text}</p>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
        {isLoading && messages[messages.length-1]?.author === MessageAuthor.USER && (
            <div className="flex items-start gap-3">
                 <div className="w-8 h-8 flex-shrink-0 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                    {model.includes('pro') ? <ProIcon className="w-5 h-5"/> : <ChatIcon className="w-5 h-5"/>}
                 </div>
                 <div className="max-w-xl p-3 rounded-2xl bg-gray-700 rounded-bl-none flex items-center space-x-2">
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-pulse delay-75"></span>
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-pulse delay-150"></span>
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-pulse delay-300"></span>
                 </div>
            </div>
        )}
      </div>

      <div className="p-4 md:p-6 border-t border-gray-700/50 bg-gray-900/30">
        {error && <p className="text-red-400 text-sm mb-2 text-center">{error}</p>}
        <form onSubmit={handleSubmit} className="flex items-center bg-gray-700/50 rounded-lg p-1">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask me anything..."
            className="flex-1 bg-transparent px-4 py-2 text-white placeholder-gray-400 focus:outline-none"
            disabled={isLoading}
          />
          <button type="submit" disabled={isLoading || !input.trim()} className="p-2 rounded-md text-white bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors">
            <SendIcon className="w-6 h-6" />
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatView;