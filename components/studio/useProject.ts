"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { SERVER_URL, apiJson, getToken } from "@/lib/api";
import { errorText, type Person } from "@/lib/community";
import type { ChatMessage, Member, Project, StudioComment, Track, TrackUpdate } from "@/components/studio/types";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const hasId = (value: unknown): value is Record<string, unknown> & { id: string } => isRecord(value) && typeof value.id === "string";
// What other members send arrives through the server unchecked, so it is checked here before it is used
const isTrack = (value: unknown): value is Track =>
  hasId(value) && typeof value.url === "string" && typeof value.name === "string" && typeof value.offset === "number" && typeof value.volume === "number";
const isComment = (value: unknown): value is StudioComment =>
  hasId(value) && typeof value.text === "string" && typeof value.timestamp === "number" && typeof value.userId === "string";
const isChat = (value: unknown): value is ChatMessage =>
  hasId(value) && typeof value.text === "string" && typeof value.userId === "string";

const SAVE_FAILED = "A change was not saved. Check your connection.";

// One song's project: loads it, keeps it in step with the other members over Socket.io, and saves every change.
export function useProject(id: string) {
  const [project, setProject] = useState<Project | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [comments, setComments] = useState<StudioComment[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // How many chat messages were already saved when the song opened
  const [savedChat, setSavedChat] = useState(0);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [live, setLive] = useState(false);
  const [version, setVersion] = useState(0);

  const socket = useRef<Socket | null>(null);
  const askedNames = useRef(new Set<string>());
  // Changes to a track wait here for a moment, so that dragging a slider saves once and not a hundred times
  const waiting = useRef(new Map<string, { updates: TrackUpdate; timer: ReturnType<typeof setTimeout> }>());

  const send = useCallback((event: string, data: Record<string, unknown>) => { socket.current?.emit(event, { projectId: id, ...data }); }, [id]);

  // Members are shown by their profile name, never by their email address
  const loadNames = useCallback((userIds: string[]) => {
    for (const userId of userIds) {
      if (askedNames.current.has(userId)) continue;
      askedNames.current.add(userId);
      apiJson<Person>(`/community/people/${userId}`).then((person) => setNames((all) => ({ ...all, [userId]: person.displayName })), () => {});
    }
  }, []);

  const saveNow = useCallback((trackId: string) => {
    const entry = waiting.current.get(trackId);
    if (!entry) return;
    clearTimeout(entry.timer);
    waiting.current.delete(trackId);
    send("track_mutation", { type: "UPDATE_TRACK", track: { id: trackId, ...entry.updates } });
    apiJson(`/tracks/${trackId}`, "PUT", entry.updates).catch(() => setSaveError(SAVE_FAILED));
  }, [send]);

  // Anything still waiting is saved when the studio closes
  useEffect(() => {
    const queue = waiting.current;
    return () => { for (const trackId of [...queue.keys()]) saveNow(trackId); };
  }, [saveNow]);

  useEffect(() => {
    let current = true;
    apiJson<Project>(`/projects/${id}`).then(
      (data) => {
        if (!current) return;
        setProject(data);
        setTracks(data.tracks);
        setComments(data.comments);
        setMembers(data.members);
        setLoadError("");
        setSaveError("");
        loadNames(data.members.map((member) => member.userId));
      },
      (error) => current && setLoadError(errorText(error))
    );
    // Chat is saved, so a member who opens the song later reads what was said
    apiJson<ChatMessage[]>(`/projects/${id}/chat`).then((saved) => {
      if (!current) return;
      setMessages((live) => [...saved, ...live.filter((message) => !saved.some((s) => s.id === message.id))]);
      setSavedChat(saved.length);
      loadNames(saved.map((message) => message.userId));
    }, () => {});
    return () => { current = false; };
  }, [id, version, loadNames]);

  useEffect(() => {
    const connection = io(SERVER_URL, { auth: { token: getToken() } });
    socket.current = connection;
    // Joining again after every reconnect keeps the live updates coming
    connection.on("connect", () => { connection.emit("join_project", id); setLive(true); });
    connection.on("disconnect", () => setLive(false));
    connection.on("connect_error", () => setLive(false));

    connection.on("track_updated", (change: unknown) => {
      if (!isRecord(change)) return;
      const { type, track, trackId } = change;
      if (type === "NEW_TRACK" && isTrack(track)) setTracks((all) => (all.some((t) => t.id === track.id) ? all : [...all, track]));
      if (type === "UPDATE_TRACK" && hasId(track)) setTracks((all) => all.map((t) => (t.id === track.id ? { ...t, ...track } : t)));
      if (type === "DELETE_TRACK" && typeof trackId === "string") setTracks((all) => all.filter((t) => t.id !== trackId));
      if (type === "UPDATE_PROJECT" && isRecord(change.project)) {
        const { title, bpm, timeSignature } = change.project;
        if (typeof title === "string" && typeof bpm === "number" && typeof timeSignature === "string") setProject((old) => old && { ...old, title, bpm, timeSignature });
      }
    });
    connection.on("comment_updated", (change: unknown) => {
      if (!isRecord(change) || change.type !== "NEW_COMMENT") return;
      const { comment } = change;
      if (isComment(comment)) setComments((all) => (all.some((c) => c.id === comment.id) ? all : [...all, comment]));
    });
    connection.on("chat_message", (message: unknown) => {
      if (!isChat(message)) return;
      setMessages((all) => (all.some((m) => m.id === message.id) ? all : [...all, message]));
      loadNames([message.userId]);
    });

    return () => {
      connection.disconnect();
      socket.current = null;
    };
  }, [id, loadNames]);

  const updateTrack = useCallback((trackId: string, updates: TrackUpdate) => {
    setTracks((all) => all.map((t) => (t.id === trackId ? { ...t, ...updates } : t)));
    const entry = waiting.current.get(trackId);
    if (entry) clearTimeout(entry.timer);
    waiting.current.set(trackId, { updates: { ...entry?.updates, ...updates }, timer: setTimeout(() => saveNow(trackId), 250) });
    // Which line a clip is on is sent at once: until the others know it, a change to the line would miss this clip on their screens
    if ("lane" in updates) saveNow(trackId);
  }, [saveNow]);

  // Uploads a file as a new track. `place` puts its clip somewhere other than the start of the song.
  const addTrack = useCallback(async (file: File, name: string, place?: TrackUpdate) => {
    const form = new FormData();
    form.append("file", file);
    form.append("projectId", id);
    form.append("name", name);
    let track = await apiJson<Track>("/tracks/upload", "POST", form);
    if (place) track = await apiJson<Track>(`/tracks/${track.id}`, "PUT", place).catch(() => track);
    setTracks((all) => [...all, track]);
    send("track_mutation", { type: "NEW_TRACK", track });
    return track;
  }, [id, send]);

  const removeTrack = useCallback(async (trackId: string) => {
    const entry = waiting.current.get(trackId);
    if (entry) clearTimeout(entry.timer);
    waiting.current.delete(trackId);
    await apiJson(`/tracks/${trackId}`, "DELETE");
    setTracks((all) => all.filter((t) => t.id !== trackId));
    send("track_mutation", { type: "DELETE_TRACK", trackId });
  }, [send]);

  // A second track that plays the same audio file: the second half of a split, or a copy
  const cloneTrack = useCallback(async (track: Track, changes: TrackUpdate) => {
    const copy = await apiJson<Track>("/tracks", "POST", { ...track, ...changes, projectId: id });
    setTracks((all) => [...all, copy]);
    send("track_mutation", { type: "NEW_TRACK", track: copy });
    return copy;
  }, [id, send]);

  // Cuts a clip in two at a point of its audio file. The second half is a clip of its own, on the same line.
  const splitTrack = useCallback(async (track: Track, cut: number, end: number) => {
    // Both halves stay on one line. A clip that was alone on its line gets a key the two can share.
    const lane = track.lane ?? crypto.randomUUID();
    const second = await cloneTrack(track, { lane, offset: track.offset + (cut - track.trimStart), trimStart: cut, trimEnd: end, fadeIn: 0 });
    updateTrack(track.id, { trimEnd: cut, fadeOut: 0, lane });
    return second;
  }, [cloneTrack, updateTrack]);

  // The song's own settings: title, tempo and time signature
  const updateProject = useCallback(async (changes: Partial<Pick<Project, "title" | "bpm" | "timeSignature">>) => {
    const saved = await apiJson<Pick<Project, "title" | "bpm" | "timeSignature">>(`/projects/${id}`, "PUT", changes);
    const next = { title: saved.title, bpm: saved.bpm, timeSignature: saved.timeSignature };
    setProject((old) => old && { ...old, ...next });
    send("track_mutation", { type: "UPDATE_PROJECT", project: next });
  }, [id, send]);

  const addComment = useCallback(async (text: string, timestamp: number) => {
    const comment = await apiJson<StudioComment>(`/projects/${id}/comments`, "POST", { text, timestamp });
    setComments((all) => [...all, comment]);
    send("comment_mutation", { type: "NEW_COMMENT", comment });
  }, [id, send]);

  const invite = useCallback(async (email: string) => {
    const member = await apiJson<Member>(`/projects/${id}/invite`, "POST", { email });
    setMembers((all) => [...all, member]);
    loadNames([member.userId]);
  }, [id, loadNames]);

  // A message is saved first, then sent to the members who have the song open
  const sendChat = useCallback(async (text: string) => {
    const message = await apiJson<ChatMessage>(`/projects/${id}/chat`, "POST", { text });
    setMessages((all) => [...all, message]);
    send("send_chat", { message });
  }, [id, send]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const nameOf = useCallback((userId: string) => names[userId] ?? "Member", [names]);

  return { project, tracks, comments, members, messages, savedChat, nameOf, loadError, saveError, live, reload, updateTrack, addTrack, removeTrack, splitTrack, cloneTrack, updateProject, addComment, invite, sendChat };
}

export type ProjectState = ReturnType<typeof useProject>;
