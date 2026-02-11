import React, { useState } from 'react';
import { useApp } from '../App';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { toast } from 'sonner';
import { Zap, LogIn, UserPlus } from 'lucide-react';
import ParticleGrid from '../components/ParticleGrid';
import { motion } from 'framer-motion';

export default function LoginPage() {
  const { login, register } = useApp();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isRegister) {
        await register(email, password, name);
        toast.success('Account created!');
      } else {
        await login(email, password);
        toast.success('Welcome back!');
      }
    } catch (err) {
      toast.error(isRegister ? 'Registration failed' : 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-bg min-h-screen flex items-center justify-center p-4" data-testid="login-page">
      <ParticleGrid />
      <div className="bg-noise" />
      
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-10">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="flex items-center justify-center gap-3 mb-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400 to-pink-500 flex items-center justify-center shadow-[0_0_30px_rgba(0,240,255,0.3),0_0_30px_rgba(255,0,128,0.2)]">
              <Zap className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-5xl font-bold neon-text" style={{ fontFamily: 'Space Grotesk' }}>
              HyperLead
            </h1>
          </motion.div>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="text-white/40 text-sm tracking-wider uppercase"
          >
            AI-Powered Franchise Sales CRM
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="glass rounded-2xl p-8 gradient-border gradient-border-always scanlines"
        >
          <h2 className="text-xl font-semibold text-white mb-6" style={{ fontFamily: 'Space Grotesk' }}>
            {isRegister ? 'Create Account' : 'Sign In'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label className="text-xs text-white/50 uppercase tracking-wider mb-1.5 block">Full Name</label>
                <Input
                  data-testid="register-name-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  className="bg-black/30 border-white/10 text-white placeholder:text-white/25 focus-visible:ring-cyan-400/50 h-11"
                />
              </div>
            )}
            <div>
              <label className="text-xs text-white/50 uppercase tracking-wider mb-1.5 block">Email</label>
              <Input
                data-testid="login-email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
                className="bg-black/30 border-white/10 text-white placeholder:text-white/25 focus-visible:ring-cyan-400/50 h-11"
              />
            </div>
            <div>
              <label className="text-xs text-white/50 uppercase tracking-wider mb-1.5 block">Password</label>
              <Input
                data-testid="login-password-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
                className="bg-black/30 border-white/10 text-white placeholder:text-white/25 focus-visible:ring-cyan-400/50 h-11"
              />
            </div>

            <Button
              data-testid="login-submit-button"
              type="submit"
              disabled={loading}
              className="w-full h-12 font-semibold text-sm bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90 shadow-[0_0_25px_rgba(0,240,255,0.2),0_0_25px_rgba(255,0,128,0.15)] transition-opacity duration-200"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : isRegister ? (
                <><UserPlus className="w-4 h-4 mr-2" /> Create Account</>
              ) : (
                <><LogIn className="w-4 h-4 mr-2" /> Sign In</>
              )}
            </Button>
          </form>

          <div className="mt-5 text-center">
            <button
              data-testid="toggle-auth-mode"
              onClick={() => setIsRegister(!isRegister)}
              className="text-sm text-white/40 hover:text-cyan-400 transition-colors duration-300"
            >
              {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Create one"}
            </button>
          </div>

          <div className="mt-6 pt-4 border-t border-white/8">
            <p className="text-[11px] text-white/25 text-center font-mono">barrynapier@gmail.com / admin123</p>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
