"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import {
  type LiveKitVoiceService,
  type STTResult,
  type TTSOptions,
  createLiveKitVoiceService,
} from "@/lib/livekit-voice"

export interface VoiceState {
  isInitialized: boolean
  isListening: boolean
  isSpeaking: boolean
  isLoading: boolean
  error: string | null
  lastTranscript: string
  confidence: number
}

export function useLiveKitVoice() {
  const [state, setState] = useState<VoiceState>({
    isInitialized: false,
    isListening: false,
    isSpeaking: false,
    isLoading: false,
    error: null,
    lastTranscript: "",
    confidence: 0,
  })

  const voiceServiceRef = useRef<LiveKitVoiceService | null>(null)
  const transcriptCallbackRef = useRef<((text: string, confidence: number) => void) | null>(null)

  // Initialize LiveKit Voice Service
  const initialize = useCallback(async () => {
    if (state.isInitialized || state.isLoading) return

    setState((prev) => ({ ...prev, isLoading: true, error: null }))

    try {
      const service = await createLiveKitVoiceService()
      if (service) {
        voiceServiceRef.current = service
        setState((prev) => ({
          ...prev,
          isInitialized: true,
          isLoading: false,
        }))
        console.log("✅ LiveKit Voice Service initialized")
      } else {
        throw new Error("Failed to create voice service")
      }
    } catch (error) {
      console.error("❌ Voice service initialization failed:", error)
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : "Initialization failed",
      }))
    }
  }, [state.isInitialized, state.isLoading])

  // Start listening for speech
  const startListening = useCallback(
    async (onTranscript: (text: string, confidence: number) => void, language: "en" | "hi" | "mr" = "en") => {
      if (!voiceServiceRef.current || state.isListening) return

      transcriptCallbackRef.current = onTranscript

      try {
        setState((prev) => ({ ...prev, isListening: true, error: null }))

        await voiceServiceRef.current.startSTT((result: STTResult) => {
          setState((prev) => ({
            ...prev,
            lastTranscript: result.text,
            confidence: result.confidence,
          }))

          if (result.isFinal && transcriptCallbackRef.current) {
            transcriptCallbackRef.current(result.text, result.confidence)
          }
        }, language)

        console.log("🎤 Started listening")
      } catch (error) {
        console.error("❌ Failed to start listening:", error)
        setState((prev) => ({
          ...prev,
          isListening: false,
          error: error instanceof Error ? error.message : "Failed to start listening",
        }))
      }
    },
    [state.isListening],
  )

  // Stop listening
  const stopListening = useCallback(async () => {
    if (!voiceServiceRef.current || !state.isListening) return

    try {
      await voiceServiceRef.current.stopSTT()
      setState((prev) => ({ ...prev, isListening: false }))
      transcriptCallbackRef.current = null
      console.log("🛑 Stopped listening")
    } catch (error) {
      console.error("❌ Failed to stop listening:", error)
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : "Failed to stop listening",
      }))
    }
  }, [state.isListening])

  // Speak text
  const speak = useCallback(
    async (options: TTSOptions) => {
      if (!voiceServiceRef.current || state.isSpeaking) return

      try {
        setState((prev) => ({ ...prev, isSpeaking: true, error: null }))
        await voiceServiceRef.current.synthesizeSpeech(options)

        // Simulate speaking duration (in real implementation, this would be handled by LiveKit)
        setTimeout(() => {
          setState((prev) => ({ ...prev, isSpeaking: false }))
        }, options.text.length * 50) // Rough estimate: 50ms per character

        console.log("🔊 Speaking:", options.text.substring(0, 50) + "...")
      } catch (error) {
        console.error("❌ Failed to speak:", error)
        setState((prev) => ({
          ...prev,
          isSpeaking: false,
          error: error instanceof Error ? error.message : "Failed to speak",
        }))
      }
    },
    [state.isSpeaking],
  )

  // Check if voice features are supported
  const isSupported = useCallback(() => {
    return typeof window !== "undefined" && "mediaDevices" in navigator && "getUserMedia" in navigator.mediaDevices
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (voiceServiceRef.current) {
        voiceServiceRef.current.disconnect()
      }
    }
  }, [])

  return {
    ...state,
    initialize,
    startListening,
    stopListening,
    speak,
    isSupported,
    isAvailable: state.isInitialized && voiceServiceRef.current?.isAvailable(),
  }
}
