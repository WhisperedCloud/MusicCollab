"use client";

import { useState, useEffect } from "react";
import { Plus, Music, MoreVertical, Play } from "lucide-react";
import { useAuth } from "@/lib/context/AuthContext";
import { useRouter } from "next/navigation";

interface Project {
  id: string;
  title: string;
  updatedAt: string;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const router = useRouter();
  const API_URL = "http://localhost:4000/api";

  useEffect(() => {
    if (user) {
      fetchProjects();
    }
  }, [user]);

  const fetchProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects?userId=${user?.id}`);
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
      const response = await fetch(`${API_URL}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Untitled Project",
          ownerId: user.id,
          bpm: 120,
          timeSignature: "4/4"
        }),
      });
      const newProject = await response.json();
      router.push(`/studio/${newProject.id}`);
    } catch (error) {
      console.error("Error creating project:", error);
      setIsCreating(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex justify-between items-end mb-10 border-b border-border pb-6">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight mb-2">My Projects</h1>
          <p className="text-foreground/60">Manage and create your collaborative audio sessions.</p>
        </div>
        <button 
          onClick={handleCreateProject}
          disabled={isCreating}
          className="flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary-hover text-white rounded-xl font-semibold transition-all shadow-lg hover:shadow-primary/30 disabled:opacity-50"
        >
          {isCreating ? <span className="animate-pulse">Creating...</span> : <><Plus size={20} /> New Project</>}
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1,2,3].map(i => (
            <div key={i} className="h-48 glass-card animate-pulse bg-surface-hover/50" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 glass-card border-dashed">
          <Music className="w-16 h-16 text-foreground/20 mb-4" />
          <h3 className="text-xl font-bold mb-2">No projects yet</h3>
          <p className="text-foreground/60 mb-6 text-center max-w-sm">
            You don't have any studio sessions yet. Create a new project to start making music!
          </p>
          <button 
            onClick={handleCreateProject}
            className="text-primary font-medium hover:underline flex items-center gap-2"
          >
            <Plus size={18} /> Create your first project
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map(project => (
            <div 
              key={project.id}
              className="glass-card group flex flex-col overflow-hidden hover:border-primary/50 transition-colors"
            >
              <div 
                className="h-32 bg-surface-hover/50 flex items-center justify-center relative cursor-pointer" 
                onClick={() => router.push(`/studio/${project.id}`)}
              >
                <Music className="w-12 h-12 text-foreground/10 group-hover:text-primary transition-colors duration-300" />
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center shadow-lg shadow-primary/30 transform scale-90 group-hover:scale-100 transition-transform">
                    <Play className="w-6 h-6 text-white ml-1" />
                  </div>
                </div>
              </div>
              <div className="p-5 flex items-center justify-between">
                <div>
                  <h3 className="font-bold cursor-pointer hover:text-primary transition-colors" onClick={() => router.push(`/studio/${project.id}`)}>
                    {project.title}
                  </h3>
                  <p className="text-sm text-foreground/50 mt-1">
                    Updated {new Date(project.updatedAt).toLocaleDateString()}
                  </p>
                </div>
                <button className="text-foreground/40 hover:text-foreground transition-colors p-2 hover:bg-surface rounded-lg">
                  <MoreVertical size={20} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
