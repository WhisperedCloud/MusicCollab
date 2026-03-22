import Link from 'next/link';
import { Music, Users, Zap, Play } from 'lucide-react';

export default function LandingPage() {
  return (
    <main className="flex-1 flex flex-col relative overflow-hidden">
      {/* Background gradients */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl -z-10 animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-secondary/20 rounded-full blur-3xl -z-10" />

      {/* Hero Section */}
      <section className="flex-1 flex flex-col items-center justify-center text-center px-4 py-32 mt-16">
        <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-6 bg-gradient-to-r from-primary to-secondary text-transparent bg-clip-text">
          Create Music.<br />Together.
        </h1>
        <p className="text-lg md:text-xl text-foreground/80 max-w-2xl mb-10">
          The ultimate real-time digital audio workspace. Collaborate seamlessly,
          upload stems, and produce tracks from anywhere.
        </p>
        <div className="flex items-center gap-4">
          <Link 
            href="/login" 
            className="px-8 py-4 bg-primary hover:bg-primary-hover text-white rounded-full font-semibold transition-all shadow-lg shadow-primary/20 flex items-center gap-2"
          >
            <Play className="w-5 h-5 fill-current" /> Get Started
          </Link>
          <Link 
            href="/dashboard" 
            className="px-8 py-4 glass text-foreground rounded-full font-semibold hover:bg-white/10 transition-all border border-border"
          >
            View Dashboard
          </Link>
        </div>
      </section>

      {/* Features Outline */}
      <section className="py-24 px-4 bg-black/40 border-t border-border">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          <FeatureCard 
            icon={<Zap className="w-8 h-8 text-primary" />}
            title="Real-Time Sync"
            description="Experience zero-latency collaboration. See cursors, edits, and track updates instantly."
          />
          <FeatureCard 
            icon={<Music className="w-8 h-8 text-secondary" />}
            title="Advanced Studio"
            description="Upload WAV/MP3 files, adjust volume, pan, and mute tracks within the browser."
          />
          <FeatureCard 
            icon={<Users className="w-8 h-8 text-blue-400" />}
            title="Track Versioning"
            description="Leave timed comments and save milestones of your mix with one click."
          />
        </div>
      </section>
    </main>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="glass-card p-8 flex flex-col items-start hover:-translate-y-2 transition-transform duration-300">
      <div className="p-3 bg-white/5 rounded-xl mb-4">
        {icon}
      </div>
      <h3 className="text-xl font-bold mb-2">{title}</h3>
      <p className="text-foreground/70 leading-relaxed">{description}</p>
    </div>
  );
}
