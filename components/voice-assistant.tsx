"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Mic, MicOff, Volume2, Loader2, CheckCircle, AlertCircle, Waves } from "lucide-react"
import { useLiveKitVoice } from "@/hooks/use-livekit-voice"
import { useLanguage } from "@/lib/language-context"

interface VoiceAssistantProps {
  onTranscript?: (text: string, confidence: number) => void
  onStatusChange?: (status: "idle" | "listening" | "speaking" | "error") => void
  className?: string
}

export default function VoiceAssistant({ onTranscript, onStatusChange, className = "" }: VoiceAssistantProps) {
  const { language, t } = useLanguage()
  const {
    isInitialized,
    isListening,
    isSpeaking,
    isLoading,
    error,
    lastTranscript,
    confidence,
    initialize,
    startListening,
    stopListening,
    speak,
    isSupported,
    isAvailable,
  } = useLiveKitVoice()

  const [isEnabled, setIsEnabled] = useState(false)
  const [hasPermission, setHasPermission] = useState<boolean | null>(null)

  // Check microphone permission
  useEffect(() => {
    const checkPermission = async () => {
      if (!isSupported()) {
        setHasPermission(false)
        return
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        stream.getTracks().forEach((track) => track.stop())
        setHasPermission(true)
      } catch (error) {
        console.error("Microphone permission denied:", error)
        setHasPermission(false)
      }
    }

    checkPermission()
  }, [isSupported])

  // Initialize voice service when enabled
  useEffect(() => {
    if (isEnabled && !isInitialized && !isLoading) {
      initialize()
    }
  }, [isEnabled, isInitialized, isLoading, initialize])

  // Update status
  useEffect(() => {
    let status: "idle" | "listening" | "speaking" | "error" = "idle"

    if (error) status = "error"
    else if (isSpeaking) status = "speaking"
    else if (isListening) status = "listening"

    onStatusChange?.(status)
  }, [isListening, isSpeaking, error, onStatusChange])

  // Handle transcript
  const handleTranscript = (text: string, confidence: number) => {
    onTranscript?.(text, confidence)
  }

  // Toggle voice assistant
  const toggleVoiceAssistant = async () => {
    if (!isEnabled) {
      setIsEnabled(true)
      // Welcome message
      setTimeout(() => {
        if (isAvailable) {
          speak({
            text: getWelcomeMessage(),
            language: language as "en" | "hi" | "mr",
          })
        }
      }, 2000)
    } else {
      setIsEnabled(false)
      if (isListening) {
        await stopListening()
      }
    }
  }

  // Start/stop listening
  const toggleListening = async () => {
    if (isListening) {
      await stopListening()
    } else {
      await startListening(handleTranscript, language as "en" | "hi" | "mr")
    }
  }

  // Get welcome message based on language
  const getWelcomeMessage = () => {
    const messages = {
      en: "Hello! I'm your voice assistant. I'll help you with the registration process. You can speak to me in English, Hindi, or Marathi.",
      hi: "नमस्ते! मैं आपका आवाज सहायक हूं। मैं आपको पंजीकरण प्रक्रिया में मदद करूंगा। आप मुझसे हिंदी, अंग्रेजी या मराठी में बात कर सकते हैं।",
      mr: "नमस्कार! मी तुमचा आवाज सहाय्यक आहे. मी तुम्हाला नोंदणी प्रक्रियेत मदत करेन. तुम्ही माझ्याशी मराठी, हिंदी किंवा इंग्रजीत बोलू शकता.",
    }
    return messages[language as keyof typeof messages] || messages.en
  }

  // Render permission request
  if (hasPermission === false) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MicOff className="h-5 w-5 text-red-500" />
            Voice Assistant Unavailable
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Microphone access is required for voice features. Please enable microphone permissions in your browser
              settings.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  // Render unsupported browser
  if (!isSupported()) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MicOff className="h-5 w-5 text-gray-500" />
            Voice Assistant Unavailable
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Voice features are not supported in this browser. Please use Chrome, Edge, or Firefox for the best
              experience.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Waves className="h-5 w-5 text-blue-500" />
            Voice Assistant
            {isEnabled && (
              <Badge variant={isAvailable ? "default" : "secondary"}>
                {isAvailable ? "Connected" : "Connecting..."}
              </Badge>
            )}
          </div>
          <Button
            variant={isEnabled ? "default" : "outline"}
            size="sm"
            onClick={toggleVoiceAssistant}
            disabled={isLoading}
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : isEnabled ? "Disable" : "Enable"}
          </Button>
        </CardTitle>
      </CardHeader>

      {isEnabled && (
        <CardContent className="space-y-4">
          {/* Error Display */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Voice Controls */}
          <div className="flex items-center justify-center gap-4">
            <Button
              variant={isListening ? "destructive" : "default"}
              size="lg"
              onClick={toggleListening}
              disabled={!isAvailable || isSpeaking}
              className="flex items-center gap-2"
            >
              {isListening ? (
                <>
                  <MicOff className="h-5 w-5" />
                  Stop Listening
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5" />
                  Start Listening
                </>
              )}
            </Button>

            {/* Speaking Indicator */}
            {isSpeaking && (
              <div className="flex items-center gap-2 text-blue-600">
                <Volume2 className="h-5 w-5 animate-pulse" />
                <span className="text-sm">Speaking...</span>
              </div>
            )}
          </div>

          {/* Live Transcript */}
          {isListening && (
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                <span className="text-sm font-medium text-blue-800">Listening...</span>
                {confidence > 0 && (
                  <Badge variant="secondary" className="text-xs">
                    {Math.round(confidence * 100)}% confidence
                  </Badge>
                )}
              </div>
              <p className="text-blue-900 min-h-[1.5rem]">{lastTranscript || "Speak now..."}</p>
            </div>
          )}

          {/* Voice Assistant Status */}
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
              {isAvailable ? (
                <>
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Voice assistant ready
                </>
              ) : isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Connecting to voice service...
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-yellow-500" />
                  Voice service unavailable
                </>
              )}
            </div>
          </div>

          {/* Language Support */}
          <div className="text-center">
            <p className="text-xs text-gray-500 mb-2">Supported Languages:</p>
            <div className="flex justify-center gap-2">
              <Badge variant="outline" className="text-xs">
                English
              </Badge>
              <Badge variant="outline" className="text-xs">
                हिंदी
              </Badge>
              <Badge variant="outline" className="text-xs">
                मराठी
              </Badge>
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  )
}
