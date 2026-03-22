"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/context/AuthContext";
import { Music } from "lucide-react";

export default function LoginPage() {
  const [isSignUP, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  const { login } = useAuth();
  const API_URL = "http://localhost:4000/api";

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    const endpoint = isSignUP ? "/auth/register" : "/auth/login";
    
    try {
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Authentication failed");
      }

      // Context state and storage update
      login(data.token, data.user);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-primary/20 rounded-full blur-3xl -z-10" />
      <div className="absolute bottom-1/4 right-0 w-80 h-80 bg-secondary/10 rounded-full blur-3xl -z-10" />
      
      <div className="glass-card w-full max-w-md p-8 relative">
        <div className="flex justify-center mb-8">
          <div className="p-4 bg-primary/20 rounded-full text-primary shadow-[0_0_30px_rgba(139,92,246,0.3)]">
            <Music size={32} />
          </div>
        </div>
        
        <h2 className="text-3xl font-bold text-center mb-6">
          {isSignUP ? "Create Account" : "Access Studio"}
        </h2>

        {error && (
          <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded-lg mb-4 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleAuth} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1 text-foreground/80">Email</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-surface border border-border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all text-foreground"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1 text-foreground/80">Password</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-surface border border-border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all text-foreground"
              required
            />
          </div>
          
          <button 
            type="submit"
            className="w-full py-3 bg-primary text-white hover:bg-primary-hover rounded-lg font-semibold transition-all shadow-lg hover:shadow-primary/30"
          >
            {isSignUP ? "Sign Up" : "Sign In"}
          </button>
        </form>

        <p className="mt-8 text-center text-sm text-foreground/70">
          {isSignUP ? "Already have an account?" : "Don't have an account?"}{" "}
          <button 
            type="button"
            onClick={() => { setIsSignUp(!isSignUP); setError(""); }}
            className="text-primary hover:underline font-semibold"
          >
            {isSignUP ? "Sign In" : "Sign Up"}
          </button>
        </p>
      </div>
    </div>
  );
}
