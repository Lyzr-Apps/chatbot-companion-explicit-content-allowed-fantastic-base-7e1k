'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { IoSend, IoCall, IoVideocam } from 'react-icons/io5'
import { RiRobot2Fill } from 'react-icons/ri'
import { BsThreeDots } from 'react-icons/bs'
import { HiSparkles } from 'react-icons/hi2'

const AGENT_ID = '69a16780e64a6ab5efd55c45'

interface ChatMessage {
  id: string
  role: 'user' | 'ai'
  text: string
  mood?: string
  suggestedTopics?: string[]
  timestamp: number
}

interface ChatScreenProps {
  companionName: string
  userId: string
  sessionId: string
  onStartVoiceCall: () => void
  onStartVideoCall: () => void
}

export default function ChatScreen({
  companionName,
  userId,
  sessionId,
  onStartVoiceCall,
  onStartVideoCall,
}: ChatScreenProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isTyping])

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim()) return

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      text: text.trim(),
      timestamp: Date.now(),
    }
    setMessages(prev => [...prev, userMsg])
    setInputValue('')
    setIsTyping(true)

    try {
      const result = await callAIAgent(text.trim(), AGENT_ID, {
        user_id: userId,
        session_id: sessionId,
      })

      if (result.success) {
        const agentMessage =
          result?.response?.result?.message ||
          result?.response?.message ||
          'I received your message.'
        const mood = result?.response?.result?.mood || 'neutral'
        const topics = Array.isArray(result?.response?.result?.suggested_topics)
          ? result.response.result.suggested_topics
          : []

        const aiMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'ai',
          text: agentMessage,
          mood,
          suggestedTopics: topics,
          timestamp: Date.now(),
        }
        setMessages(prev => [...prev, aiMsg])
      } else {
        const errorMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'ai',
          text: result?.error || 'Sorry, I could not process that. Please try again.',
          mood: 'apologetic',
          timestamp: Date.now(),
        }
        setMessages(prev => [...prev, errorMsg])
      }
    } catch {
      const errorMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'ai',
        text: 'Connection error. Please check your connection and try again.',
        mood: 'concerned',
        timestamp: Date.now(),
      }
      setMessages(prev => [...prev, errorMsg])
    } finally {
      setIsTyping(false)
    }
  }, [userId, sessionId])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(inputValue)
    }
  }

  const handleTopicClick = (topic: string) => {
    sendMessage(topic)
  }

  const formatTime = (ts: number) => {
    const d = new Date(ts)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  const getMoodColor = (mood?: string) => {
    switch (mood?.toLowerCase()) {
      case 'happy':
      case 'excited':
      case 'joyful':
        return 'bg-green-500/20 text-green-400 border-green-500/30'
      case 'flirty':
      case 'playful':
        return 'bg-pink-500/20 text-pink-400 border-pink-500/30'
      case 'intellectual':
      case 'thoughtful':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
      case 'concerned':
      case 'apologetic':
        return 'bg-amber-500/20 text-amber-400 border-amber-500/30'
      default:
        return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Chat Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 bg-card/60 backdrop-blur-[12px]">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <RiRobot2Fill className="w-5 h-5 text-white" />
            </div>
            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-green-400 border-2 border-card" />
          </div>
          <div>
            <h2 className="font-semibold text-sm text-foreground">{companionName}</h2>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <HiSparkles className="w-3 h-3 text-cyan-400" />
              Online
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-foreground hover:text-primary hover:bg-primary/10"
            onClick={onStartVoiceCall}
          >
            <IoCall className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-foreground hover:text-secondary hover:bg-secondary/10"
            onClick={onStartVideoCall}
          >
            <IoVideocam className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Messages Area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
      >
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center gap-4 py-12">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-cyan-500/20 to-purple-600/20 flex items-center justify-center border border-cyan-500/20">
              <RiRobot2Fill className="w-10 h-10 text-cyan-400" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground mb-1">Start a conversation</h3>
              <p className="text-sm text-muted-foreground max-w-[260px]">
                Say hello to {companionName}. You can chat, make voice calls, or video calls.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 justify-center mt-2">
              {['Hello!', 'Tell me something interesting', 'How are you today?'].map(
                (suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => sendMessage(suggestion)}
                    className="px-3 py-1.5 text-xs rounded-full border border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10 transition-colors"
                  >
                    {suggestion}
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              'flex',
              msg.role === 'user' ? 'justify-end' : 'justify-start'
            )}
          >
            <div
              className={cn(
                'max-w-[80%] rounded-lg px-3.5 py-2.5 text-sm',
                msg.role === 'user'
                  ? 'bg-secondary/20 text-secondary-foreground border border-secondary/30 rounded-br-sm'
                  : 'bg-card/80 border border-border/50 rounded-bl-sm backdrop-blur-sm'
              )}
            >
              <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>
              <div className="flex items-center justify-between mt-1.5 gap-2">
                <span className="text-[10px] text-muted-foreground">
                  {formatTime(msg.timestamp)}
                </span>
                {msg.mood && msg.role === 'ai' && (
                  <Badge
                    variant="outline"
                    className={cn('text-[10px] px-1.5 py-0 h-4', getMoodColor(msg.mood))}
                  >
                    {msg.mood}
                  </Badge>
                )}
              </div>
              {Array.isArray(msg.suggestedTopics) && msg.suggestedTopics.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-border/30">
                  {msg.suggestedTopics.map((topic, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleTopicClick(topic)}
                      className="px-2 py-0.5 text-[10px] rounded-full border border-primary/30 text-primary hover:bg-primary/10 transition-colors"
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-card/80 border border-border/50 rounded-lg rounded-bl-sm px-4 py-3 backdrop-blur-sm">
              <div className="flex items-center gap-1.5">
                <BsThreeDots className="w-5 h-5 text-primary animate-pulse" />
                <span className="text-xs text-muted-foreground">
                  {companionName} is typing
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="px-4 py-3 border-t border-border/50 bg-card/40 backdrop-blur-[12px]">
        <div className="flex items-center gap-2">
          <Input
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Message ${companionName}...`}
            className="flex-1 bg-input/60 border-border/40 text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:ring-1 focus:ring-primary/30"
            disabled={isTyping}
          />
          <Button
            size="icon"
            onClick={() => sendMessage(inputValue)}
            disabled={!inputValue.trim() || isTyping}
            className="h-9 w-9 bg-primary text-primary-foreground hover:bg-primary/80 shadow-md shadow-cyan-500/20 disabled:opacity-40"
          >
            <IoSend className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
