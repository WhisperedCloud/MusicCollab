"use client";

import Link from 'next/link';
import { Music, Users, Zap, Play } from 'lucide-react';
import { motion } from 'framer-motion';
import { MagicRingsBackground } from '@/components/MagicRingsBackground';

export default function LandingPage() {
  return (
    <main className="flex-1 flex flex-col relative overflow-hidden min-h-screen">
      <MagicRingsBackground />

      {/* Hero Section */}
      <section className="flex-1 flex flex-col items-center justify-center text-center px-4 py-32 mt-16 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="flex flex-col items-center"
        >
          <div className="mb-6 p-4 rounded-full bg-surface-hover/50 border border-primary/30 shadow-[0_0_30px_rgba(139,92,246,0.5)] backdrop-blur-md">
            <Music className="w-8 h-8 text-primary animate-pulse" />
          </div>
          
          <h1 className="text-6xl md:text-8xl font-extrabold tracking-tight mb-6 bg-gradient-to-br from-white via-white to-primary/50 text-transparent bg-clip-text text-glow">
            Create Music.<br />Together.
          </h1>
          
          <p className="text-lg md:text-xl text-foreground/80 max-w-2xl mb-12">
            The ultimate real-time digital audio workspace. Collaborate seamlessly,
            upload stems, and produce tracks from anywhere.
          </p>
          
          <div className="flex items-center gap-6">
            <Link 
              href="/login" 
              className="px-8 py-4 bg-primary hover:bg-primary-hover text-white rounded-full font-bold transition-all hover:scale-105 shadow-[0_0_40px_rgba(139,92,246,0.6)] flex items-center gap-2"
            >
              <Play className="w-5 h-5 fill-current" /> Get Started
            </Link>
            <Link 
              href="/dashboard" 
              className="px-8 py-4 glass text-foreground rounded-full font-bold hover:bg-white/10 transition-all hover:scale-105"
            >
              View Dashboard
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Features Outline */}
      <section className="py-24 px-4 relative z-10 border-t border-white/5 bg-black/40 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          <FeatureCard 
            delay={0.2}
            icon={<Zap className="w-8 h-8 text-primary" />}
            title="Real-Time Sync"
            description="Experience zero-latency collaboration. See cursors, edits, and track updates instantly."
          />
          <FeatureCard 
            delay={0.4}
            icon={<Music className="w-8 h-8 text-secondary" />}
            title="Advanced Studio"
            description="Upload WAV/MP3 files, adjust volume, pan, and mute tracks within the browser."
          />
          <FeatureCard 
            delay={0.6}
            icon={<Users className="w-8 h-8 text-blue-400" />}
            title="Track Versioning"
            description="Leave timed comments and save milestones of your mix with one click."
          />
        </div>
      </section>
    </main>
  );
}

function FeatureCard({ icon, title, description, delay }: { icon: React.ReactNode, title: string, description: string, delay: number }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, delay }}
      className="glass-card p-8 flex flex-col items-start group"
    >
      <div className="p-4 rounded-xl mb-6 bg-white/5 group-hover:scale-110 transition-transform duration-500 shadow-[0_0_20px_rgba(255,255,255,0.05)] group-hover:shadow-[0_0_30px_rgba(139,92,246,0.4)]">
        {icon}
      </div>
      <h3 className="text-2xl font-bold mb-3 tracking-tight">{title}</h3>
      <p className="text-foreground/70 leading-relaxed text-lg">{description}</p>
    </motion.div>
  );
}
