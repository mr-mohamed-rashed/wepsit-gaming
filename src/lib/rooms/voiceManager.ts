/**
 * 🎙️ Room System — Voice Manager
 *
 * Unified WebRTC P2P mesh voice chat.
 * Merged from LudoVoiceManager + PlatformVoiceManager — single implementation.
 * Supports STUN + optional TURN servers for NAT traversal.
 */

import type { RtcSignalPayload, VoiceManagerInterface } from './types';

// ─── ICE Server Configuration ─────────────────────────────────
function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ];

  // Optional TURN server for users behind strict firewalls
  const turnUrl =
    typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_TURN_URL
      : undefined;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.NEXT_PUBLIC_TURN_USER || undefined,
      credential: process.env.NEXT_PUBLIC_TURN_PASS || undefined,
    });
  }

  return servers;
}

// ─── Voice Status ─────────────────────────────────────────────
export interface VoiceStatus {
  micActive: boolean;
  peerCount: number;
  error?: string;
}

// ─── Voice Manager ────────────────────────────────────────────
export class VoiceManager implements VoiceManagerInterface {
  private localStream: MediaStream | null = null;
  private peers = new Map<string, RTCPeerConnection>();
  private audioElements = new Map<string, HTMLAudioElement>();
  private isSpeakerMuted = false;
  private isMicMuted = true;
  private selfId: string;
  private sendSignal: (signal: RtcSignalPayload) => void;
  private onStatusChange?: (status: VoiceStatus) => void;

  constructor(
    selfId: string,
    sendSignal: (signal: RtcSignalPayload) => void,
    onStatusChange?: (status: VoiceStatus) => void
  ) {
    this.selfId = selfId;
    this.sendSignal = sendSignal;
    this.onStatusChange = onStatusChange;
  }

  // ── Mic Control ────────────────────────────────────────────
  public async setMicEnabled(enabled: boolean): Promise<boolean> {
    this.isMicMuted = !enabled;

    if (enabled && !this.localStream) {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        this.emitStatus('Microphone API unavailable');
        return false;
      }
      try {
        this.localStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        // Add tracks to all existing peer connections
        for (const pc of this.peers.values()) {
          for (const track of this.localStream.getTracks()) {
            const alreadyAdded = pc.getSenders().some((s) => s.track?.id === track.id);
            if (!alreadyAdded) pc.addTrack(track, this.localStream);
          }
        }
      } catch (err: any) {
        this.isMicMuted = true;
        this.emitStatus(err?.message || 'Microphone permission denied');
        return false;
      }
    }

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = !this.isMicMuted;
      }
    }

    this.emitStatus();
    return !this.isMicMuted;
  }

  // ── Speaker Control ────────────────────────────────────────
  public setSpeakerMuted(muted: boolean) {
    this.isSpeakerMuted = muted;
    for (const audio of this.audioElements.values()) {
      audio.muted = muted;
    }
  }

  // ── Peer Sync ──────────────────────────────────────────────
  public syncPeers(peerIds: string[]) {
    const valid = new Set(peerIds.filter((id) => id && id !== this.selfId));

    // Remove peers that left
    for (const [peerId, pc] of this.peers.entries()) {
      if (!valid.has(peerId)) {
        pc.close();
        this.peers.delete(peerId);
        const audio = this.audioElements.get(peerId);
        if (audio) {
          audio.srcObject = null;
          audio.remove();
          this.audioElements.delete(peerId);
        }
      }
    }

    // Add new peers (lexicographic order determines who creates the offer)
    for (const peerId of valid) {
      if (!this.peers.has(peerId) && this.selfId < peerId) {
        void this.createPeerAndOffer(peerId);
      }
    }

    this.emitStatus();
  }

  // ── Handle Incoming Signal ─────────────────────────────────
  public async handleSignal(signal: RtcSignalPayload) {
    if (signal.toId !== this.selfId || signal.fromId === this.selfId) return;
    const pc = this.ensurePeerConnection(signal.fromId);
    try {
      if (signal.type === 'rtc_offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.sendSignal({
          type: 'rtc_answer',
          fromId: this.selfId,
          toId: signal.fromId,
          sdp: answer,
        });
      } else if (signal.type === 'rtc_answer') {
        if (pc.signalingState !== 'stable') {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        }
      } else if (signal.type === 'rtc_ice') {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      }
    } catch {
      // Ignore late/stale WebRTC ICE packets
    }
  }

  // ── Cleanup ────────────────────────────────────────────────
  public destroy() {
    for (const pc of this.peers.values()) {
      pc.close();
    }
    this.peers.clear();
    for (const audio of this.audioElements.values()) {
      audio.srcObject = null;
      audio.remove();
    }
    this.audioElements.clear();
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) track.stop();
      this.localStream = null;
    }
  }

  // ── Private Helpers ────────────────────────────────────────
  private ensurePeerConnection(peerId: string): RTCPeerConnection {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: getIceServers() });
    this.peers.set(peerId, pc);

    // Add local tracks if available
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    // ICE candidate forwarding
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.sendSignal({
          type: 'rtc_ice',
          fromId: this.selfId,
          toId: peerId,
          candidate: e.candidate.toJSON(),
        });
      }
    };

    // Remote audio playback
    pc.ontrack = (e) => {
      if (typeof document === 'undefined') return;
      let audio = this.audioElements.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        audio.style.display = 'none';
        document.body.appendChild(audio);
        this.audioElements.set(peerId, audio);
      }
      audio.srcObject = e.streams[0] || new MediaStream([e.track]);
      audio.muted = this.isSpeakerMuted;
      void audio.play().catch(() => {});
    };

    // Re-negotiate when needed
    pc.onnegotiationneeded = async () => {
      if (this.selfId < peerId && pc.signalingState === 'stable') {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          this.sendSignal({
            type: 'rtc_offer',
            fromId: this.selfId,
            toId: peerId,
            sdp: offer,
          });
        } catch {
          // Ignore race during close
        }
      }
    };

    return pc;
  }

  private async createPeerAndOffer(peerId: string) {
    const pc = this.ensurePeerConnection(peerId);
    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      this.sendSignal({
        type: 'rtc_offer',
        fromId: this.selfId,
        toId: peerId,
        sdp: offer,
      });
    } catch {
      // Ignore temporary SDP failure
    }
  }

  private emitStatus(error?: string) {
    this.onStatusChange?.({
      micActive: !this.isMicMuted && !!this.localStream,
      peerCount: this.peers.size,
      error,
    });
  }
}
