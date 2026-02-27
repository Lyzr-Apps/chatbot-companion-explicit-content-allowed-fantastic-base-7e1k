'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { IoMic, IoMicOff, IoVideocam, IoClose } from 'react-icons/io5'
import { RiRobot2Fill } from 'react-icons/ri'
import { HiSparkles } from 'react-icons/hi2'

const AGENT_ID = '69a16780e64a6ab5efd55c45'
const VOICE_API = 'https://voice-sip.studio.lyzr.ai/session/start'

interface TranscriptEntry {
  id: string
  role: 'user' | 'ai'
  text: string
}

interface VideoCallOverlayProps {
  companionName: string
  onEndCall: (duration: number) => void
  isVisible: boolean
}

export default function VideoCallOverlay({
  companionName,
  onEndCall,
  isVisible,
}: VideoCallOverlayProps) {
  const [callState, setCallState] = useState<'connecting' | 'connected' | 'error'>('connecting')
  const [isMuted, setIsMuted] = useState(false)
  const [isCameraOff, setIsCameraOff] = useState(false)
  const [callDuration, setCallDuration] = useState(0)
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([])
  const [isThinking, setIsThinking] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [avatarPhase, setAvatarPhase] = useState(0)

  const wsRef = useRef<WebSocket | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const playbackCtxRef = useRef<AudioContext | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const audioStreamRef = useRef<MediaStream | null>(null)
  const videoStreamRef = useRef<MediaStream | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const animTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const nextPlayTimeRef = useRef(0)
  const isMutedRef = useRef(false)
  const sampleRateRef = useRef(24000)

  useEffect(() => {
    isMutedRef.current = isMuted
  }, [isMuted])

  useEffect(() => {
    if (isVisible) {
      animTimerRef.current = setInterval(() => {
        setAvatarPhase(prev => (prev + 1) % 360)
      }, 50)
    }
    return () => {
      if (animTimerRef.current) clearInterval(animTimerRef.current)
    }
  }, [isVisible])

  const startCamera = useCallback(async () => {
    try {
      const vStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 320, height: 240 },
      })
      videoStreamRef.current = vStream
      if (videoRef.current) {
        videoRef.current.srcObject = vStream
      }
    } catch {
      // Camera not available, continue without
    }
  }, [])

  const startCall = useCallback(async () => {
    try {
      setCallState('connecting')
      setErrorMsg('')

      await startCamera()

      const res = await fetch(VOICE_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: AGENT_ID }),
      })

      if (!res.ok) throw new Error(`Session start failed: ${res.status}`)

      const data = await res.json()
      const wsUrl = data?.wsUrl
      const sampleRate = data?.audioConfig?.sampleRate || 24000
      sampleRateRef.current = sampleRate

      if (!wsUrl) throw new Error('No WebSocket URL received')

      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = async () => {
        try {
          const audioContext = new AudioContext({ sampleRate })
          audioCtxRef.current = audioContext

          const playbackCtx = new AudioContext({ sampleRate })
          playbackCtxRef.current = playbackCtx

          const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
          audioStreamRef.current = stream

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
            ws.send(JSON.stringify({
              type: 'audio',
              audio: btoa(binary),
              sampleRate,
            }))
          }

          setCallState('connected')
          setCallDuration(0)
          nextPlayTimeRef.current = 0

          timerRef.current = setInterval(() => {
            setCallDuration(prev => prev + 1)
          }, 1000)
        } catch {
          setCallState('error')
          setErrorMsg('Microphone access denied.')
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
            const bytesArr = new Uint8Array(raw.length)
            for (let i = 0; i < raw.length; i++) bytesArr[i] = raw.charCodeAt(i)
            const int16 = new Int16Array(bytesArr.buffer)
            const float32 = new Float32Array(int16.length)
            for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768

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
            }
            if (entry.text) setTranscripts(prev => [...prev.slice(-10), entry])
            setIsThinking(false)
          } else if (msg.type === 'thinking') {
            setIsThinking(true)
          } else if (msg.type === 'clear') {
            nextPlayTimeRef.current = 0
          } else if (msg.type === 'error') {
            setErrorMsg(msg.message || 'Voice error')
          }
        } catch {
          // Ignore
        }
      }

      ws.onerror = () => {
        setCallState('error')
        setErrorMsg('Connection error')
      }
    } catch (err) {
      setCallState('error')
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start call')
    }
  }, [startCamera])

  const endCall = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    if (animTimerRef.current) { clearInterval(animTimerRef.current); animTimerRef.current = null }
    if (processorRef.current) { processorRef.current.disconnect(); processorRef.current = null }
    if (audioStreamRef.current) { audioStreamRef.current.getTracks().forEach(t => t.stop()); audioStreamRef.current = null }
    if (videoStreamRef.current) { videoStreamRef.current.getTracks().forEach(t => t.stop()); videoStreamRef.current = null }
    if (audioCtxRef.current) { audioCtxRef.current.close().catch(() => {}); audioCtxRef.current = null }
    if (playbackCtxRef.current) { playbackCtxRef.current.close().catch(() => {}); playbackCtxRef.current = null }
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null }

    nextPlayTimeRef.current = 0
    const dur = callDuration
    setCallDuration(0)
    setTranscripts([])
    setCallState('connecting')
    setIsThinking(false)
    setIsMuted(false)
    setIsCameraOff(false)
    setErrorMsg('')
    onEndCall(dur)
  }, [callDuration, onEndCall])

  const toggleCamera = useCallback(() => {
    if (videoStreamRef.current) {
      videoStreamRef.current.getVideoTracks().forEach(t => {
        t.enabled = !t.enabled
      })
    }
    setIsCameraOff(prev => !prev)
  }, [])

  useEffect(() => {
    if (isVisible) {
      startCall()
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (animTimerRef.current) clearInterval(animTimerRef.current)
      if (processorRef.current) processorRef.current.disconnect()
      if (audioStreamRef.current) audioStreamRef.current.getTracks().forEach(t => t.stop())
      if (videoStreamRef.current) videoStreamRef.current.getTracks().forEach(t => t.stop())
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

  const glowX = Math.sin(avatarPhase * 0.02) * 20
  const glowY = Math.cos(avatarPhase * 0.03) * 15
  const breathScale = 1 + Math.sin(avatarPhase * 0.04) * 0.03

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-[hsl(260,35%,8%)] via-[hsl(280,30%,10%)] to-[hsl(240,25%,8%)] overflow-hidden">
      {/* AI Avatar area */}
      <div className="flex-1 flex items-center justify-center relative">
        <div
          className="relative"
          style={{ transform: `scale(${breathScale})`, transition: 'transform 0.1s ease' }}
        >
          {/* Ambient glow */}
          <div
            className="absolute w-56 h-56 rounded-full blur-3xl opacity-30"
            style={{
              background: `radial-gradient(circle, hsl(180 100% 50%), hsl(300 80% 50%))`,
              transform: `translate(${glowX}px, ${glowY}px)`,
              left: '-28px',
              top: '-28px',
            }}
          />
          <div className="w-44 h-44 rounded-full bg-gradient-to-br from-cyan-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-2xl shadow-cyan-500/40 relative z-10 border-2 border-white/10">
            <RiRobot2Fill className="w-20 h-20 text-white drop-shadow-lg" />
          </div>
          {isThinking && (
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 z-20">
              <HiSparkles className="w-4 h-4 text-primary animate-pulse" />
              <span className="text-[10px] text-muted-foreground">Thinking...</span>
            </div>
          )}
        </div>

        {/* Duration */}
        <div className="absolute top-6 left-1/2 -translate-x-1/2 text-center">
          <h3 className="text-sm font-medium text-foreground">{companionName}</h3>
          {callState === 'connecting' && (
            <p className="text-xs text-muted-foreground animate-pulse mt-0.5">Connecting...</p>
          )}
          {callState === 'connected' && (
            <p className="text-lg font-mono text-primary mt-0.5">{formatDuration(callDuration)}</p>
          )}
          {callState === 'error' && (
            <p className="text-xs text-destructive mt-0.5">{errorMsg}</p>
          )}
        </div>

        {/* Self camera preview */}
        <div className={cn(
          'absolute top-6 right-4 w-28 h-36 rounded-lg overflow-hidden border-2 border-border/50 bg-card/80 shadow-lg',
          isCameraOff && 'flex items-center justify-center'
        )}>
          {isCameraOff ? (
            <div className="text-center">
              <IoVideocam className="w-6 h-6 text-muted-foreground mx-auto" />
              <p className="text-[10px] text-muted-foreground mt-1">Camera off</p>
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
              style={{ transform: 'scaleX(-1)' }}
            />
          )}
        </div>
      </div>

      {/* Transcript overlay at bottom */}
      {transcripts.length > 0 && (
        <div className="mx-4 mb-3 max-h-[120px] overflow-y-auto rounded-lg bg-black/40 backdrop-blur-md p-2.5 space-y-1.5 border border-white/5">
          {transcripts.map((t) => (
            <p key={t.id} className={cn(
              'text-[11px] leading-tight',
              t.role === 'user' ? 'text-secondary-foreground/80' : 'text-foreground'
            )}>
              <span className="font-medium text-muted-foreground">
                {t.role === 'user' ? 'You' : companionName}:
              </span>{' '}
              {t.text}
            </p>
          ))}
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center justify-center gap-5 pb-10 pt-3">
        <Button
          variant="outline"
          size="icon"
          className={cn(
            'h-13 w-13 rounded-full border-2 transition-all',
            isMuted
              ? 'bg-destructive/20 border-destructive/50 text-destructive'
              : 'bg-card/60 border-border/50 text-foreground hover:bg-primary/10'
          )}
          onClick={() => setIsMuted(prev => !prev)}
          disabled={callState !== 'connected'}
        >
          {isMuted ? <IoMicOff className="w-5 h-5" /> : <IoMic className="w-5 h-5" />}
        </Button>

        <Button
          variant="outline"
          size="icon"
          className={cn(
            'h-13 w-13 rounded-full border-2 transition-all',
            isCameraOff
              ? 'bg-amber-500/20 border-amber-500/50 text-amber-400'
              : 'bg-card/60 border-border/50 text-foreground hover:bg-primary/10'
          )}
          onClick={toggleCamera}
          disabled={callState !== 'connected'}
        >
          <IoVideocam className="w-5 h-5" />
        </Button>

        <Button
          size="icon"
          className="h-14 w-14 rounded-full bg-destructive hover:bg-destructive/80 text-destructive-foreground shadow-lg shadow-red-500/30"
          onClick={endCall}
        >
          <IoClose className="w-7 h-7" />
        </Button>
      </div>
    </div>
  )
}
