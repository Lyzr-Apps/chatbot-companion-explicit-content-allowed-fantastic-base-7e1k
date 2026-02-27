'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  IoChatbubble,
  IoCall,
  IoSettings,
  IoShield,
  IoVideocam,
} from 'react-icons/io5'
import { RiRobot2Fill } from 'react-icons/ri'
import { HiPhone, HiVideoCamera } from 'react-icons/hi2'

import ChatScreen from './sections/ChatScreen'
import VoiceCallOverlay from './sections/VoiceCallOverlay'
import VideoCallOverlay from './sections/VideoCallOverlay'
import SettingsScreen from './sections/SettingsScreen'

// ── ErrorBoundary ──────────────────────────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ── Types ──────────────────────────────────────────────────────────────────────
interface CompanionSettings {
  name: string
  personality: string
  explicitContent: boolean
  contentWarnings: boolean
}

interface CallRecord {
  id: string
  type: 'voice' | 'video'
  duration: number
  timestamp: number
}

type ActiveTab = 'chat' | 'calls' | 'settings'

const DEFAULT_SETTINGS: CompanionSettings = {
  name: 'Nova',
  personality: 'friendly',
  explicitContent: false,
  contentWarnings: true,
}

const STORAGE_KEYS = {
  verified: 'ai_companion_verified',
  settings: 'ai_companion_settings',
  callHistory: 'ai_companion_calls',
  userId: 'ai_companion_user_id',
  sessionId: 'ai_companion_session_id',
}

// ── Sample Data ────────────────────────────────────────────────────────────────
const SAMPLE_CALLS: CallRecord[] = [
  { id: 's1', type: 'voice', duration: 342, timestamp: Date.now() - 3600000 },
  { id: 's2', type: 'video', duration: 185, timestamp: Date.now() - 7200000 },
  { id: 's3', type: 'voice', duration: 567, timestamp: Date.now() - 86400000 },
  { id: 's4', type: 'video', duration: 120, timestamp: Date.now() - 172800000 },
  { id: 's5', type: 'voice', duration: 45, timestamp: Date.now() - 259200000 },
]

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatCallDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

function formatCallDate(ts: number): string {
  const d = new Date(ts)
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const dayMs = 86400000

  if (diff < dayMs) return 'Today'
  if (diff < dayMs * 2) return 'Yesterday'
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function formatCallTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

// ── Age Verification Component ─────────────────────────────────────────────────

function AgeVerification({ onVerified }: { onVerified: () => void }) {
  const [month, setMonth] = useState('')
  const [day, setDay] = useState('')
  const [year, setYear] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ]

  const days = Array.from({ length: 31 }, (_, i) => String(i + 1))
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: 100 }, (_, i) => String(currentYear - i))

  const handleVerify = () => {
    setError('')
    if (!month || !day || !year) {
      setError('Please select your complete date of birth.')
      return
    }
    if (!confirmed) {
      setError('Please confirm that you are 18 or older.')
      return
    }

    const birthDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
    const today = new Date()
    let age = today.getFullYear() - birthDate.getFullYear()
    const monthDiff = today.getMonth() - birthDate.getMonth()
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--
    }

    if (age < 18) {
      setError('You must be 18 or older to use this app.')
      return
    }

    try {
      localStorage.setItem(STORAGE_KEYS.verified, 'true')
    } catch {}
    onVerified()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <Card className="w-full max-w-md bg-card/60 backdrop-blur-[12px] border-border/30 shadow-2xl shadow-cyan-500/10">
        <CardHeader className="text-center pb-3">
          <div className="w-16 h-16 mx-auto mb-3 rounded-full bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center shadow-lg shadow-cyan-500/30">
            <IoShield className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-lg font-bold text-foreground">Age Verification</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Please verify your age to continue. You must be 18 or older.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Date of Birth</Label>
            <div className="grid grid-cols-3 gap-2">
              <Select value={month} onValueChange={setMonth}>
                <SelectTrigger className="bg-input/60 border-border/40 text-foreground text-xs h-9">
                  <SelectValue placeholder="Month" />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border/50 max-h-48">
                  {months.map((m, i) => (
                    <SelectItem key={m} value={String(i + 1)} className="text-xs">
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={day} onValueChange={setDay}>
                <SelectTrigger className="bg-input/60 border-border/40 text-foreground text-xs h-9">
                  <SelectValue placeholder="Day" />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border/50 max-h-48">
                  {days.map((d) => (
                    <SelectItem key={d} value={d} className="text-xs">
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={year} onValueChange={setYear}>
                <SelectTrigger className="bg-input/60 border-border/40 text-foreground text-xs h-9">
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border/50 max-h-48">
                  {years.map((y) => (
                    <SelectItem key={y} value={y} className="text-xs">
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator className="bg-border/30" />

          <div className="p-3 rounded-md bg-muted/20 border border-border/20">
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              By proceeding, you acknowledge that this AI companion application may contain mature
              content. You represent and warrant that you are at least 18 years of age. Your usage
              data is processed in accordance with our privacy policy. All interactions are with
              an AI system, not a real person.
            </p>
          </div>

          <div className="flex items-start gap-2">
            <Checkbox
              id="age-confirm"
              checked={confirmed}
              onCheckedChange={(c) => setConfirmed(c === true)}
              className="mt-0.5 border-border/50"
            />
            <label htmlFor="age-confirm" className="text-xs text-foreground cursor-pointer leading-relaxed">
              I confirm I am 18 years of age or older and agree to the terms above.
            </label>
          </div>

          {error && (
            <p className="text-xs text-destructive text-center">{error}</p>
          )}

          <Button
            onClick={handleVerify}
            disabled={!month || !day || !year || !confirmed}
            className="w-full bg-primary text-primary-foreground hover:bg-primary/80 shadow-lg shadow-cyan-500/25 disabled:opacity-40 font-semibold"
          >
            Verify & Enter
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

// ── Call History Component ──────────────────────────────────────────────────────

function CallHistory({
  calls,
  companionName,
  showSample,
  onStartVoiceCall,
  onStartVideoCall,
}: {
  calls: CallRecord[]
  companionName: string
  showSample: boolean
  onStartVoiceCall: () => void
  onStartVideoCall: () => void
}) {
  const displayCalls = showSample ? SAMPLE_CALLS : calls

  const groupedCalls: Record<string, CallRecord[]> = {}
  displayCalls.forEach((call) => {
    const dateKey = formatCallDate(call.timestamp)
    if (!groupedCalls[dateKey]) groupedCalls[dateKey] = []
    groupedCalls[dateKey].push(call)
  })

  const dateGroups = Object.entries(groupedCalls)

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-border/50 bg-card/40 backdrop-blur-[12px]">
        <h1 className="text-lg font-semibold text-foreground">Call History</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          {displayCalls.length > 0
            ? `${displayCalls.length} call${displayCalls.length !== 1 ? 's' : ''}`
            : 'No calls yet'}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 pb-24">
        {displayCalls.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center gap-4 py-16">
            <div className="w-20 h-20 rounded-full bg-muted/20 flex items-center justify-center border border-border/20">
              <IoCall className="w-10 h-10 text-muted-foreground/40" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground mb-1">No calls yet</h3>
              <p className="text-sm text-muted-foreground max-w-[240px]">
                Start a voice or video call with {companionName} from the chat screen.
              </p>
            </div>
            <div className="flex gap-3">
              <Button
                size="sm"
                onClick={onStartVoiceCall}
                className="bg-primary text-primary-foreground hover:bg-primary/80 shadow-md shadow-cyan-500/20 text-xs"
              >
                <IoCall className="w-3.5 h-3.5 mr-1.5" />
                Voice Call
              </Button>
              <Button
                size="sm"
                onClick={onStartVideoCall}
                className="bg-secondary text-secondary-foreground hover:bg-secondary/80 shadow-md shadow-purple-500/20 text-xs"
              >
                <IoVideocam className="w-3.5 h-3.5 mr-1.5" />
                Video Call
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {dateGroups.map(([dateLabel, groupCalls]) => (
              <div key={dateLabel}>
                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2 px-1">
                  {dateLabel}
                </p>
                <div className="space-y-2">
                  {groupCalls.map((call) => (
                    <div
                      key={call.id}
                      className="flex items-center gap-3 p-3 rounded-md bg-card/40 backdrop-blur-sm border border-border/20 hover:border-border/40 transition-colors cursor-pointer"
                      onClick={call.type === 'voice' ? onStartVoiceCall : onStartVideoCall}
                    >
                      <div className={cn(
                        'w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0',
                        call.type === 'voice'
                          ? 'bg-primary/10 border border-primary/30'
                          : 'bg-secondary/10 border border-secondary/30'
                      )}>
                        {call.type === 'voice' ? (
                          <HiPhone className="w-4 h-4 text-primary" />
                        ) : (
                          <HiVideoCamera className="w-4 h-4 text-secondary" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">
                          {call.type === 'voice' ? 'Voice Call' : 'Video Call'}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          with {companionName}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xs text-foreground font-mono">
                          {formatCallDuration(call.duration)}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {formatCallTime(call.timestamp)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Tab Navigation ─────────────────────────────────────────────────────────────

function TabNavigation({
  activeTab,
  onTabChange,
}: {
  activeTab: ActiveTab
  onTabChange: (tab: ActiveTab) => void
}) {
  const tabs: { id: ActiveTab; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'chat', label: 'Chat', Icon: IoChatbubble },
    { id: 'calls', label: 'Calls', Icon: IoCall },
    { id: 'settings', label: 'Settings', Icon: IoSettings },
  ]

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-primary/20 bg-card/80 backdrop-blur-[12px]">
      <div className="flex items-center justify-around h-14 max-w-lg mx-auto">
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => onTabChange(id)}
            className={cn(
              'flex flex-col items-center gap-0.5 px-4 py-1.5 rounded-md transition-all',
              activeTab === id
                ? 'text-primary'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <div className="relative">
              <Icon className={cn('w-5 h-5', activeTab === id && 'drop-shadow-[0_0_6px_hsl(180,100%,50%)]')} />
            </div>
            <span className={cn(
              'text-[10px] font-medium',
              activeTab === id && 'text-primary'
            )}>{label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────────────

export default function Page() {
  const [isVerified, setIsVerified] = useState(false)
  const [activeTab, setActiveTab] = useState<ActiveTab>('chat')
  const [showVoiceCall, setShowVoiceCall] = useState(false)
  const [showVideoCall, setShowVideoCall] = useState(false)
  const [showSample, setShowSample] = useState(false)
  const [callHistory, setCallHistory] = useState<CallRecord[]>([])
  const [settings, setSettings] = useState<CompanionSettings>(DEFAULT_SETTINGS)
  const [userId, setUserId] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    try {
      const verified = localStorage.getItem(STORAGE_KEYS.verified) === 'true'
      setIsVerified(verified)

      const storedSettings = localStorage.getItem(STORAGE_KEYS.settings)
      if (storedSettings) {
        const parsed = JSON.parse(storedSettings)
        setSettings({ ...DEFAULT_SETTINGS, ...parsed })
      }

      const storedCalls = localStorage.getItem(STORAGE_KEYS.callHistory)
      if (storedCalls) {
        const parsed = JSON.parse(storedCalls)
        if (Array.isArray(parsed)) setCallHistory(parsed)
      }

      let uid = localStorage.getItem(STORAGE_KEYS.userId)
      if (!uid) {
        uid = crypto.randomUUID()
        localStorage.setItem(STORAGE_KEYS.userId, uid)
      }
      setUserId(uid)

      let sid = localStorage.getItem(STORAGE_KEYS.sessionId)
      if (!sid) {
        sid = crypto.randomUUID()
        localStorage.setItem(STORAGE_KEYS.sessionId, sid)
      }
      setSessionId(sid)
    } catch {
      setUserId(crypto.randomUUID())
      setSessionId(crypto.randomUUID())
    }
  }, [])

  useEffect(() => {
    if (!mounted) return
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings))
    } catch {}
  }, [settings, mounted])

  useEffect(() => {
    if (!mounted) return
    try {
      localStorage.setItem(STORAGE_KEYS.callHistory, JSON.stringify(callHistory))
    } catch {}
  }, [callHistory, mounted])

  const handleSettingsChange = useCallback((newSettings: CompanionSettings) => {
    setSettings(newSettings)
  }, [])

  const handleClearHistory = useCallback(() => {
    setCallHistory([])
    try {
      localStorage.removeItem(STORAGE_KEYS.callHistory)
      const newSid = crypto.randomUUID()
      setSessionId(newSid)
      localStorage.setItem(STORAGE_KEYS.sessionId, newSid)
    } catch {}
  }, [])

  const handleVoiceCallEnd = useCallback((duration: number) => {
    setShowVoiceCall(false)
    if (duration > 0) {
      const record: CallRecord = {
        id: crypto.randomUUID(),
        type: 'voice',
        duration,
        timestamp: Date.now(),
      }
      setCallHistory(prev => [record, ...prev])
    }
  }, [])

  const handleVideoCallEnd = useCallback((duration: number) => {
    setShowVideoCall(false)
    if (duration > 0) {
      const record: CallRecord = {
        id: crypto.randomUUID(),
        type: 'video',
        duration,
        timestamp: Date.now(),
      }
      setCallHistory(prev => [record, ...prev])
    }
  }, [])

  const startVoiceCall = useCallback(() => {
    setShowVoiceCall(true)
  }, [])

  const startVideoCall = useCallback(() => {
    setShowVideoCall(true)
  }, [])

  if (!mounted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center animate-pulse">
          <RiRobot2Fill className="w-5 h-5 text-primary" />
        </div>
      </div>
    )
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground relative" style={{ background: 'linear-gradient(135deg, hsl(260 35% 8%) 0%, hsl(280 30% 10%) 50%, hsl(240 25% 8%) 100%)' }}>
        {/* Age Verification Gate */}
        {!isVerified && <AgeVerification onVerified={() => setIsVerified(true)} />}

        {/* Main App */}
        {isVerified && (
          <div className="flex flex-col h-screen max-w-lg mx-auto relative">
            {/* Sample Data Toggle */}
            <div className="absolute top-2 right-3 z-30 flex items-center gap-2 bg-card/60 backdrop-blur-md rounded-full px-3 py-1.5 border border-border/20">
              <Label className="text-[10px] text-muted-foreground cursor-pointer" htmlFor="sample-toggle">
                Sample Data
              </Label>
              <Switch
                id="sample-toggle"
                checked={showSample}
                onCheckedChange={setShowSample}
                className="scale-75"
              />
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-hidden pb-14">
              {activeTab === 'chat' && (
                <ChatScreen
                  companionName={settings.name}
                  userId={userId}
                  sessionId={sessionId}
                  onStartVoiceCall={startVoiceCall}
                  onStartVideoCall={startVideoCall}
                />
              )}
              {activeTab === 'calls' && (
                <CallHistory
                  calls={callHistory}
                  companionName={settings.name}
                  showSample={showSample}
                  onStartVoiceCall={startVoiceCall}
                  onStartVideoCall={startVideoCall}
                />
              )}
              {activeTab === 'settings' && (
                <SettingsScreen
                  settings={settings}
                  onSettingsChange={handleSettingsChange}
                  isVerified={isVerified}
                  onClearHistory={handleClearHistory}
                />
              )}
            </div>

            {/* Tab Navigation */}
            <TabNavigation activeTab={activeTab} onTabChange={setActiveTab} />
          </div>
        )}

        {/* Voice Call Overlay */}
        <VoiceCallOverlay
          companionName={settings.name}
          onEndCall={handleVoiceCallEnd}
          isVisible={showVoiceCall}
        />

        {/* Video Call Overlay */}
        <VideoCallOverlay
          companionName={settings.name}
          onEndCall={handleVideoCallEnd}
          isVisible={showVideoCall}
        />
      </div>
    </ErrorBoundary>
  )
}
