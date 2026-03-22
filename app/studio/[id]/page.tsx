"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/context/AuthContext";
import { Play, Pause, SkipBack, Upload, Volume2, Mic, Settings, Trash2, LogOut, Scissors, Sliders, X, AlertOctagon, Send, Download, Share2, Loader2 } from "lucide-react";
import { io, Socket } from "socket.io-client";
import { motion, AnimatePresence } from "framer-motion";
import ProtectedRoute from "@/components/ProtectedRoute";
import Chat from "@/components/Chat";

interface Comment {
  id: string;
  projectId: string;
  userId: string;
  timestamp: number;
  text: string;
  user: { email: string };
}

interface ProjectMember {
  id: string;
  userId: string;
  role: string;
  user: { email: string };
}

interface Track {
  id: string;
  name: string;
  url: string;
  volume: number;
  isMuted: boolean;
  offset: number;
  duration?: number;
  trimStart: number;
  trimEnd?: number;
  reverb: number;
  delay: number;
  compressor: number;
  distortion: number;
  eqHigh: number;
  eqMid: number;
  eqLow: number;
  color: string;
  projectId: string;
}

export default function StudioPage() {
  const { id } = useParams() as { id: string };
  const { user, logout } = useAuth();
  const router = useRouter();
  
  const [project, setProject] = useState<any>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  // Modals
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean, trackId: string | null }>({ isOpen: false, trackId: null });
  const [effectsModal, setEffectsModal] = useState<{ isOpen: boolean, trackId: string | null }>({ isOpen: false, trackId: null });
  const [showChat, setShowChat] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentInput, setCommentInput] = useState<{ isOpen: boolean, timestamp: number }>({ isOpen: false, timestamp: 0 });
  const [commentText, setCommentText] = useState("");
  const [midiAccess, setMidiAccess] = useState<any>(null);
  const [activeMidiNote, setActiveMidiNote] = useState<number | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [aiAlert, setAiAlert] = useState<{ isOpen: boolean, message: string, title?: string, isError?: boolean }>({ isOpen: false, message: "", title: "AI Task Complete", isError: false });
  const [colsModal, setColsModal] = useState({ isOpen: false, email: "", loading: false });
  
  // Recording
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  
  // Playback
  const [globalTime, setGlobalTime] = useState(0);
  const playheadIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const masterCtxRef = useRef<AudioContext | null>(null);
  const masterLimiterRef = useRef<{ masterGain: GainNode, limiter: DynamicsCompressorNode } | null>(null);
  const audioNodesRef = useRef<{ [key: string]: { source: MediaElementAudioSourceNode, filters: any } }>({});
  
  const audioElementsRef = useRef<{ [key: string]: HTMLAudioElement }>({});
  const playTimeoutsRef = useRef<{ [key: string]: NodeJS.Timeout }>({});
  const socketRef = useRef<Socket | null>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  
  const API_URL = "http://localhost:4000/api";
  const SOCKET_URL = "http://localhost:4000";
  const PIXELS_PER_SECOND = 20; // Zoomed out for better overview
  
  const initWebAudioForTrack = (track: Track, audio: HTMLAudioElement) => {
      if (!window.AudioContext && !(window as any).webkitAudioContext) return;
      if (audioNodesRef.current[track.id]) return; 
      
      try {
        if (!masterCtxRef.current) {
          masterCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
          
          const masterGain = masterCtxRef.current.createGain();
          const limiter = masterCtxRef.current.createDynamicsCompressor();
          limiter.threshold.value = -3.0;
          limiter.knee.value = 0;
          limiter.ratio.value = 12;
          limiter.attack.value = 0.003;
          limiter.release.value = 0.1;
          
          masterGain.connect(limiter);
          limiter.connect(masterCtxRef.current.destination);
          masterLimiterRef.current = { masterGain, limiter };
        }
        
        const ctx = masterCtxRef.current;
        const source = ctx.createMediaElementSource(audio);
        
        const eqLow = ctx.createBiquadFilter(); eqLow.type = 'lowshelf'; eqLow.frequency.value = 320;
        const eqMid = ctx.createBiquadFilter(); eqMid.type = 'peaking'; eqMid.frequency.value = 1000; eqMid.Q.value = 0.5;
        const eqHigh = ctx.createBiquadFilter(); eqHigh.type = 'highshelf'; eqHigh.frequency.value = 3200;
        
        const distortionNode = ctx.createWaveShaper();
        const compressorNode = ctx.createDynamicsCompressor();
        
        // Delay with Feedback
        const delayNode = ctx.createDelay(5.0);
        const delayFeedback = ctx.createGain();
        const delayGain = ctx.createGain();
        
        // Better Reverb
        const reverbNode = ctx.createConvolver();
        const reverbGain = ctx.createGain();
        const dryGain = ctx.createGain();
        
        // Generate a smooth impulse response
        const length = ctx.sampleRate * 2.0;
        const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
        for (let i = 0; i < 2; i++) {
          const channel = impulse.getChannelData(i);
          for (let j = 0; j < length; j++) {
            channel[j] = (Math.random() * 2 - 1) * Math.exp(-4 * j / length);
          }
        }
        reverbNode.buffer = impulse;
        
        const trackGain = ctx.createGain();
        
        // Graph
        source.connect(eqLow);
        eqLow.connect(eqMid);
        eqMid.connect(eqHigh);
        eqHigh.connect(distortionNode);
        distortionNode.connect(compressorNode);
        
        // Split to parallel paths
        compressorNode.connect(dryGain);
        dryGain.connect(trackGain);
        
        compressorNode.connect(delayNode);
        delayNode.connect(delayFeedback);
        delayFeedback.connect(delayNode); // feedback loop
        delayNode.connect(delayGain);
        delayGain.connect(trackGain);
        
        compressorNode.connect(reverbNode);
        reverbNode.connect(reverbGain);
        reverbGain.connect(trackGain);
        
        trackGain.connect(masterLimiterRef.current!.masterGain);
        
        audioNodesRef.current[track.id] = { source, filters: { eqLow, eqMid, eqHigh, distortionNode, compressorNode, delayNode, delayFeedback, delayGain, reverbNode, reverbGain, dryGain, trackGain } };
      } catch (e) {
        console.error("Web audio init failed:", e);
      }
  };
  
  const applyEffects = (track: Track) => {
      const nodes = audioNodesRef.current[track.id]?.filters;
      if (nodes) {
         const now = masterCtxRef.current?.currentTime || 0;
         nodes.eqLow.gain.setTargetAtTime(track.eqLow, now, 0.05);
         nodes.eqMid.gain.setTargetAtTime(track.eqMid, now, 0.05);
         nodes.eqHigh.gain.setTargetAtTime(track.eqHigh, now, 0.05);
         
          // Distortion curve
          const n_samples = 44100;
          const curve = new Float32Array(n_samples);
          if (track.distortion > 0) {
             const k = track.distortion * 50;
             for (let i = 0 ; i < n_samples; ++i ) {
                 const x = i * 2 / n_samples - 1;
                 curve[i] = (1 + k) * x / (1 + k * Math.abs(x));
             }
          } else {
             // Linear identity curve for transparency
             for (let i = 0 ; i < n_samples; ++i ) {
                 curve[i] = i * 2 / n_samples - 1;
             }
          }
          nodes.distortionNode.curve = curve;

         // Compressor
         nodes.compressorNode.threshold.setTargetAtTime(-60 * track.compressor, now, 0.05);
         nodes.compressorNode.ratio.setTargetAtTime(1 + (19 * track.compressor), now, 0.05);

         // Delay 
         nodes.delayNode.delayTime.setTargetAtTime(0.4, now, 0.05); // fixed 400ms for rhythm
         nodes.delayFeedback.gain.setTargetAtTime(track.delay * 0.4, now, 0.05); 
         nodes.delayGain.gain.setTargetAtTime(track.delay * 0.5, now, 0.05);
         
         // Reverb Mix
         nodes.reverbGain.gain.setTargetAtTime(track.reverb * 0.8, now, 0.05);
         nodes.dryGain.gain.setTargetAtTime(1.0 - (track.reverb * 0.3), now, 0.05);
         
         nodes.trackGain.gain.setTargetAtTime(track.isMuted ? 0 : track.volume * 0.7, now, 0.05);
      }
  };

  useEffect(() => {
    tracks.forEach(applyEffects);
  }, [tracks]);

  const clearPlayTimeouts = () => {
    Object.values(playTimeoutsRef.current).forEach(clearTimeout);
    playTimeoutsRef.current = {};
  };

  const updatePlaybackState = async (playState: boolean, startTime: number = globalTime) => {
    if (playState && masterCtxRef.current?.state === 'suspended') {
      await masterCtxRef.current.resume();
      // Crucial stabilization delay for MediaElementSource logic
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    
    // Smooth master fade-in on start to prevent graininess/clicks
    if (playState && masterLimiterRef.current) {
       const now = masterCtxRef.current!.currentTime;
       masterLimiterRef.current.masterGain.gain.setValueAtTime(0, now);
       masterLimiterRef.current.masterGain.gain.linearRampToValueAtTime(1, now + 0.08);
    }

    setIsPlaying(playState);
    clearPlayTimeouts();

    if (playheadIntervalRef.current) {
      clearInterval(playheadIntervalRef.current);
      playheadIntervalRef.current = null;
    }

    if (playState) {
      playheadIntervalRef.current = setInterval(() => {
        setGlobalTime(prev => {
          const newTime = prev + 0.1;
          // check if we need to stop any tracks because they reached trimEnd
          tracks.forEach(t => {
             const limit = t.trimEnd || t.duration || 9999;
             const effectiveEndTime = t.offset + (limit - t.trimStart);
             if (newTime >= effectiveEndTime) {
                 audioElementsRef.current[t.id]?.pause();
             }
          });
          return newTime;
        });
      }, 100);

      Object.keys(audioElementsRef.current).forEach(trackId => {
        const audio = audioElementsRef.current[trackId];
        const track = tracks.find(t => t.id === trackId);
        if (!track) return;
        
        applyEffects(track);
        audio.volume = 1.0; // Let Web Audio trackGain handle the volume
        
        const trackStart = track.offset;
        const trackMediaLimit = track.trimEnd || track.duration || 9999;
        const trackEnd = track.offset + (trackMediaLimit - track.trimStart);

        if (startTime >= trackStart && startTime < trackEnd) {
          // Playhead is inside the visible track
          audio.currentTime = track.trimStart + (startTime - trackStart);
          audio.play().catch(e => console.error("Play error:", e));
        } else if (startTime < trackStart) {
          // Playhead is before the track
          audio.currentTime = track.trimStart;
          const timeToWait = trackStart - startTime;
          playTimeoutsRef.current[trackId] = setTimeout(() => {
            audio.play().catch(e => console.error(e));
          }, timeToWait * 1000);
        } else {
          audio.pause();
        }
      });
    } else {
      // Pause
      Object.keys(audioElementsRef.current).forEach(trackId => {
        audioElementsRef.current[trackId].pause();
      });
    }
  };

  useEffect(() => {
    const fetchProjectAndTracks = async () => {
      try {
        const res = await fetch(`${API_URL}/projects/${id}`);
        if (!res.ok) throw new Error("Not found");
        const data = await res.json();
        setProject(data);
        setTracks(data.tracks || []);
      } catch (err) {
        router.push("/dashboard");
      }
    };
    fetchProjectAndTracks();

    socketRef.current = io(SOCKET_URL);
    socketRef.current.emit("join_project", id);

    socketRef.current.on("track_updated", (mutation: any) => {
      if (mutation.type === "NEW_TRACK") {
        setTracks(prev => [...prev, mutation.track]);
      } else if (mutation.type === "UPDATE_TRACK") {
        setTracks(prev => prev.map(t => t.id === mutation.track.id ? { ...t, ...mutation.track } : t));
      } else if (mutation.type === "DELETE_TRACK") {
        setTracks(prev => prev.filter(t => t.id !== mutation.trackId));
      }
    });

    socketRef.current.on("play_state_sync", async (mutation: any) => {
      setGlobalTime(mutation.globalTime);
      await updatePlaybackState(mutation.isPlaying, mutation.globalTime);
    });

    socketRef.current.on("comment_updated", (data: any) => {
      if (data.type === "NEW_COMMENT") {
        setComments(prev => [...prev, data.comment]);
      }
    });

    // MIDI Setup
    if (navigator.requestMIDIAccess) {
      navigator.requestMIDIAccess().then(setMidiAccess).catch(e => console.error("MIDI Init Failed"));
    }

    return () => {
      socketRef.current?.disconnect();
      clearPlayTimeouts();
      if (playheadIntervalRef.current) clearInterval(playheadIntervalRef.current);
    };
  }, [id, router]);

  // Key Event Listener (Isolated from socket setup for reactivity)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName || '')) return;

      if (e.key.toLowerCase() === 's') {
        handleSplit();
      }
      if ((e.key === 'Backspace' || e.key === 'Delete') && selectedTrackId) {
        setDeleteModal({ isOpen: true, trackId: selectedTrackId });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedTrackId, tracks, globalTime, isPlaying]); // Reactive to core states

  useEffect(() => {
    tracks.forEach(track => {
      let audio = audioElementsRef.current[track.id];
      if (!audio && track.url) {
        audio = new Audio(`${SOCKET_URL}${track.url}`);
        audio.crossOrigin = "anonymous";
        audio.loop = false;
        
        audio.onerror = () => {
          console.error(`Audio element failed to load source: ${SOCKET_URL}${track.url}`);
        };

        audio.onloadedmetadata = () => {
           const dur = audio.duration;
           if (typeof dur === 'number' && isFinite(dur) && dur > 0 && !track.duration) {
               const safeDur = Math.round(dur * 100) / 100; // round to 2dp
               updateTrackBackend(track.id, { duration: safeDur, trimEnd: safeDur });
               setTracks(prev => prev.map(t => t.id === track.id ? { ...t, duration: safeDur, trimEnd: safeDur } : t));
           }
        };
        
        audioElementsRef.current[track.id] = audio;
        
        // Wait for user interaction or slight delay to init context
        audio.addEventListener('play', () => initWebAudioForTrack(track, audio), { once: true });
      }
      audio.volume = track.isMuted ? 0 : track.volume;
      applyEffects(track);
    });

    const trackIds = tracks.map(t => t.id);
    Object.keys(audioElementsRef.current).forEach(trackId => {
      if (!trackIds.includes(trackId)) {
        audioElementsRef.current[trackId].pause();
        delete audioElementsRef.current[trackId];
      }
    });
  }, [tracks]);

  useEffect(() => {
    if (!midiAccess) return;
    
    const onMIDIMessage = (message: any) => {
      const [status, note, velocity] = message.data;
      if (status === 144 && velocity > 0) { // Note on
        setActiveMidiNote(note);
        playMidiSynth(note, velocity);
      } else if (status === 128 || (status === 144 && velocity === 0)) { // Note off
        if (activeMidiNote === note) setActiveMidiNote(null);
      }
    };

    midiAccess.inputs.forEach((input: any) => {
      input.onmidimessage = onMIDIMessage;
    });
  }, [midiAccess]);

  const playMidiSynth = (note: number, velocity: number) => {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    const freq = 440 * Math.pow(2, (note - 69) / 12);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    
    gain.gain.setValueAtTime(velocity / 127, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  };

  const audioBufferToWav = (buffer: AudioBuffer): Blob => {
    const numOfChan = buffer.numberOfChannels;
    const length = buffer.length * numOfChan * 2 + 44;
    const bufferArr = new ArrayBuffer(length);
    const view = new DataView(bufferArr);
    let offset = 0, pos = 0;

    const setUint16 = (data: number) => { view.setUint16(pos, data, true); pos += 2; };
    const setUint32 = (data: number) => { view.setUint32(pos, data, true); pos += 4; };

    setUint32(0x46464952); // "RIFF"
    setUint32(length - 8);
    setUint32(0x45564157); // "WAVE"
    setUint32(0x20746d66); // "fmt "
    setUint32(16);
    setUint16(1);
    setUint16(numOfChan);
    setUint32(buffer.sampleRate);
    setUint32(buffer.sampleRate * 2 * numOfChan);
    setUint16(numOfChan * 2);
    setUint16(16);
    setUint32(0x61746164); // "data"
    setUint32(length - pos - 4);

    const channels = [];
    for(let i = 0; i < buffer.numberOfChannels; i++) channels.push(buffer.getChannelData(i));

    while(pos < length) {
      for(let i = 0; i < numOfChan; i++) {
        let sample = Math.max(-1, Math.min(1, channels[i][offset]));
        sample = (sample < 0 ? sample * 0x8000 : sample * 0x7FFF);
        view.setInt16(pos, sample, true);
        pos += 2;
      }
      offset++;
    }
    return new Blob([bufferArr], { type: 'audio/wav' });
  };

  const processAI = async (trackId: string, task: string) => {
    const track = tracks.find(t => t.id === trackId);
    if (!track) return;

    try {
      const response = await fetch(`${SOCKET_URL}${track.url}`);
      const arrayBuffer = await response.arrayBuffer();
      const tempCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const audioBuffer = await tempCtx.decodeAudioData(arrayBuffer);
      const wavBlob = audioBufferToWav(audioBuffer);
      const file = new File([wavBlob], `input.wav`, { type: 'audio/wav' });

      const formData = new FormData();
      formData.append('file', file);
      formData.append('task', task);

      const aiRes = await fetch(`http://localhost:8000/api/ai/process`, {
        method: 'POST',
        body: formData
      });
      const data = await aiRes.json();

      if (data.success) {
        // Upload processed file back to our server
        const procBlobResponse = await fetch(data.processedUrl);
        if (!procBlobResponse.ok) {
           throw new Error(`AI processing result download failed with status ${procBlobResponse.status}`);
        }
        const procBlob = await procBlobResponse.blob();
        
        // Final sanity check: if the blob is too small, it's probably not an audio file
        if (procBlob.size < 1000) {
           throw new Error("AI service returned a file that is too small to be audio. Check AI service logs.");
        }

        const procFile = new File([procBlob], `AI-${task}-${track.name}.wav`, { type: 'audio/wav' });
        await performUpload(procFile, `AI-${task}-${track.name}`);
        setAiAlert({ isOpen: true, message: `AI ${task.replace('_', ' ')} completed successfully!` });
      }
    } catch (e) {
      console.error("AI service failure:", e);
      setAiAlert({ isOpen: true, title: "AI Service Error", message: "AI Service not connected. Ensure FastAPI is running on port 8000.", isError: true });
    }
  };

  const handleExportMaster = async () => {
    if (tracks.length === 0) return;
    setExporting(true);
    try {
      const totalDur = tracks.reduce((max, t) => {
        const d = (t.trimEnd || t.duration || 0) - t.trimStart;
        return Math.max(max, t.offset + d);
      }, 0);
      
      const offlineCtx = new ((window as any).OfflineAudioContext || (window as any).webkitOfflineAudioContext)(2, Math.max(1, totalDur) * 44100, 44100);
      
      for (const track of tracks) {
        const res = await fetch(`${SOCKET_URL}${track.url}`);
        const ab = await res.arrayBuffer();
        const audioBuffer = await offlineCtx.decodeAudioData(ab);
        
        const source = offlineCtx.createBufferSource();
        source.buffer = audioBuffer;
        
        const gain = offlineCtx.createGain();
        gain.gain.value = track.isMuted ? 0 : track.volume;
        
        // Approx EQ for master export
        const eqL = offlineCtx.createBiquadFilter(); eqL.type = 'lowshelf'; eqL.frequency.value = 320; eqL.gain.value = track.eqLow;
        const eqM = offlineCtx.createBiquadFilter(); eqM.type = 'peaking'; eqM.frequency.value = 1000; eqM.Q.value = 0.5; eqM.gain.value = track.eqMid;
        const eqH = offlineCtx.createBiquadFilter(); eqH.type = 'highshelf'; eqH.frequency.value = 3200; eqH.gain.value = track.eqHigh;
        
        source.connect(eqL); eqL.connect(eqM); eqM.connect(eqH); eqH.connect(gain);
        gain.connect(offlineCtx.destination);
        
        const startOffset = track.trimStart;
        const duration = (track.trimEnd || track.duration || audioBuffer.duration) - track.trimStart;
        source.start(offlineCtx.currentTime + track.offset, startOffset, duration);
      }
      
      const renderedBuffer = await offlineCtx.startRendering();
      const wavBlob = audioBufferToWav(renderedBuffer);
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project?.title || 'Master'}_Mixdown.wav`;
      a.click();
    } catch (e) {
      console.error("Export failed:", e);
      setAiAlert({ isOpen: true, title: "Export Failed", message: "Export failed. Please check console for details.", isError: true });
    } finally {
      setExporting(false);
    }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setAiAlert({ isOpen: true, message: "Project collaboration link copied to clipboard!" });
  };

  const handleInvite = async () => {
    if (!colsModal.email) return;
    setColsModal(prev => ({ ...prev, loading: true }));
    try {
      const res = await fetch(`${API_URL}/projects/${id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: colsModal.email })
      });
      
      const contentType = res.headers.get("content-type");
      if (res.ok && contentType && contentType.includes("application/json")) {
        const data = await res.json();
        setProject((prev: any) => ({ ...prev, members: [...(prev.members || []), data] }));
        setColsModal({ isOpen: true, email: "", loading: false });
        setAiAlert({ isOpen: true, message: `Collaborator ${colsModal.email} added successfully!` });
      } else {
        const errorText = await res.text();
        let errorMessage = "Failed to invite";
        try {
           const errorData = JSON.parse(errorText);
           errorMessage = errorData.error || errorMessage;
        } catch(e) {
           errorMessage = `Server error (${res.status}). Ensure backend is updated.`;
        }
        setAiAlert({ isOpen: true, title: "Invite Error", message: errorMessage, isError: true });
        setColsModal(prev => ({ ...prev, loading: false }));
      }
    } catch (err) {
      setAiAlert({ isOpen: true, title: "Connection Error", message: "Could not connect to the invitation server.", isError: true });
      setColsModal(prev => ({ ...prev, loading: false }));
    }
  };

  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        audioChunksRef.current = [];

        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) audioChunksRef.current.push(event.data);
        };

        mediaRecorder.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const file = new File([audioBlob], `Recording-${new Date().toLocaleTimeString()}.webm`, { type: 'audio/webm' });
          await performUpload(file, "Recorded Audio");
          stream.getTracks().forEach(track => track.stop());
        };

        mediaRecorder.start();
        setIsRecording(true);
        if (!isPlaying) {
            updatePlaybackState(true, globalTime);
        }
      } catch (err) {
        console.error("Microphone access:", err);
        setAiAlert({ isOpen: true, title: "Microphone Error", message: "Microphone access is required for recording.", isError: true });
      }
    }
  };

  const togglePlay = async () => {
    if (tracks.length === 0 && !isRecording) return;
    const nextState = !isPlaying;
    await updatePlaybackState(nextState, globalTime);
    socketRef.current?.emit("play_state_change", { projectId: id, isPlaying: nextState, globalTime });
  };

  const handleSeek = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left + timelineRef.current.scrollLeft;
    const effectiveX = Math.max(0, clickX);
    const newTime = parseFloat((effectiveX / PIXELS_PER_SECOND).toFixed(2));
    
    setGlobalTime(newTime);
    
    if (isPlaying) {
       await updatePlaybackState(true, newTime);
       socketRef.current?.emit("play_state_change", { projectId: id, isPlaying: true, globalTime: newTime });
    } else {
       socketRef.current?.emit("play_state_change", { projectId: id, isPlaying: false, globalTime: newTime });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await performUpload(file, file.name);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const performUpload = async (file: File, trackName: string) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("projectId", id);
      formData.append("name", trackName);
      formData.append("offset", globalTime.toString());

      const res = await fetch(`${API_URL}/tracks/upload`, { method: "POST", body: formData });
      const newTrack = await res.json();
      
      newTrack.offset = globalTime;
      setTracks(prev => [...prev, newTrack]);
      updateTrackBackend(newTrack.id, { offset: globalTime });
      socketRef.current?.emit("track_mutation", { projectId: id, type: "NEW_TRACK", track: newTrack });
    } catch (error) {
      console.error(error);
    } finally {
      setUploading(false);
    }
  };

  const updateTrackBackend = async (trackId: string, updates: any) => {
    try {
      await fetch(`${API_URL}/tracks/${trackId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
    } catch (e) {
      console.error("Failed to update track");
    }
  };

  const handleTrackUpdate = (track: Track, updates: Partial<Track>) => {
    const updated = { ...track, ...updates } as Track;
    setTracks(prev => prev.map(t => t.id === track.id ? updated : t));
    updateTrackBackend(track.id, updates);
    socketRef.current?.emit("track_mutation", { projectId: id, type: "UPDATE_TRACK", track: updated });
    
    // Auto sync
    if (isPlaying && ('offset' in updates || 'trimStart' in updates || 'trimEnd' in updates)) {
        updatePlaybackState(true, globalTime);
    }
  };

  const handleSplit = async () => {
    // Find the track at the current playhead
    const targetTrack = tracks.find(t => {
      const dur = t.trimEnd || t.duration || 0;
      const endOffset = t.offset + (dur - t.trimStart);
      return globalTime >= t.offset && globalTime <= endOffset;
    });

    if (!targetTrack) return;

    const splitPointInMedia = globalTime - targetTrack.offset + targetTrack.trimStart;
    const originalTrimEnd = targetTrack.trimEnd || targetTrack.duration || 0;

    // 1. Update original track trimEnd
    handleTrackUpdate(targetTrack, { trimEnd: splitPointInMedia });

    // 2. Create new track (the second half)
    try {
      const res = await fetch(`${API_URL}/tracks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: id,
          name: `${targetTrack.name} (split)`,
          url: targetTrack.url,
          offset: globalTime,
          trimStart: splitPointInMedia,
          trimEnd: originalTrimEnd,
          volume: targetTrack.volume,
          color: targetTrack.color
        })
      });
      const newTrack = await res.json();
      setTracks(prev => [...prev, newTrack]);
      socketRef.current?.emit("track_mutation", { projectId: id, type: "NEW_TRACK", track: newTrack });
    } catch (e) {
      console.error("Split failed");
    }
  };

  const handleAddComment = async () => {
    if (!commentText.trim()) return;
    try {
      const res = await fetch(`${API_URL}/projects/${id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id,
          text: commentText,
          timestamp: commentInput.timestamp
        })
      });
      const newComment = await res.json();
      setComments(prev => [...prev, newComment]);
      socketRef.current?.emit("comment_mutation", { projectId: id, type: "NEW_COMMENT", comment: newComment });
      setCommentInput({ isOpen: false, timestamp: 0 });
      setCommentText("");
    } catch (e) {
      console.error("Failed to add comment");
    }
  };

  const executeDelete = async () => {
    if (!deleteModal.trackId) return;
    try {
      await fetch(`${API_URL}/tracks/${deleteModal.trackId}`, { method: 'DELETE' });
      setTracks(prev => prev.filter(t => t.id !== deleteModal.trackId));
      socketRef.current?.emit("track_mutation", { projectId: id, type: "DELETE_TRACK", trackId: deleteModal.trackId });
      setDeleteModal({ isOpen: false, trackId: null });
    } catch (e) {
      console.error("Failed to delete track");
    }
  };

  if (!project) {
    return (
      <ProtectedRoute>
        <div className="flex h-screen items-center justify-center bg-[#0a0a0a] text-white">
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
            <p className="text-foreground/50 animate-pulse font-medium">Loading SonicFlow Project...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="flex flex-col h-screen bg-[#0a0a0a] text-foreground overflow-hidden font-sans">
        <header className="h-16 border-b border-border glass flex items-center justify-between px-6 shrink-0 z-10">
          <div className="flex items-center gap-4">
            <button onClick={() => router.push("/dashboard")} className="text-foreground/50 hover:text-white transition-colors text-sm font-medium">
              &larr; Dashboard
            </button>
            <div className="h-6 w-px bg-border" />
            <h1 className="font-bold text-lg truncate max-w-[200px]">{project.title}</h1>
            <span className="text-xs bg-surface-hover px-2 py-1 rounded text-foreground/70 border border-border">{project.bpm} BPM</span>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="bg-surface rounded-full flex items-center p-1 border border-border shadow-inner">
              <button 
                onClick={() => { setGlobalTime(0); if(isPlaying) updatePlaybackState(true, 0); }} 
                className="p-2 hover:bg-surface-hover rounded-full transition-colors text-foreground/70 hover:text-white"
              >
                <SkipBack size={20} fill="currentColor" />
              </button>
              <button 
                onClick={togglePlay}
                className="p-3 bg-primary hover:bg-primary-hover text-white rounded-full transition-colors shadow-[0_0_15px_rgba(139,92,246,0.5)] mx-1"
              >
                {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" className="ml-0.5" />}
              </button>
              <button 
                onClick={toggleRecording}
                className={`p-2 rounded-full transition-colors ${isRecording ? 'bg-red-500 text-white animate-pulse shadow-[0_0_15px_rgba(239,68,68,0.8)]' : 'hover:bg-surface-hover text-red-500 hover:text-red-400'}`}
              >
                <Mic size={20} />
              </button>
              <div className="w-px h-4 bg-white/10 mx-1" />
              <button 
                onClick={handleSplit}
                className="p-2 hover:bg-surface-hover rounded-full transition-colors text-foreground/70 hover:text-white"
                title="Split track at playhead (S)"
              >
                <Scissors size={20} />
              </button>
            </div>
            <div className="text-sm font-mono text-primary font-bold bg-primary/10 px-3 py-1 rounded">
               {Math.floor(globalTime / 60)}:{(Math.floor(globalTime) % 60).toString().padStart(2, '0')}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={() => setShowChat(!showChat)}
              className={`p-2 glass rounded-lg transition-colors border ${showChat ? 'text-primary border-primary bg-primary/10' : 'text-foreground/50 border-border hover:text-white'}`}
              title="Toggle Chat"
            >
              <Send size={20} />
            </button>
            <button 
              onClick={() => setColsModal({ ...colsModal, isOpen: true })}
              className="p-2 glass rounded-lg border border-border text-foreground/50 hover:text-white hover:bg-white/5 transition-colors group relative"
              title="Project Collaborators"
            >
              <div className="flex -space-x-2">
                <div className="w-5 h-5 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center text-[10px] text-primary font-bold">
                  {project?.members?.length || 1}
                </div>
              </div>
            </button>
            <button 
              onClick={handleShare}
              className="p-2 glass rounded-lg border border-border text-foreground/50 hover:text-white hover:bg-white/5 transition-colors"
              title="Share Project"
            >
              <Share2 size={20} />
            </button>
            <button 
              onClick={handleExportMaster}
              disabled={exporting}
              className={`flex items-center gap-2 px-4 py-2 glass rounded-lg font-bold border transition-all ${exporting ? 'text-foreground/20 border-border cursor-not-allowed' : 'text-primary border-primary/50 hover:bg-primary/10 hover:border-primary shadow-[0_0_15px_rgba(139,92,246,0.1)]'}`}
            >
              {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              {exporting ? 'Rendering...' : 'Export Mixdown'}
            </button>
            <button 
              onClick={() => { logout(); router.push('/login'); }}
              className="p-2 glass rounded-lg text-red-500 hover:text-red-400 hover:bg-red-500/10 transition-colors border border-border"
            >
              <LogOut size={20} />
            </button>
          </div>
        </header>

        <div className="flex-1 flex overflow-hidden">
          {/* TRACKS PANEL */}
          <div className="w-80 border-r border-border bg-[#050505] flex flex-col overflow-y-auto shrink-0 z-30 shadow-xl relative">
            <div className="p-4 border-b border-border flex justify-between items-center sticky top-0 bg-[#050505]/90 backdrop-blur-md z-40">
              <span className="font-semibold text-xs text-foreground/50 uppercase tracking-widest">Tracks</span>
              <div>
                <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="audio/*" className="hidden" />
                <button 
                  onClick={() => fileInputRef.current?.click()} disabled={uploading}
                  className="text-primary hover:text-primary-hover p-1.5 rounded-md bg-primary/10 hover:bg-primary/20 transition-colors border border-primary/20"
                >
                  <Upload size={16} className={uploading ? "animate-pulse" : ""} />
                </button>
              </div>
            </div>
            
            <div className="flex flex-col pb-20">
              {tracks.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-foreground/20 italic text-sm">No tracks yet. Upload or record!</div>
              ) : (
                tracks.map((track, idx) => (
                  <div 
                    key={track.id || `track-side-${idx}`} 
                    onClickCapture={() => setSelectedTrackId(track.id)}
                    className={`h-32 border-b border-border/50 p-3 flex flex-col justify-between group relative overflow-hidden shrink-0 transition-colors cursor-pointer ${selectedTrackId === track.id ? 'bg-primary/10 ring-2 ring-inset ring-primary' : 'bg-[#0f0f0f]'}`}
                  >
                    <div className="absolute left-0 top-0 bottom-0 w-1 opacity-50 transition-opacity group-hover:opacity-100" style={{ backgroundColor: track.color }} />
                    
                    <div className="flex items-center justify-between pl-2">
                       <span className="text-xs font-semibold truncate text-foreground/90 pr-2">{track.name}</span>
                       <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => setEffectsModal({ isOpen: true, trackId: track.id })} className="text-foreground/50 hover:text-white p-1 hover:bg-white/10 rounded" title="Effects & EQ">
                          <Sliders size={14} />
                        </button>
                        <a 
                          href={`${SOCKET_URL}${track.url}`} 
                          download={`${track.name}.wav`}
                          className="text-foreground/50 hover:text-white p-1 hover:bg-white/10 rounded" 
                          title="Download Track"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Download size={14} />
                        </a>
                        <button onClick={() => setDeleteModal({ isOpen: true, trackId: track.id })} className="text-red-500 hover:bg-red-500/20 p-1 rounded" title="Delete Track">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    
                    <div className="flex flex-col gap-2 mt-2 pl-2">
                      <div className="flex items-center gap-2">
                         <button 
                           onClick={() => handleTrackUpdate(track, { isMuted: !track.isMuted })}
                           className={`w-7 h-7 rounded text-[10px] font-bold transition-all border shrink-0 ${track.isMuted ? 'bg-red-500 text-white border-red-600' : 'bg-[#1a1a1a] border-border text-foreground/50'}`}
                         >M</button>
                         <div className="flex-1 flex items-center gap-2 bg-[#1a1a1a] rounded px-2 py-1 border border-border">
                           <Volume2 size={12} className="text-foreground/50 shrink-0" />
                           <input type="range" min="0" max="1" step="0.01" value={track.volume} onChange={(e) => handleTrackUpdate(track, { volume: parseFloat(e.target.value) })} className="w-full h-1 bg-[#2a2a2a] rounded-full appearance-none cursor-pointer accent-primary outline-none" />
                         </div>
                      </div>
                      
                      <div className="flex items-center justify-between text-[10px] text-foreground/40 font-mono">
                         <span>Dur: {((track.trimEnd || track.duration || 0) - track.trimStart).toFixed(1)}s</span>
                         <div className="flex gap-2">
                            <span title="Filters applied">{track.eqHigh !== 0 || track.eqMid !== 0 || track.eqLow !== 0 ? 'EQ' : ''}</span>
                            <span title="Effects applied">{track.reverb > 0 || track.delay > 0 || track.compressor > 0 || track.distortion > 0 ? 'FX' : ''}</span>
                         </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* TIMELINE */}
          <div className="flex-1 bg-[#111111] relative overflow-auto overflow-x-auto" 
               style={{ 
                 backgroundImage: 'linear-gradient(#1a1a1a 1px, transparent 1px), linear-gradient(90deg, rgba(139, 92, 246, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px)', 
                 backgroundSize: `100% 128px, ${PIXELS_PER_SECOND * 30}px 100%, ${PIXELS_PER_SECOND}px 100%` 
               }}
               ref={timelineRef}
               onClick={(e) => { handleSeek(e); setSelectedTrackId(null); }}
          >
            {/* Ruler with 5s ticks and 30s major labels */}
            <div className="h-8 border-b border-border sticky top-0 bg-[#0a0a0a]/80 backdrop-blur-md z-10 text-[10px] text-foreground/40 flex shadow-md cursor-pointer">
              {Array.from({ length: 300 }).map((_, i) => {
                const timeInSeconds = i * 5;
                const isMajor = timeInSeconds % 30 === 0;
                return (
                  <div key={i} 
                    className={`shrink-0 border-l ${isMajor ? 'border-primary' : 'border-border/30'} pl-1 py-1 hover:bg-white/5 transition-colors relative h-full`} 
                    style={{ width: PIXELS_PER_SECOND * 5 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setCommentInput({ isOpen: true, timestamp: timeInSeconds });
                    }}
                    title="Click to add comment"
                  >
                     {isMajor ? <span className="text-white font-bold bg-primary px-1.5 rounded-sm shadow-md">{timeInSeconds}s</span> : ''}
                     {comments.filter(c => Math.floor(c.timestamp) === timeInSeconds).map(c => (
                       <div key={c.id} className="absolute top-1 right-1 w-1.5 h-1.5 bg-yellow-500 rounded-full shadow-[0_0_5px_rgba(234,179,8,1)]" title={`${c.user.email}: ${c.text}`} />
                     ))}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col relative w-fit min-w-full pb-32 pt-0.5">
              {/* Playhead */}
              <div className={`absolute top-0 bottom-0 w-px bg-primary z-20 shadow-[0_0_15px_rgba(139,92,246,1)] pointer-events-none`} style={{ transform: `translateX(${globalTime * PIXELS_PER_SECOND}px)` }}>
                 <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[8px] border-t-primary absolute -top-1 -translate-x-[5.5px]" />
              </div>

              {tracks.map((track, idx) => {
                const safeDuration = (typeof track.duration === 'number' && isFinite(track.duration) && track.duration > 0) ? track.duration : null;
                const safeTrimStart = (typeof track.trimStart === 'number' && isFinite(track.trimStart)) ? track.trimStart : 0;
                const safeTrimEnd = (typeof track.trimEnd === 'number' && isFinite(track.trimEnd) && track.trimEnd > 0) ? track.trimEnd : null;
                const safeOffset = (typeof track.offset === 'number' && isFinite(track.offset)) ? track.offset : 0;

                const totalDur = safeDuration ? Math.max(safeDuration, 5) : 10;
                const endLimit = safeTrimEnd ?? totalDur;
                const visibleDur = Math.max(endLimit - safeTrimStart, 1);
                const trackWidth = Math.round(visibleDur * PIXELS_PER_SECOND);
                const trackX = Math.round(safeOffset * PIXELS_PER_SECOND);
                const wavebarCount = Math.max(Math.floor(trackWidth / 4), 1);
                
                return (
                  <div key={track.id || `track-time-${idx}`} className="h-32 border-b border-border/30 relative flex items-center w-[12000px]">
                    <motion.div 
                      drag="x"
                      dragConstraints={{ left: 0, right: 10000 }}
                      dragMomentum={false}
                      onDragEnd={(e, info) => {
                         const newOffset = Math.max(0, track.offset + (info.offset.x / PIXELS_PER_SECOND));
                         handleTrackUpdate(track, { offset: parseFloat(newOffset.toFixed(2)) });
                      }}
                      initial={{ x: trackX }}
                      animate={{ x: trackX }}
                      onClick={(e) => { e.stopPropagation(); setSelectedTrackId(track.id); }}
                      className={`absolute h-28 rounded-md opacity-90 border shadow-inner flex overflow-hidden cursor-grab active:cursor-grabbing z-10 hover:brightness-110 transition-shadow ${selectedTrackId === track.id ? 'ring-4 ring-primary ring-opacity-100 border-white' : 'border-white/20'}`}
                      style={{ backgroundColor: track.color, width: `${trackWidth}px` }}
                    >
                      <div className="absolute left-0 top-0 bottom-0 w-3 bg-black/40 hover:bg-white/30 cursor-ew-resize z-20 flex items-center justify-center font-bold text-white/50 text-[10px]"
                           onClick={(e) => {
                              e.stopPropagation();
                              const newTrim = Math.min(track.trimStart + 1, endLimit - 1);
                              handleTrackUpdate(track, { trimStart: newTrim, offset: track.offset + 1 });
                           }}
                      >&lt;</div>
                      
                      <div className="absolute right-0 top-0 bottom-0 w-3 bg-black/40 hover:bg-white/30 cursor-ew-resize z-20 flex items-center justify-center font-bold text-white/50 text-[10px]"
                           onClick={(e) => {
                              e.stopPropagation();
                              const newTrimEnd = Math.max(endLimit - 1, track.trimStart + 1);
                              handleTrackUpdate(track, { trimEnd: newTrimEnd });
                           }}
                      >&gt;</div>

                      <div className="w-full h-full flex items-center opacity-40 overflow-hidden px-4 gap-[2px] pointer-events-none" style={{ mixBlendMode: 'overlay' }}>
                        {Array.from({ length: wavebarCount }).map((_, i) => (
                          <div key={i} className="w-[2px] bg-white rounded-t-full rounded-b-full shrink-0" style={{ height: `${Math.max(10, Math.sin(i * 0.2) * 40 + 50 + Math.random() * 30)}%` }} />
                        ))}
                      </div>
                      <span className="absolute bottom-1 left-4 text-[9px] font-bold text-white/50">{track.name}</span>
                    </motion.div>
                  </div>
                );
              })}
            </div>
          </div>
          
          {showChat && user && (
            <Chat socket={socketRef.current} projectId={id} currentUser={user as any} />
          )}
        </div>

        {/* MODALS */}
        <AnimatePresence>
          {deleteModal.isOpen && (
            <div key="delete-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-[#0a0a0a] border border-red-500/20 shadow-[0_0_40px_rgba(239,68,68,0.15)] rounded-2xl w-full max-w-md p-6 relative">
                <button onClick={() => setDeleteModal({ isOpen: false, trackId: null })} className="absolute top-4 right-4 text-foreground/50 hover:text-white transition-colors"><X size={20} /></button>
                <div className="flex items-center gap-4 mb-4 text-red-500">
                  <div className="p-3 bg-red-500/10 rounded-full border border-red-500/20"><AlertOctagon size={28} /></div>
                  <h2 className="text-2xl font-bold">Delete Track?</h2>
                </div>
                <p className="text-foreground/70 mb-8 leading-relaxed">This action cannot be undone. The audio track will be permanently removed from this project immediately.</p>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setDeleteModal({ isOpen: false, trackId: null })} className="px-5 py-2.5 rounded-lg font-medium hover:bg-white/10 text-foreground/80">Cancel</button>
                  <button onClick={executeDelete} className="px-5 py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-lg font-semibold shadow-lg">Yes, Delete it</button>
                </div>
              </motion.div>
            </div>
          )}

          {commentInput.isOpen && (
            <div key="comment-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-[#0a0a0a] border border-yellow-500/20 shadow-[0_0_40px_rgba(234,179,8,0.15)] rounded-2xl w-full max-w-sm p-6 relative">
                <button onClick={() => setCommentInput({ isOpen: false, timestamp: 0 })} className="absolute top-4 right-4 text-foreground/50 hover:text-white transition-colors"><X size={20} /></button>
                <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <span className="p-2 bg-yellow-500/10 rounded-lg text-yellow-500"><Send size={18} /></span>
                  Comment @ {commentInput.timestamp}s
                </h2>
                <textarea 
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Share a feedback or note..."
                  className="w-full bg-[#1a1a1a] border border-border rounded-xl p-3 text-sm focus:outline-none focus:border-yellow-500 min-h-[100px] mb-4"
                  autoFocus
                />
                <div className="flex justify-end">
                  <button 
                    onClick={handleAddComment}
                    className="px-6 py-2 bg-yellow-500 hover:bg-yellow-600 text-black font-bold rounded-lg transition-all"
                  >Post Comment</button>
                </div>
              </motion.div>
            </div>
          )}

          {effectsModal.isOpen && (
            <div key="effects-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-[#0a0a0a] border border-primary/20 shadow-[0_0_40px_rgba(139,92,246,0.15)] rounded-2xl w-full max-w-lg p-6 relative">
                <button onClick={() => setEffectsModal({ isOpen: false, trackId: null })} className="absolute top-4 right-4 text-foreground/50 hover:text-white transition-colors"><X size={20} /></button>
                <div className="flex items-center gap-3 mb-6">
                  <Sliders className="text-primary" size={24} />
                  <h2 className="text-xl font-bold">Track Effects & EQ</h2>
                </div>
                {tracks.find(t => t.id === effectsModal.trackId) && (() => {
                  const trk = tracks.find(t => t.id === effectsModal.trackId)!;
                  return (
                    <div className="space-y-6">
                      <div className="space-y-4">
                        <h3 className="text-sm font-bold text-foreground/60 uppercase tracking-widest border-b border-border pb-2">Equalizer</h3>
                        <div className="grid grid-cols-3 gap-4">
                          {[
                            { label: 'High', field: 'eqHigh', min: -20, max: 20 },
                            { label: 'Mid', field: 'eqMid', min: -20, max: 20 },
                            { label: 'Low', field: 'eqLow', min: -20, max: 20 }
                          ].map(eq => (
                            <div key={eq.field} className="flex flex-col items-center p-3 bg-white/5 rounded-lg border border-white/5">
                              <span className="text-xs mb-2 text-foreground/70">{eq.label}</span>
                              <input type="range" min={eq.min} max={eq.max} step="1" 
                                value={(trk as any)[eq.field]} 
                                onChange={(e) => handleTrackUpdate(trk, { [eq.field]: parseFloat(e.target.value) })}
                                className="w-1 bg-[#2a2a2a] rounded-full appearance-none cursor-pointer accent-primary outline-none"
                                style={{ transform: 'rotate(-90deg)', width: '60px', marginTop: '25px', marginBottom: '25px' }}
                              />
                              <span className="text-xs text-primary font-mono">{(trk as any)[eq.field]} dB</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-4 pt-2">
                        <h3 className="text-sm font-bold text-foreground/60 uppercase tracking-widest border-b border-border pb-2">Effects</h3>
                        <div className="grid grid-cols-2 gap-6">
                           <div className="flex flex-col gap-2">
                             <div className="flex justify-between text-xs">
                               <span className="text-foreground/70">Reverb</span>
                               <span className="text-primary font-mono">{(trk.reverb * 100).toFixed(0)}%</span>
                             </div>
                             <input type="range" min="0" max="1" step="0.05" value={trk.reverb} onChange={(e) => handleTrackUpdate(trk, { reverb: parseFloat(e.target.value) })} className="w-full h-1.5 bg-[#2a2a2a] rounded-full appearance-none cursor-pointer accent-primary" />
                           </div>
                           <div className="flex flex-col gap-2">
                             <div className="flex justify-between text-xs">
                               <span className="text-foreground/70">Delay</span>
                               <span className="text-primary font-mono">{(trk.delay * 100).toFixed(0)}%</span>
                             </div>
                             <input type="range" min="0" max="1" step="0.05" value={trk.delay} onChange={(e) => handleTrackUpdate(trk, { delay: parseFloat(e.target.value) })} className="w-full h-1.5 bg-[#2a2a2a] rounded-full appearance-none cursor-pointer accent-primary" />
                           </div>
                           <div className="flex flex-col gap-2">
                             <div className="flex justify-between text-xs">
                               <span className="text-foreground/70">Compressor</span>
                               <span className="text-primary font-mono">{(trk.compressor * 100).toFixed(0)}%</span>
                             </div>
                             <input type="range" min="0" max="1" step="0.05" value={trk.compressor} onChange={(e) => handleTrackUpdate(trk, { compressor: parseFloat(e.target.value) })} className="w-full h-1.5 bg-[#2a2a2a] rounded-full appearance-none cursor-pointer accent-primary" />
                           </div>
                           <div className="flex flex-col gap-2">
                             <div className="flex justify-between text-xs">
                               <span className="text-foreground/70">Distortion</span>
                               <span className="text-primary font-mono">{(trk.distortion * 100)}%</span>
                             </div>
                             <input type="range" min="0" max="1" step="0.05" value={trk.distortion} onChange={(e) => handleTrackUpdate(trk, { distortion: parseFloat(e.target.value) })} className="w-full h-1.5 bg-[#2a2a2a] rounded-full appearance-none cursor-pointer accent-primary" />
                           </div>
                        </div>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-border">
                        <h3 className="text-sm font-bold text-foreground/60 uppercase tracking-widest pb-2">AI Processing</h3>
                        <div className="flex gap-3">
                          <button onClick={() => processAI(trk.id, 'noise_cleaning')} className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg py-3 text-xs font-bold transition-all flex flex-col items-center gap-1">
                            <Volume2 size={16} className="text-primary" />
                            Clean Noise
                          </button>
                          <button onClick={() => processAI(trk.id, 'vocal_removal')} className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg py-3 text-xs font-bold transition-all flex flex-col items-center gap-1">
                            <Mic size={16} className="text-primary" />
                            Vocal Removal
                          </button>
                        </div>
                      </div>
                      
                      <p className="text-xs text-foreground/40 italic mt-4 text-center">Changes are applied immediately via Web Audio API.</p>
                    </div>
                  );
                })()}
              </motion.div>
            </div>
          )}

          {colsModal.isOpen && (
            <div key="cols-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-[#0a0a0a] border border-primary/20 shadow-[0_0_40px_rgba(139,92,246,0.15)] rounded-2xl w-full max-w-md p-6 relative">
                <button onClick={() => setColsModal({ ...colsModal, isOpen: false })} className="absolute top-4 right-4 text-foreground/50 hover:text-white transition-colors"><X size={20} /></button>
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 bg-primary/20 rounded-lg text-primary"><Share2 size={24} /></div>
                  <h2 className="text-xl font-bold">Project Collaborators</h2>
                </div>
                
                <div className="space-y-4 mb-8">
                   <div className="flex gap-2">
                     <input 
                       type="email" 
                       placeholder="Enter email to invite..." 
                       value={colsModal.email}
                       onChange={(e) => setColsModal({ ...colsModal, email: e.target.value })}
                       className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-sm focus:border-primary outline-none"
                     />
                     <button 
                       onClick={handleInvite}
                       disabled={colsModal.loading}
                       className="px-4 py-3 bg-primary text-white font-bold rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50"
                     >
                       {colsModal.loading ? <Loader2 className="animate-spin" size={20} /> : 'Invite'}
                     </button>
                   </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-foreground/50 uppercase tracking-widest">Active Members</h3>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                    {project?.members?.map((member: ProjectMember, idx: number) => (
                      <div key={member.id || `member-${idx}`} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/40 to-purple-600/40 flex items-center justify-center text-xs font-bold text-white uppercase">
                            {member.user.email[0]}
                          </div>
                          <div>
                            <div className="text-sm font-medium">{member.user.email}</div>
                            <div className="text-[10px] text-foreground/50 capitalize">{member.role}</div>
                          </div>
                        </div>
                        {member.userId === user?.id && <span className="text-[10px] bg-primary/20 text-primary px-2 py-0.5 rounded-full font-bold">You</span>}
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </div>
          )}

          {aiAlert.isOpen && (
            <div key="ai-alert-modal" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} className={`bg-[#050505] border ${aiAlert.isError ? 'border-red-500/30 shadow-[0_0_50px_rgba(239,68,68,0.2)]' : 'border-primary/30 shadow-[0_0_50px_rgba(139,92,246,0.2)]'} rounded-2xl w-full max-w-sm p-8 text-center relative overflow-hidden`}>
                <div className={`absolute top-0 left-0 w-full h-1 ${aiAlert.isError ? 'bg-red-500' : 'bg-primary'} animate-pulse`} />
                <div className={`w-16 h-16 ${aiAlert.isError ? 'bg-red-500/20 border-red-500/30' : 'bg-primary/20 border-primary/30'} rounded-full flex items-center justify-center mx-auto mb-6 border shadow-lg`}>
                  {aiAlert.isError ? <AlertOctagon className="text-red-500" size={32} /> : <Settings className="text-primary animate-[spin_3s_linear_infinite]" size={32} />}
                </div>
                <h2 className="text-xl font-bold text-white mb-3">{aiAlert.title || (aiAlert.isError ? "Notification" : "AI Task Complete")}</h2>
                <p className="text-foreground/70 mb-8 text-sm leading-relaxed">{aiAlert.message}</p>
                <button 
                  onClick={() => setAiAlert({ ...aiAlert, isOpen: false })}
                  className={`w-full py-3 ${aiAlert.isError ? 'bg-red-500 hover:bg-red-600' : 'bg-primary hover:bg-primary-hover'} text-white font-bold rounded-xl transition-all shadow-lg active:scale-95`}
                >
                  {aiAlert.isError ? 'Close' : 'Great!'}
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </ProtectedRoute>
  );
}

