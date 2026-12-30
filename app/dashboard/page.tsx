"use client";

import { useState, useEffect } from "react";
import { Plus, Music, Play, Pencil, Trash2, X, AlertOctagon, LogOut, Settings } from "lucide-react";
import { useAuth } from "@/lib/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { MagicRingsBackground } from "@/components/MagicRingsBackground";
import ProtectedRoute from "@/components/ProtectedRoute";

interface Project {
  id: string;
  title: string;
  updatedAt: string;
  ownerId: string;
  owner: { email: string };
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  
  // Modal States
  const [renameModal, setRenameModal] = useState<{ isOpen: boolean; id: string | null; title: string }>({ isOpen: false, id: null, title: "" });
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; id: string | null }>({ isOpen: false, id: null });
  const [newTitleInput, setNewTitleInput] = useState("");
  const [aiAlert, setAiAlert] = useState<{ isOpen: boolean, message: string, title?: string, isError?: boolean }>({ isOpen: false, message: "", title: "", isError: false });

  const router = useRouter();

  useEffect(() => {
    if (user) {
      fetchProjects();
    }
  }, [user]);

  const fetchProjects = async () => {
    try {
      const response = await apiFetch("/projects");
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      const data = await response.json();
      setProjects(data);
    } catch (error) {
      console.error("Error fetching projects:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProject = async () => {
    if (!user) return;
    setIsCreating(true);
    try {
      const response = await apiFetch("/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Untitled Project",
          bpm: 120,
          timeSignature: "4/4"
        }),
      });
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      const newProject = await response.json();
      router.push(`/studio/${newProject.id}`);
    } catch (error) {
      console.error("Error creating project:", error);
      setIsCreating(false);
    }
  };

  const executeRename = async () => {
    if (!renameModal.id || !newTitleInput.trim() || newTitleInput.trim() === renameModal.title) {
      setRenameModal({ isOpen: false, id: null, title: "" });
      return;
    }

    const targetId = renameModal.id;
    const finalTitle = newTitleInput.trim();
    setRenameModal({ isOpen: false, id: null, title: "" });

    try {
      const res = await apiFetch(`/projects/${targetId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: finalTitle })
      });
      if (res.ok) {
        setProjects(prev => prev.map(p => p.id === targetId ? { ...p, title: finalTitle } : p));
      } else {
        setAiAlert({ isOpen: true, title: "Rename Failed", message: "Failed to rename project. Please check backend connection.", isError: true });
      }
    } catch (error) {
      console.error(error);
    }
  };

  const executeDelete = async () => {
    if (!deleteModal.id) return;
    const targetId = deleteModal.id;
    setDeleteModal({ isOpen: false, id: null });

    try {
      const res = await apiFetch(`/projects/${targetId}`, { method: 'DELETE' });
      if (res.ok) {
        setProjects(prev => prev.filter(p => p.id !== targetId));
      } else {
        setAiAlert({ isOpen: true, title: "Delete Failed", message: "Server Error: Database relation failed. A restart of the backend is required.", isError: true });
      }
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <ProtectedRoute>
      <div className="min-h-screen relative overflow-hidden flex flex-col pt-10">
        <MagicRingsBackground />
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-6xl w-full mx-auto relative z-10 px-4 flex-1"
        >
          <div className="flex flex-col md:flex-row justify-between md:items-end mb-10 border-b border-white/10 pb-6 gap-4">
            <div>
              <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-3 text-glow">My Projects</h1>
              <p className="text-foreground/70 text-lg">Manage and create your collaborative audio sessions.</p>
            </div>
          <div className="flex items-center gap-3">
            <motion.button 
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleCreateProject}
              disabled={isCreating}
              className="flex items-center justify-center gap-2 px-6 py-3.5 bg-primary hover:bg-primary-hover text-white rounded-xl font-bold transition-all shadow-[0_0_20px_rgba(139,92,246,0.3)] disabled:opacity-50"
            >
              {isCreating ? <span className="animate-pulse">Creating...</span> : <><Plus size={20} /> New Project</>}
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => { logout(); router.push('/login'); }}
              className="flex items-center justify-center gap-2 px-4 py-3.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 rounded-xl font-bold transition-all"
              title="Log out"
            >
              <LogOut size={20} />
            </motion.button>
          </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1,2,3].map(i => (
                <div key={i} className="h-48 glass-card animate-pulse bg-white/5" />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center justify-center p-16 glass-card border-dashed border-white/20"
            >
              <div className="p-5 bg-white/5 rounded-full mb-6 relative">
                <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full animate-pulse" />
                <Music className="w-16 h-16 text-primary relative z-10" />
              </div>
              <h3 className="text-2xl font-bold mb-3">No projects yet</h3>
              <p className="text-foreground/60 mb-8 text-center max-w-sm text-lg">
                You don't have any studio sessions yet. Create a new project to start making music!
              </p>
              <motion.button 
                whileHover={{ scale: 1.05 }}
                onClick={handleCreateProject}
                className="text-primary font-bold text-lg hover:underline flex items-center gap-2 drop-shadow-[0_0_10px_rgba(139,92,246,0.5)]"
              >
                <Plus size={20} /> Create your first project
              </motion.button>
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-20">
              {projects.map((project, idx) => (
                <motion.div 
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: idx * 0.1 }}
                  key={project.id}
                  className="glass-card group flex flex-col overflow-hidden hover:border-primary/50 transition-colors"
                >
                  <div 
                    className="h-32 bg-white/5 flex items-center justify-center relative cursor-pointer overflow-hidden" 
                    onClick={() => router.push(`/studio/${project.id}`)}
                  >
                    <Music className="w-12 h-12 text-white/10 group-hover:text-primary transition-colors duration-300 relative z-10" />
                    
                    {/* Hover Glow Background */}
                    <div className="absolute inset-0 bg-gradient-to-t from-primary/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-[2px] z-20">
                      <motion.div 
                        whileHover={{ scale: 1.1 }}
                        className="w-14 h-14 rounded-full bg-primary flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.6)]"
                      >
                        <Play className="w-6 h-6 text-white ml-1" />
                      </motion.div>
                    </div>
                  </div>
                  <div className="p-5 flex items-center justify-between bg-black/20">
                    <div>
                      <h3 className="font-bold cursor-pointer hover:text-primary transition-colors text-lg" onClick={() => router.push(`/studio/${project.id}`)}>
                        {project.title}
                        {project.ownerId !== user?.id && <span className="ml-2 text-[10px] bg-primary/20 text-primary px-2 py-0.5 rounded-full uppercase tracking-tighter align-middle">Shared</span>}
                      </h3>
                      <p className="text-sm text-foreground/50 mt-1">
                        {project.ownerId === user?.id ? `Updated ${new Date(project.updatedAt).toLocaleDateString()}` : `Owner: ${project.owner.email}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setNewTitleInput(project.title);
                          setRenameModal({ isOpen: true, id: project.id, title: project.title });
                        }}
                        className="text-foreground/40 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-lg"
                        title="Rename"
                      >
                        <Pencil size={18} />
                      </button>
                      {project.ownerId === user?.id && (
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteModal({ isOpen: true, id: project.id });
                          }}
                          className="text-red-400/60 hover:text-red-400 transition-colors p-2 hover:bg-red-500/20 rounded-lg"
                          title="Delete"
                        >
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>

        {/* Rename Modal */}
        <AnimatePresence>
          {renameModal.isOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-[#0a0a0a] border border-white/10 shadow-[0_0_40px_rgba(0,0,0,0.8)] rounded-2xl w-full max-w-md p-6 relative"
              >
                <button 
                  onClick={() => setRenameModal({ isOpen: false, id: null, title: "" })}
                  className="absolute top-4 right-4 text-foreground/50 hover:text-white transition-colors"
                >
                  <X size={20} />
                </button>
                <h2 className="text-2xl font-bold mb-4">Rename Project</h2>
                <div className="mb-6">
                  <label className="block text-sm font-medium mb-2 text-foreground/80">Project Title</label>
                  <input 
                    type="text" 
                    autoFocus
                    value={newTitleInput}
                    onChange={(e) => setNewTitleInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && executeRename()}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all text-foreground"
                    placeholder="Enter new project title..."
                  />
                </div>
                <div className="flex items-center justify-end gap-3">
                  <button 
                    onClick={() => setRenameModal({ isOpen: false, id: null, title: "" })}
                    className="px-5 py-2.5 rounded-lg font-medium hover:bg-white/10 transition-colors text-foreground/80"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={executeRename}
                    disabled={!newTitleInput.trim() || newTitleInput.trim() === renameModal.title}
                    className="px-5 py-2.5 bg-primary hover:bg-primary-hover text-white rounded-lg font-semibold transition-all shadow-lg hover:shadow-primary/30 disabled:opacity-50"
                  >
                    Save Changes
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Delete Confirmation Modal */}
        <AnimatePresence>
          {deleteModal.isOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-[#0a0a0a] border border-red-500/20 shadow-[0_0_40px_rgba(239,68,68,0.15)] rounded-2xl w-full max-w-md p-6 relative"
              >
                <button 
                  onClick={() => setDeleteModal({ isOpen: false, id: null })}
                  className="absolute top-4 right-4 text-foreground/50 hover:text-white transition-colors"
                >
                  <X size={20} />
                </button>
                
                <div className="flex items-center gap-4 mb-4 text-red-500">
                  <div className="p-3 bg-red-500/10 rounded-full border border-red-500/20">
                    <AlertOctagon size={28} />
                  </div>
                  <h2 className="text-2xl font-bold">Delete Project?</h2>
                </div>
                
                <p className="text-foreground/70 mb-8 leading-relaxed">
                  This action cannot be undone. This will permanently delete the project along with all associated audio tracks, stems, and collaboration history.
                </p>
                
                <div className="flex items-center justify-end gap-3">
                  <button 
                    onClick={() => setDeleteModal({ isOpen: false, id: null })}
                    className="px-5 py-2.5 rounded-lg font-medium hover:bg-white/10 transition-colors text-foreground/80"
                  >
                    Keep Project
                  </button>
                  <button 
                    onClick={executeDelete}
                    className="px-5 py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-lg font-semibold transition-all shadow-lg hover:shadow-red-500/30"
                  >
                    Yes, Delete it
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
        
        <AnimatePresence>
          {aiAlert.isOpen && (
            <div key="ai-alert-modal" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} className={`bg-[#050505] border ${aiAlert.isError ? 'border-red-500/30 shadow-[0_0_50px_rgba(239,68,68,0.2)]' : 'border-primary/30 shadow-[0_0_50px_rgba(139,92,246,0.2)]'} rounded-2xl w-full max-w-sm p-8 text-center relative overflow-hidden`}>
                <div className={`absolute top-0 left-0 w-full h-1 ${aiAlert.isError ? 'bg-red-500' : 'bg-primary'} animate-pulse`} />
                <div className={`w-16 h-16 ${aiAlert.isError ? 'bg-red-500/20 border-red-500/30' : 'bg-primary/20 border-primary/30'} rounded-full flex items-center justify-center mx-auto mb-6 border shadow-lg`}>
                  {aiAlert.isError ? <AlertOctagon className="text-red-500" size={32} /> : <Settings className="text-primary animate-[spin_3s_linear_infinite]" size={32} />}
                </div>
                <h2 className="text-xl font-bold text-white mb-3">{aiAlert.title || (aiAlert.isError ? "Notification" : "Task Complete")}</h2>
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
