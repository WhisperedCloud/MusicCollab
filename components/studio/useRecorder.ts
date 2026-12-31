"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type RecorderState = "idle" | "starting" | "recording";

const micMessage = (error: unknown) => {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "The microphone is blocked. Allow it in your browser's settings, then try again.";
  if (name === "NotFoundError") return "No microphone was found. Connect one, then try again.";
  return "The microphone could not be started. Try again.";
};

// Records from the microphone. start() asks for permission; stop() hands the finished recording to onDone.
export function useRecorder(onDone: (recording: Blob) => void) {
  const [state, setState] = useState<RecorderState>("idle");
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);

  const start = useCallback(async () => {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser cannot record here. You can upload audio instead.");
      return false;
    }
    setState("starting");
    try {
      // A call's echo and noise filters are switched off: they cut the sustain and the low notes of instruments and voices
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 } } });
      const next = new MediaRecorder(stream, { audioBitsPerSecond: 256_000 });
      const chunks: Blob[] = [];
      next.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
      next.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        // `recorder` is emptied first when the studio closes, and then the recording is dropped
        if (recorder.current !== next) return;
        recorder.current = null;
        setState("idle");
        done.current(new Blob(chunks, { type: next.mimeType || "audio/webm" }));
      };
      next.start();
      recorder.current = next;
      setState("recording");
      return true;
    } catch (problem) {
      setError(micMessage(problem));
      setState("idle");
      return false;
    }
  }, []);

  const stop = useCallback(() => { if (recorder.current?.state === "recording") recorder.current.stop(); }, []);

  // Leaving the studio lets go of the microphone
  useEffect(() => () => {
    const active = recorder.current;
    recorder.current = null;
    if (active && active.state !== "inactive") active.stop();
  }, []);

  const clearError = useCallback(() => setError(""), []);

  return { state, error, start, stop, clearError };
}

// The file ending for a recording, from the format the browser chose
export const recordingName = (type: string) => `recording.${type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm"}`;
