"use client";

import { motion } from "framer-motion";

export function MagicRingsBackground() {
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-[-1] bg-black">
      {/* Dynamic ambient gradient backgrounds */}
      <motion.div 
        className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-primary/20 rounded-full blur-[120px]"
        animate={{ 
          x: [0, 50, 0],
          y: [0, 30, 0],
          scale: [1, 1.1, 1]
        }}
        transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
      />
      
      <motion.div 
        className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-secondary/15 rounded-full blur-[120px]"
        animate={{ 
          x: [0, -50, 0],
          y: [0, -30, 0],
          scale: [1, 1.2, 1]
        }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Main Rings Container */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full max-w-7xl flex items-center justify-center">
        
        {/* Ring 1 - Outer (Slowest) */}
        <motion.div
          className="absolute w-[80vw] max-w-[800px] h-[80vw] max-h-[800px] rounded-full border border-primary/20"
          style={{ boxShadow: "0 0 60px rgba(139, 92, 246, 0.1) inset, 0 0 60px rgba(139, 92, 246, 0.1)" }}
          animate={{ rotate: 360, scale: [1, 1.02, 1] }}
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
        />
        
        {/* Ring 2 - Middle (Counter-rotating) */}
        <motion.div
          className="absolute w-[60vw] max-w-[600px] h-[60vw] max-h-[600px] rounded-full border border-secondary/20"
          style={{ boxShadow: "0 0 50px rgba(236, 72, 153, 0.1) inset, 0 0 50px rgba(236, 72, 153, 0.1)" }}
          animate={{ rotate: -360, scale: [1, 1.05, 1] }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
        />

        {/* Ring 3 - Inner (Fastest) */}
        <motion.div
          className="absolute w-[40vw] max-w-[400px] h-[40vw] max-h-[400px] rounded-full border border-blue-500/30 border-t-blue-400/80"
          style={{ boxShadow: "0 0 40px rgba(59, 130, 246, 0.15) inset, 0 0 40px rgba(59, 130, 246, 0.15)" }}
          animate={{ rotate: 360, scale: [1, 1.1, 1] }}
          transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
        />

        {/* Core Pulsing Origin Glow */}
        <motion.div 
          className="absolute w-24 h-24 bg-primary/30 rounded-full blur-[40px]"
          animate={{ scale: [1, 1.5, 1], opacity: [0.4, 0.8, 0.4] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Floating Sparks/Particles could go here if needed */}
      </div>
    </div>
  );
}
