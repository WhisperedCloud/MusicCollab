"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/context/AuthContext";
import { Play, Pause, SkipBack, Upload, Volume2, Mic, Settings } from "lucide-react";
import { io, Socket } from "socket.io-client";

interface Track {
  id: string;
  name: string;
  url: string;
  volume: number;
  isMuted: boolean;
  color: string;
  projectId: string;
}

export default function StudioPage() {
  const { id } = useParams() as { id: string };
  const { user } = useAuth();
  const router = useRouter();
  
  const [project, setProject] = useState<any>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioElementsRef = useRef<{ [key: string]: HTMLAudioElement }>({});
  const socketRef = useRef<Socket | null>(null);
  
  const API_URL = "http://localhost:4000/api";
  const SOCKET_URL = "http://localhost:4000";

  useEffect(() => {
    if (!user) {
        router.push("/login");
        return;
    }
    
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
      }
    });

    return () => {
      socketRef.current?.disconnect();
    };
  }, [id, user, router]);

  useEffect(() => {
    tracks.forEach(track => {
      let audio = audioElementsRef.current[track.id];
      if (!audio) {
        audio = new Audio(`${SOCKET_URL}${track.url}`);
        audio.crossOrigin = "anonymous";
        audio.loop = true; 
        audioElementsRef.current[track.id] = audio;
      }
      audio.volume = track.isMuted ? 0 : track.volume;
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
    Object.values(audioElementsRef.current).forEach(audio => {
      if (isPlaying) {
        audio.play().catch(e => console.error("Playback blocked:", e));
      } else {
        audio.pause();
      }
    });
  }, [isPlaying]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("projectId", id);

      const res = await fetch(`${API_URL}/tracks/upload`, {
        method: "POST",
        body: formData
      });
      const newTrack = await res.json();

      setTracks(prev => [...prev, newTrack]);
      socketRef.current?.emit("track_mutation", { projectId: id, type: "NEW_TRACK", track: newTrack });

    } catch (error) {
      console.error("Upload failed", error);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const toggleMute = (track: Track) => {
    const updated = { ...track, isMuted: !track.isMuted };
    setTracks(prev => prev.map(t => t.id === track.id ? updated : t));
    socketRef.current?.emit("track_mutation", { projectId: id, type: "UPDATE_TRACK", track: updated });
  };

  const handleVolumeChange = (track: Track, newVolume: number) => {
    const updated = { ...track, volume: newVolume };
    setTracks(prev => prev.map(t => t.id === track.id ? updated : t));
    socketRef.current?.emit("track_mutation", { projectId: id, type: "UPDATE_TRACK", track: updated });
  };

  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a]">
         <div className="animate-pulse flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            <span className="text-foreground/50 tracking-widest uppercase text-sm font-semibold">Loading Studio...</span>
         </div>
      </div>
    );
  }

  return (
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
            <button className="p-2 hover:bg-surface-hover rounded-full transition-colors text-foreground/70 hover:text-white">
              <SkipBack size={20} fill="currentColor" />
            </button>
            <button 
              onClick={() => setIsPlaying(!isPlaying)}
              className="p-3 bg-primary hover:bg-primary-hover text-white rounded-full transition-colors shadow-[0_0_15px_rgba(139,92,246,0.5)] mx-1 transform active:scale-95"
            >
              {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" className="ml-0.5" />}
            </button>
            <button className="p-2 hover:bg-surface-hover rounded-full transition-colors text-red-500 hover:text-red-400">
              <Mic size={20} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button className="p-2 glass rounded-lg text-foreground/70 hover:text-white transition-colors border border-border">
            <Settings size={20} />
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-72 border-r border-border bg-[#050505] flex flex-col overflow-y-auto shrink-0 z-10 shadow-xl">
          <div className="p-4 border-b border-border flex justify-between items-center sticky top-0 bg-[#050505]/90 backdrop-blur-md z-20">
            <span className="font-semibold text-xs text-foreground/50 uppercase tracking-widest">Tracks</span>
            <div>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileUpload} 
                accept="audio/*"
                className="hidden" 
              />
              <button 
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="text-primary hover:text-primary-hover p-1.5 rounded-md bg-primary/10 hover:bg-primary/20 transition-colors border border-primary/20"
                title="Upload Audio Stem"
              >
                <Upload size={16} className={uploading ? "animate-pulse" : ""} />
              </button>
            </div>
          </div>
          
          <div className="flex flex-col">
            {tracks.length === 0 ? (
              <div className="p-6 text-center text-sm text-foreground/30 italic border-b border-border/50">
                No tracks yet. <br/>Upload a stem to begin.
              </div>
            ) : (
              tracks.map((track) => (
                <div key={track.id} className="h-28 border-b border-border/50 bg-[#0f0f0f] p-4 flex flex-col justify-between group relative overflow-hidden">
                  <div className="absolute left-0 top-0 bottom-0 w-1 opacity-50 transition-opacity group-hover:opacity-100" style={{ backgroundColor: track.color }} />
                  <div className="flex items-center justify-between pl-2">
                    <span className="text-sm font-semibold truncate text-foreground/90">{track.name}</span>
                  </div>
                  <div className="flex items-center gap-3 mt-2 pl-2">
                    <button 
                      onClick={() => toggleMute(track)}
                      className={`w-8 h-8 rounded text-xs font-bold transition-all border shadow-sm ${track.isMuted ? 'bg-red-500 text-white border-red-600 shadow-red-500/20' : 'bg-[#1a1a1a] border-border text-foreground/50 hover:bg-[#252525]'}`}
                    >
                      M
                    </button>
                    <div className="flex-1 flex items-center gap-2 opacity-50 group-hover:opacity-100 transition-opacity bg-[#1a1a1a] rounded px-2 py-1.5 border border-border">
                      <Volume2 size={14} className="text-foreground/50" />
                      <input 
                        type="range" 
                        min="0" max="1" step="0.01" 
                        value={track.volume} 
                        onChange={(e) => handleVolumeChange(track, parseFloat(e.target.value))}
                        className="w-full h-1 bg-[#2a2a2a] rounded-full appearance-none cursor-pointer accent-primary outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex-1 bg-[#111111] relative overflow-auto overflow-x-hidden" style={{ backgroundImage: 'linear-gradient(#1a1a1a 1px, transparent 1px), linear-gradient(90deg, #1a1a1a 1px, transparent 1px)', backgroundSize: '100% 112px, 120px 100%' }}>
          <div className="h-8 border-b border-border sticky top-0 bg-[#0a0a0a]/80 backdrop-blur-md z-10 overflow-hidden text-[10px] text-foreground/40 flex shadow-md">
            {Array.from({ length: 50 }).map((_, i) => (
              <div key={i} className="w-[120px] shrink-0 border-l border-border/60 pl-1.5 py-1">
                {i * 4}s
              </div>
            ))}
          </div>

          <div className="flex flex-col relative w-fit min-w-full pb-32 pt-0.5">
            <div className={`absolute top-0 bottom-0 w-px bg-primary z-20 left-32 shadow-[0_0_15px_rgba(139,92,246,1)] transition-transform duration-[10000ms] ease-linear ${isPlaying ? 'translate-x-[500px]' : ''}`}>
               <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[8px] border-t-primary absolute -top-1 -translate-x-[5.5px]" />
            </div>

            {tracks.map((track) => (
              <div key={track.id} className="h-28 border-b border-border/30 relative flex items-center w-[2400px]">
                <div 
                  className="absolute left-8 h-20 rounded-md opacity-90 border border-white/20 shadow-inner flex items-center justify-center overflow-hidden transition-all hover:brightness-110 cursor-pointer"
                  style={{ backgroundColor: track.color, width: '400px' }}
                >
                  <div className="w-full h-full flex items-center justify-center opacity-40 px-3 overflow-hidden gap-[1px]" style={{ mixBlendMode: 'overlay' }}>
                    {Array.from({ length: 120 }).map((_, i) => (
                      <div key={i} className="w-[2px] bg-white rounded-t-full rounded-b-full" style={{ height: `${Math.max(15, Math.sin(i * 0.1) * 50 + 50 + Math.random() * 20)}%` }} />
                    ))}
                  </div>
                  {track.isMuted && (
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center border border-red-500/30">
                      <span className="text-white font-black tracking-[0.3em] text-xs opacity-40">MUTED</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
