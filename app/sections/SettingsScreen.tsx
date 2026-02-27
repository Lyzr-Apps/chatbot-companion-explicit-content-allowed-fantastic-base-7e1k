'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { cn } from '@/lib/utils'
import { IoShield, IoHeart, IoPerson, IoClose } from 'react-icons/io5'
import { RiRobot2Fill, RiRobot2Line } from 'react-icons/ri'
import { HiSparkles } from 'react-icons/hi2'

interface CompanionSettings {
  name: string
  personality: string
  explicitContent: boolean
  contentWarnings: boolean
}

interface SettingsScreenProps {
  settings: CompanionSettings
  onSettingsChange: (settings: CompanionSettings) => void
  isVerified: boolean
  onClearHistory: () => void
}

const PERSONALITIES = [
  { value: 'friendly', label: 'Friendly', desc: 'Warm, supportive, and kind', icon: IoHeart },
  { value: 'flirty', label: 'Flirty', desc: 'Charming, playful, and teasing', icon: HiSparkles },
  { value: 'intellectual', label: 'Intellectual', desc: 'Thoughtful, deep, and curious', icon: RiRobot2Line },
  { value: 'playful', label: 'Playful', desc: 'Fun, energetic, and spontaneous', icon: IoPerson },
]

export default function SettingsScreen({
  settings,
  onSettingsChange,
  isVerified,
  onClearHistory,
}: SettingsScreenProps) {
  const [localName, setLocalName] = useState(settings.name)
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const [showExplicitConfirm, setShowExplicitConfirm] = useState(false)

  useEffect(() => {
    setLocalName(settings.name)
  }, [settings.name])

  const handleNameSave = () => {
    if (localName.trim()) {
      onSettingsChange({ ...settings, name: localName.trim() })
    }
  }

  const handlePersonalityChange = (value: string) => {
    onSettingsChange({ ...settings, personality: value })
  }

  const handleExplicitToggle = (checked: boolean) => {
    if (checked) {
      setShowExplicitConfirm(true)
    } else {
      onSettingsChange({ ...settings, explicitContent: false })
    }
  }

  const confirmExplicit = () => {
    onSettingsChange({ ...settings, explicitContent: true })
    setShowExplicitConfirm(false)
  }

  const handleContentWarnings = (checked: boolean) => {
    onSettingsChange({ ...settings, contentWarnings: checked })
  }

  const handleClearHistory = () => {
    onClearHistory()
    setShowClearConfirm(false)
  }

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Header */}
      <div className="px-4 py-4 border-b border-border/50 bg-card/40 backdrop-blur-[12px]">
        <h1 className="text-lg font-semibold text-foreground">Settings</h1>
        <p className="text-xs text-muted-foreground mt-0.5">Customize your companion experience</p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 pb-24">
        {/* Companion Customization */}
        <Card className="bg-card/40 backdrop-blur-[12px] border-border/30 shadow-lg">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
              <RiRobot2Fill className="w-4 h-4 text-primary" />
              Companion Customization
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Name */}
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Companion Name</Label>
              <div className="flex gap-2">
                <Input
                  value={localName}
                  onChange={(e) => setLocalName(e.target.value)}
                  className="flex-1 bg-input/60 border-border/40 text-foreground text-sm"
                  placeholder="Enter companion name"
                />
                <Button
                  size="sm"
                  onClick={handleNameSave}
                  disabled={!localName.trim() || localName.trim() === settings.name}
                  className="bg-primary text-primary-foreground hover:bg-primary/80 shadow-md shadow-cyan-500/20 text-xs"
                >
                  Save
                </Button>
              </div>
            </div>

            <Separator className="bg-border/30" />

            {/* Personality */}
            <div className="space-y-3">
              <Label className="text-xs text-muted-foreground">Personality Type</Label>
              <RadioGroup
                value={settings.personality}
                onValueChange={handlePersonalityChange}
                className="space-y-2"
              >
                {PERSONALITIES.map((p) => {
                  const IconComp = p.icon
                  return (
                    <label
                      key={p.value}
                      className={cn(
                        'flex items-center gap-3 p-3 rounded-md border cursor-pointer transition-all',
                        settings.personality === p.value
                          ? 'border-primary/50 bg-primary/5 shadow-sm shadow-cyan-500/10'
                          : 'border-border/30 hover:border-border/50 hover:bg-muted/20'
                      )}
                    >
                      <RadioGroupItem value={p.value} className="border-border/50" />
                      <IconComp className={cn(
                        'w-4 h-4 flex-shrink-0',
                        settings.personality === p.value ? 'text-primary' : 'text-muted-foreground'
                      )} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{p.label}</p>
                        <p className="text-[11px] text-muted-foreground">{p.desc}</p>
                      </div>
                    </label>
                  )
                })}
              </RadioGroup>
            </div>
          </CardContent>
        </Card>

        {/* Content Preferences */}
        <Card className="bg-card/40 backdrop-blur-[12px] border-border/30 shadow-lg">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
              <IoShield className="w-4 h-4 text-secondary" />
              Content Preferences
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex-1 mr-4">
                <p className="text-sm text-foreground">Unrestricted Content</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Enable mature / explicit content (18+ verified only)
                </p>
              </div>
              <Switch
                checked={settings.explicitContent}
                onCheckedChange={handleExplicitToggle}
                disabled={!isVerified}
              />
            </div>
            {!isVerified && (
              <p className="text-[10px] text-destructive">
                Age verification required to enable this feature.
              </p>
            )}

            <Separator className="bg-border/30" />

            <div className="flex items-center justify-between">
              <div className="flex-1 mr-4">
                <p className="text-sm text-foreground">Content Warnings</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Show warnings before sensitive content
                </p>
              </div>
              <Switch
                checked={settings.contentWarnings}
                onCheckedChange={handleContentWarnings}
              />
            </div>
          </CardContent>
        </Card>

        {/* Account */}
        <Card className="bg-card/40 backdrop-blur-[12px] border-border/30 shadow-lg">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
              <IoPerson className="w-4 h-4 text-foreground" />
              Account
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-foreground">Age Verification</span>
              <Badge
                variant="outline"
                className={cn(
                  'text-[10px]',
                  isVerified
                    ? 'border-green-500/50 text-green-400 bg-green-500/10'
                    : 'border-destructive/50 text-destructive bg-destructive/10'
                )}
              >
                {isVerified ? 'Verified' : 'Not Verified'}
              </Badge>
            </div>

            <Separator className="bg-border/30" />

            <div>
              {showClearConfirm ? (
                <div className="p-3 rounded-md border border-destructive/30 bg-destructive/5 space-y-2">
                  <p className="text-xs text-foreground">Clear all conversation history?</p>
                  <p className="text-[10px] text-muted-foreground">This action cannot be undone.</p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={handleClearHistory}
                      className="text-xs h-7"
                    >
                      Confirm Clear
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowClearConfirm(false)}
                      className="text-xs h-7 border-border/40"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowClearConfirm(true)}
                  className="w-full border-destructive/30 text-destructive hover:bg-destructive/10 text-xs"
                >
                  Clear Conversation History
                </Button>
              )}
            </div>

            <Separator className="bg-border/30" />

            <div className="text-center space-y-1">
              <p className="text-xs text-muted-foreground">AI Companion v1.0</p>
              <p className="text-[10px] text-muted-foreground/60">
                Powered by Lyzr AI Agent Studio
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Agent Info */}
        <Card className="bg-card/40 backdrop-blur-[12px] border-border/30 shadow-lg">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
              <HiSparkles className="w-4 h-4 text-primary" />
              Agent Info
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 p-2 rounded-md bg-muted/20 border border-border/20">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                <RiRobot2Fill className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground">AI Companion Agent</p>
                <p className="text-[10px] text-muted-foreground truncate">Voice + Text / OpenAI GPT-4.1</p>
              </div>
              <div className="w-2 h-2 rounded-full bg-green-400 flex-shrink-0" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Explicit Content Confirmation Modal */}
      {showExplicitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <Card className="w-full max-w-sm bg-card border-border/50 shadow-2xl">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <IoShield className="w-4 h-4 text-destructive" />
                  Confirm Age Verification
                </CardTitle>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => setShowExplicitConfirm(false)}
                >
                  <IoClose className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground leading-relaxed">
                By enabling unrestricted content, you confirm that you are 18 years of age or older
                and consent to receiving mature content from your AI companion. This content may include
                adult themes and explicit language.
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={confirmExplicit}
                  className="flex-1 bg-secondary text-secondary-foreground hover:bg-secondary/80 text-xs shadow-md shadow-purple-500/20"
                >
                  I Confirm (18+)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowExplicitConfirm(false)}
                  className="flex-1 border-border/40 text-xs"
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
