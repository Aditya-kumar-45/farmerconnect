"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Mic, MicOff, Volume2, Loader2 } from "lucide-react"
import { useLiveKitVoice } from "@/hooks/use-livekit-voice"
import { useLanguage } from "@/lib/language-context"

interface VoiceGuidedInputProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  prompt?: string
  validation?: (value: string) => boolean
  className?: string
  disabled?: boolean
}

export default function VoiceGuidedInput({
  label,
  value,
  onChange,
  placeholder,
  prompt,
  validation,
  className = "",
  disabled = false,
}: VoiceGuidedInputProps) {
  const { language } = useLanguage()
  const {
    isInitialized,
    isListening,
    isSpeaking,
    lastTranscript,
    confidence,
    initialize,
    startListening,
    stopListening,
    speak,
    isAvailable,
  } = useLiveKitVoice()

  const [isVoiceMode, setIsVoiceMode] = useState(false)
  const [hasSpokenPrompt, setHasSpokenPrompt] = useState(false)

  // Initialize voice service
  useEffect(() => {
    if (isVoiceMode && !isInitialized) {
      initialize()
    }
  }, [isVoiceMode, isInitialized, initialize])

  // Speak prompt when voice mode is enabled
  useEffect(() => {
    if (isVoiceMode && isAvailable && prompt && !hasSpokenPrompt && !isSpeaking) {
      const fullPrompt = getLocalizedPrompt()
      speak({
        text: fullPrompt,
        language: language as "en" | "hi" | "mr",
      })
      setHasSpokenPrompt(true)
    }
  }, [isVoiceMode, isAvailable, prompt, hasSpokenPrompt, isSpeaking, speak, language])

  // Handle transcript updates
  const handleTranscript = (text: string, confidence: number) => {
    if (confidence > 0.7) {
      // Only accept high-confidence results
      onChange(text.trim())

      // Provide feedback
      const feedback = getLocalizedFeedback(text.trim())
      speak({
        text: feedback,
        language: language as "en" | "hi" | "mr",
      })
    }
  }

  // Toggle voice mode
  const toggleVoiceMode = async () => {
    if (!isVoiceMode) {
      setIsVoiceMode(true)
      setHasSpokenPrompt(false)
    } else {
      setIsVoiceMode(false)
      setHasSpokenPrompt(false)
      if (isListening) {
        await stopListening()
      }
    }
  }

  // Toggle listening
  const toggleListening = async () => {
    if (isListening) {
      await stopListening()
    } else {
      await startListening(handleTranscript, language as "en" | "hi" | "mr")
    }
  }

  // Get localized prompt
  const getLocalizedPrompt = () => {
    if (prompt) return prompt

    const prompts = {
      en: `Please speak your ${label.toLowerCase()}. I'm listening.`,
      hi: `कृपया अपना ${label} बोलें। मैं सुन रहा हूं।`,
      mr: `कृपया तुमचा ${label} बोला. मी ऐकत आहे.`,
    }
    return prompts[language as keyof typeof prompts] || prompts.en
  }

  // Get localized feedback
  const getLocalizedFeedback = (text: string) => {
    const isValid = validation ? validation(text) : true

    if (isValid) {
      const feedback = {
        en: `Got it: ${text}. You can continue or speak again to change it.`,
        hi: `समझ गया: ${text}। आप जारी रख सकते हैं या इसे बदलने के लिए फिर से बोल सकते हैं।`,
        mr: `समजले: ${text}. तुम्ही पुढे जाऊ शकता किंवा ते बदलण्यासाठी पुन्हा बोलू शकता.`,
      }
      return feedback[language as keyof typeof feedback] || feedback.en
    } else {
      const feedback = {
        en: `I heard: ${text}, but it doesn't seem correct. Please try again.`,
        hi: `मैंने सुना: ${text}, लेकिन यह सही नहीं लगता। कृपया फिर से कोशिश करें।`,
        mr: `मी ऐकले: ${text}, पण ते बरोबर वाटत नाही. कृपया पुन्हा प्रयत्न करा.`,
      }
      return feedback[language as keyof typeof feedback] || feedback.en
    }
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <div className="flex items-center gap-2">
          {isVoiceMode && confidence > 0 && (
            <Badge variant="secondary" className="text-xs">
              {Math.round(confidence * 100)}% confidence
            </Badge>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleVoiceMode}
            disabled={disabled}
            className="flex items-center gap-1 bg-transparent"
          >
            {isVoiceMode ? (
              <>
                <Volume2 className="h-3 w-3" />
                Voice On
              </>
            ) : (
              <>
                <Mic className="h-3 w-3" />
                Voice
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="flex gap-2">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          className="flex-1"
        />

        {isVoiceMode && isAvailable && (
          <Button
            type="button"
            variant={isListening ? "destructive" : "default"}
            size="icon"
            onClick={toggleListening}
            disabled={disabled || isSpeaking}
          >
            {isListening ? (
              <MicOff className="h-4 w-4" />
            ) : isSpeaking ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </Button>
        )}
      </div>

      {/* Live transcript display */}
      {isVoiceMode && isListening && (
        <div className="text-xs text-blue-600 bg-blue-50 p-2 rounded border">
          <div className="flex items-center gap-1">
            <div className="w-1 h-1 bg-red-500 rounded-full animate-pulse"></div>
            Listening: {lastTranscript || "Speak now..."}
          </div>
        </div>
      )}

      {/* Speaking indicator */}
      {isVoiceMode && isSpeaking && (
        <div className="text-xs text-green-600 bg-green-50 p-2 rounded border">
          <div className="flex items-center gap-1">
            <Volume2 className="h-3 w-3 animate-pulse" />
            Speaking...
          </div>
        </div>
      )}
    </div>
  )
}
