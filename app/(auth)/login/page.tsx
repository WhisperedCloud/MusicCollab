"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/context/AuthContext";
import { Music } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { MagicRingsBackground } from "@/components/MagicRingsBackground";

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
    <div className="flex-1 flex items-center justify-center p-4 relative min-h-screen">
      <MagicRingsBackground />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", damping: 20, stiffness: 100 }}
        className="glass-card w-full max-w-md p-8 relative z-10"
      >
        <div className="flex justify-center mb-8">
          <motion.div 
            animate={{ rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="p-4 bg-primary/20 rounded-full text-primary shadow-[0_0_30px_rgba(139,92,246,0.5)] border border-primary/30"
          >
            <Music size={32} />
          </motion.div>
        </div>
        
        <h2 className="text-3xl font-bold text-center mb-6 text-glow">
          {isSignUP ? "Create Account" : "Access Studio"}
        </h2>

        <AnimatePresence mode="wait">
          {error && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded-lg mb-4 text-sm font-medium"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleAuth} className="space-y-5">
          <div>
            <label className="block text-sm font-medium mb-1 text-foreground/80">Email</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-black/40 border border-border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/60 focus:border-primary/60 transition-all text-foreground backdrop-blur-sm"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1 text-foreground/80">Password</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-black/40 border border-border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/60 focus:border-primary/60 transition-all text-foreground backdrop-blur-sm"
              required
            />
          </div>
          
          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            className="w-full py-3.5 bg-primary text-white hover:bg-primary-hover rounded-lg font-bold transition-all shadow-[0_0_20px_rgba(139,92,246,0.4)] mt-4"
          >
            {isSignUP ? "Sign Up" : "Sign In"}
          </motion.button>
        </form>

        <p className="mt-8 text-center text-sm text-foreground/70">
          {isSignUP ? "Already have an account?" : "Don't have an account?"}{" "}
          <button 
            type="button"
            onClick={() => { setIsSignUp(!isSignUP); setError(""); }}
            className="text-primary hover:text-primary-hover hover:underline font-bold transition-colors"
          >
            {isSignUP ? "Sign In" : "Sign Up"}
          </button>
        </p>
      </motion.div>
    </div>
  );
}
