// LiveKit Voice Service for Speech-to-Text and Text-to-Speech
import { Room, RoomEvent, type RemoteTrack, Track, type LocalAudioTrack, createLocalAudioTrack } from "livekit-client"

export interface VoiceConfig {
  wsUrl: string
  token: string
  roomName: string
}

export interface STTResult {
  text: string
  confidence: number
  isFinal: boolean
  language: string
}

export interface TTSOptions {
  text: string
  language: "en" | "hi" | "mr"
  voice?: string
  speed?: number
}

export class LiveKitVoiceService {
  private room: Room | null = null
  private audioTrack: LocalAudioTrack | null = null
  private isConnected = false
  private sttCallback?: (result: STTResult) => void
  private errorCallback?: (error: Error) => void

  constructor(private config: VoiceConfig) {}

  /**
   * Initialize LiveKit connection and setup voice services
   */
  async initialize(): Promise<void> {
    try {
      this.room = new Room({
        adaptiveStream: true,
        dynacast: true,
        publishDefaults: {
          audioPreset: {
            maxBitrate: 20_000,
          },
        },
      })

      // Setup event listeners
      this.setupEventListeners()

      // Connect to LiveKit room
      await this.room.connect(this.config.wsUrl, this.config.token)
      this.isConnected = true

      console.log("✅ LiveKit Voice Service initialized successfully")
    } catch (error) {
      console.error("❌ Failed to initialize LiveKit Voice Service:", error)
      throw new Error("Voice service initialization failed")
    }
  }

  /**
   * Setup LiveKit event listeners
   */
  private setupEventListeners(): void {
    if (!this.room) return

    this.room.on(RoomEvent.Connected, () => {
      console.log("🔗 Connected to LiveKit room")
      this.isConnected = true
    })

    this.room.on(RoomEvent.Disconnected, () => {
      console.log("🔌 Disconnected from LiveKit room")
      this.isConnected = false
    })

    this.room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Audio) {
        // Handle incoming audio for STT processing
        this.handleSTTAudio(track)
      }
    })

    this.room.on(RoomEvent.DataReceived, (payload: Uint8Array) => {
      // Handle STT results from LiveKit server
      try {
        const data = JSON.parse(new TextDecoder().decode(payload))
        if (data.type === "stt_result" && this.sttCallback) {
          this.sttCallback(data.result)
        }
      } catch (error) {
        console.error("Error parsing STT data:", error)
      }
    })
  }

  /**
   * Start Speech-to-Text recording
   */
  async startSTT(callback: (result: STTResult) => void, language: "en" | "hi" | "mr" = "en"): Promise<void> {
    if (!this.isConnected || !this.room) {
      throw new Error("Voice service not connected")
    }

    try {
      this.sttCallback = callback

      // Create and publish audio track
      this.audioTrack = await createLocalAudioTrack({
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      })

      await this.room.localParticipant.publishTrack(this.audioTrack)

      // Send STT configuration to server
      const config = {
        type: "start_stt",
        language,
        continuous: true,
        interimResults: true,
      }

      await this.room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(config)), { reliable: true })

      console.log("🎤 Started Speech-to-Text recording")
    } catch (error) {
      console.error("❌ Failed to start STT:", error)
      throw new Error("Failed to start speech recognition")
    }
  }

  /**
   * Stop Speech-to-Text recording
   */
  async stopSTT(): Promise<void> {
    try {
      if (this.audioTrack) {
        this.audioTrack.stop()
        await this.room?.localParticipant.unpublishTrack(this.audioTrack)
        this.audioTrack = null
      }

      // Send stop STT command
      const config = { type: "stop_stt" }
      await this.room?.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(config)), {
        reliable: true,
      })

      this.sttCallback = undefined
      console.log("🛑 Stopped Speech-to-Text recording")
    } catch (error) {
      console.error("❌ Failed to stop STT:", error)
    }
  }

  /**
   * Text-to-Speech synthesis
   */
  async synthesizeSpeech(options: TTSOptions): Promise<void> {
    if (!this.isConnected || !this.room) {
      throw new Error("Voice service not connected")
    }

    try {
      const ttsConfig = {
        type: "tts_request",
        text: options.text,
        language: options.language,
        voice: options.voice || this.getDefaultVoice(options.language),
        speed: options.speed || 1.0,
      }

      await this.room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(ttsConfig)), {
        reliable: true,
      })

      console.log("🔊 Requested TTS synthesis:", options.text.substring(0, 50) + "...")
    } catch (error) {
      console.error("❌ Failed to synthesize speech:", error)
      throw new Error("Speech synthesis failed")
    }
  }

  /**
   * Get default voice for language
   */
  private getDefaultVoice(language: string): string {
    const voices = {
      en: "en-US-JennyNeural",
      hi: "hi-IN-SwaraNeural",
      mr: "mr-IN-AarohiNeural",
    }
    return voices[language as keyof typeof voices] || voices.en
  }

  /**
   * Handle STT audio processing
   */
  private handleSTTAudio(track: RemoteTrack): void {
    // This would be handled by the LiveKit server
    // The server processes audio and sends back STT results
    console.log("🎵 Processing audio for STT")
  }

  /**
   * Check if voice service is available
   */
  isAvailable(): boolean {
    return this.isConnected && this.room !== null
  }

  /**
   * Get supported languages
   */
  getSupportedLanguages(): Array<{ code: string; name: string; nativeName: string }> {
    return [
      { code: "en", name: "English", nativeName: "English" },
      { code: "hi", name: "Hindi", nativeName: "हिंदी" },
      { code: "mr", name: "Marathi", nativeName: "मराठी" },
    ]
  }

  /**
   * Disconnect and cleanup
   */
  async disconnect(): Promise<void> {
    try {
      if (this.audioTrack) {
        this.audioTrack.stop()
        this.audioTrack = null
      }

      if (this.room) {
        await this.room.disconnect()
        this.room = null
      }

      this.isConnected = false
      this.sttCallback = undefined
      this.errorCallback = undefined

      console.log("🔌 LiveKit Voice Service disconnected")
    } catch (error) {
      console.error("❌ Error during disconnect:", error)
    }
  }
}

// Factory function to create LiveKit Voice Service
export async function createLiveKitVoiceService(): Promise<LiveKitVoiceService | null> {
  try {
    const config: VoiceConfig = {
      wsUrl: process.env.NEXT_PUBLIC_LIVEKIT_WS_URL || "wss://farmconnect.livekit.cloud",
      token: await generateLiveKitToken(),
      roomName: `voice-${Date.now()}`,
    }

    const service = new LiveKitVoiceService(config)
    await service.initialize()
    return service
  } catch (error) {
    console.error("Failed to create LiveKit Voice Service:", error)
    return null
  }
}

// Generate LiveKit token (this should be done on the server)
async function generateLiveKitToken(): Promise<string> {
  try {
    const response = await fetch("/api/livekit/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        roomName: `voice-${Date.now()}`,
        participantName: `user-${Date.now()}`,
      }),
    })

    if (!response.ok) {
      throw new Error("Failed to generate token")
    }

    const data = await response.json()
    return data.token
  } catch (error) {
    console.error("Token generation failed:", error)
    throw error
  }
}
