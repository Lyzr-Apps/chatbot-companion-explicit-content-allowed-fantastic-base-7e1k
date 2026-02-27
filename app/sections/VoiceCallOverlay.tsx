'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { IoMic, IoMicOff, IoClose } from 'react-icons/io5'
import { RiRobot2Fill } from 'react-icons/ri'
import { HiSparkles } from 'react-icons/hi2'

const AGENT_ID = '69a16780e64a6ab5efd55c45'
const VOICE_API = 'https://voice-sip.studio.lyzr.ai/session/start'

interface TranscriptEntry {
  id: string
  role: 'user' | 'ai'
  text: string
  timestamp: number
}

interface VoiceCallOverlayProps {
  companionName: string
  onEndCall: (duration: number) => void
  isVisible: boolean
}

export default function VoiceCallOverlay({
  companionName,
  onEndCall,
  isVisible,
}: VoiceCallOverlayProps) {
  const [callState, setCallState] = useState<'connecting' | 'connected' | 'error'>('connecting')
  const [isMuted, setIsMuted] = useState(false)
  const [callDuration, setCallDuration] = useState(0)
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([])
  const [isThinking, setIsThinking] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const wsRef = useRef<WebSocket | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const playbackCtxRef = useRef<AudioContext | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const nextPlayTimeRef = useRef(0)
  const isMutedRef = useRef(false)
  const transcriptScrollRef = useRef<HTMLDivElement>(null)
  const sampleRateRef = useRef(24000)

  useEffect(() => {
    isMutedRef.current = isMuted
  }, [isMuted])

  useEffect(() => {
    if (transcriptScrollRef.current) {
      transcriptScrollRef.current.scrollTop = transcriptScrollRef.current.scrollHeight
    }
  }, [transcripts])

  const startCall = useCallback(async () => {
    try {
      setCallState('connecting')
      setErrorMsg('')

      const res = await fetch(VOICE_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: AGENT_ID }),
      })

      if (!res.ok) {
        throw new Error(`Session start failed: ${res.status}`)
      }

      const data = await res.json()
      const wsUrl = data?.wsUrl
      const sampleRate = data?.audioConfig?.sampleRate || 24000
      sampleRateRef.current = sampleRate

      if (!wsUrl) {
        throw new Error('No WebSocket URL received')
      }

      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = async () => {
        try {
          const audioContext = new AudioContext({ sampleRate })
          audioCtxRef.current = audioContext

          const playbackCtx = new AudioContext({ sampleRate })
          playbackCtxRef.current = playbackCtx

          const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
          streamRef.current = stream

          const source = audioContext.createMediaStreamSource(stream)
          const processor = audioContext.createScriptProcessor(4096, 1, 1)
          processorRef.current = processor

          const silentGain = audioContext.createGain()
          silentGain.gain.value = 0
          silentGain.connect(audioContext.destination)
          source.connect(processor)
          processor.connect(silentGain)

          processor.onaudioprocess = (e) => {
            if (isMutedRef.current) return
            if (ws.readyState !== WebSocket.OPEN) return

            const float32 = e.inputBuffer.getChannelData(0)
            const int16 = new Int16Array(float32.length)
            for (let i = 0; i < float32.length; i++) {
              int16[i] = Math.max(-32768, Math.min(32767, Math.floor(float32[i] * 32768)))
            }
            const bytes = new Uint8Array(int16.buffer)
            let binary = ''
            for (let i = 0; i < bytes.length; i++) {
              binary += String.fromCharCode(bytes[i])
            }
            const base64 = btoa(binary)

            ws.send(JSON.stringify({
              type: 'audio',
              audio: base64,
              sampleRate,
            }))
          }

          setCallState('connected')
          setCallDuration(0)
          nextPlayTimeRef.current = 0

          timerRef.current = setInterval(() => {
            setCallDuration(prev => prev + 1)
          }, 1000)
        } catch (micErr) {
          setCallState('error')
          setErrorMsg('Microphone access denied. Please allow microphone access.')
        }
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)

          if (msg.type === 'audio' && msg.audio) {
            setIsThinking(false)
            const playbackCtx = playbackCtxRef.current
            if (!playbackCtx) return

            const raw = atob(msg.audio)
            const bytes = new Uint8Array(raw.length)
            for (let i = 0; i < raw.length; i++) {
              bytes[i] = raw.charCodeAt(i)
            }
            const int16 = new Int16Array(bytes.buffer)
            const float32 = new Float32Array(int16.length)
            for (let i = 0; i < int16.length; i++) {
              float32[i] = int16[i] / 32768
            }

            const buffer = playbackCtx.createBuffer(1, float32.length, sampleRateRef.current)
            buffer.getChannelData(0).set(float32)
            const sourceNode = playbackCtx.createBufferSource()
            sourceNode.buffer = buffer
            sourceNode.connect(playbackCtx.destination)

            const now = playbackCtx.currentTime
            const startTime = Math.max(now, nextPlayTimeRef.current)
            sourceNode.start(startTime)
            nextPlayTimeRef.current = startTime + buffer.duration
          } else if (msg.type === 'transcript') {
            const entry: TranscriptEntry = {
              id: crypto.randomUUID(),
              role: msg.role === 'user' ? 'user' : 'ai',
              text: msg.text || msg.transcript || '',
              timestamp: Date.now(),
            }
            if (entry.text) {
              setTranscripts(prev => [...prev, entry])
            }
            setIsThinking(false)
          } else if (msg.type === 'thinking') {
            setIsThinking(true)
          } else if (msg.type === 'clear') {
            nextPlayTimeRef.current = 0
          } else if (msg.type === 'error') {
            setErrorMsg(msg.message || 'Voice error occurred')
          }
        } catch {
          // Ignore parse errors on non-JSON messages
        }
      }

      ws.onerror = () => {
        setCallState('error')
        setErrorMsg('Connection error. Please try again.')
      }

      ws.onclose = () => {
        // Call ended from server side
      }
    } catch (err) {
      setCallState('error')
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start call')
    }
  }, [])

  const endCall = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }

    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }

    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }

    if (playbackCtxRef.current) {
      playbackCtxRef.current.close().catch(() => {})
      playbackCtxRef.current = null
    }

    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }

    nextPlayTimeRef.current = 0
    const dur = callDuration
    setCallDuration(0)
    setTranscripts([])
    setCallState('connecting')
    setIsThinking(false)
    setIsMuted(false)
    setErrorMsg('')
    onEndCall(dur)
  }, [callDuration, onEndCall])

  useEffect(() => {
    if (isVisible) {
      startCall()
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (processorRef.current) processorRef.current.disconnect()
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
      if (audioCtxRef.current) audioCtxRef.current.close().catch(() => {})
      if (playbackCtxRef.current) playbackCtxRef.current.close().catch(() => {})
      if (wsRef.current) wsRef.current.close()
    }
  }, [isVisible, startCall])

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  if (!isVisible) return null

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-[hsl(260,35%,8%)] via-[hsl(280,30%,10%)] to-[hsl(240,25%,8%)]">
      {/* Top area */}
      <div className="flex-1 flex flex-col items-center justify-center relative">
        {/* Animated rings behind avatar */}
        <div className="relative">
          <div className="absolute inset-0 w-40 h-40 -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2 rounded-full border border-cyan-500/20 animate-ping" />
          <div className="absolute inset-0 w-48 h-48 -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2 rounded-full border border-cyan-500/10 animate-pulse" />
          <div className="w-32 h-32 rounded-full bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center shadow-2xl shadow-cyan-500/30 relative z-10">
            <RiRobot2Fill className="w-16 h-16 text-white" />
          </div>
        </div>

        <h2 className="text-xl font-semibold text-foreground mt-6">{companionName}</h2>

        {callState === 'connecting' && (
          <p className="text-sm text-muted-foreground mt-1 animate-pulse">Connecting...</p>
        )}
        {callState === 'connected' && (
          <p className="text-2xl font-mono text-primary mt-2 tracking-wider">
            {formatDuration(callDuration)}
          </p>
        )}
        {callState === 'error' && (
          <p className="text-sm text-destructive mt-2 max-w-[280px] text-center">{errorMsg}</p>
        )}

        {isThinking && callState === 'connected' && (
          <div className="flex items-center gap-2 mt-3">
            <HiSparkles className="w-4 h-4 text-primary animate-pulse" />
            <span className="text-xs text-muted-foreground">Thinking...</span>
          </div>
        )}
      </div>

      {/* Transcript area */}
      {transcripts.length > 0 && (
        <div className="mx-4 mb-4 max-h-[200px] overflow-hidden rounded-lg bg-card/40 backdrop-blur-[12px] border border-border/30">
          <div ref={transcriptScrollRef} className="overflow-y-auto max-h-[200px] p-3 space-y-2">
            {transcripts.map((t) => (
              <div
                key={t.id}
                className={cn(
                  'text-xs px-2 py-1 rounded',
                  t.role === 'user'
                    ? 'text-secondary-foreground bg-secondary/10 text-right ml-8'
                    : 'text-foreground bg-primary/5 mr-8'
                )}
              >
                <span className="font-medium text-muted-foreground">
                  {t.role === 'user' ? 'You' : companionName}:
                </span>{' '}
                {t.text}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center justify-center gap-6 pb-12 pt-4">
        <Button
          variant="outline"
          size="icon"
          className={cn(
            'h-14 w-14 rounded-full border-2 transition-all',
            isMuted
              ? 'bg-destructive/20 border-destructive/50 text-destructive'
              : 'bg-card/60 border-border/50 text-foreground hover:bg-primary/10 hover:border-primary/50'
          )}
          onClick={() => setIsMuted(prev => !prev)}
          disabled={callState !== 'connected'}
        >
          {isMuted ? <IoMicOff className="w-6 h-6" /> : <IoMic className="w-6 h-6" />}
        </Button>

        <Button
          size="icon"
          className="h-16 w-16 rounded-full bg-destructive hover:bg-destructive/80 text-destructive-foreground shadow-lg shadow-red-500/30"
          onClick={endCall}
        >
          <IoClose className="w-8 h-8" />
        </Button>
      </div>
    </div>
  )
}
