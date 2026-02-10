import React, { useState } from 'react';
import { useApp } from '../App';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { toast } from 'sonner';
import { Zap, LogIn, UserPlus } from 'lucide-react';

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
    <div className="app-bg bg-noise min-h-screen flex items-center justify-center p-4" data-testid="login-page">
      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-3">
            <Zap className="w-10 h-10 text-cyan-400" />
            <h1 className="text-4xl font-bold text-cyan-400 glow-text-cyan" style={{ fontFamily: 'Space Grotesk' }}>
              Franchise Flow
            </h1>
          </div>
          <p className="text-white/60 text-sm">AI-Powered Franchise Sales CRM</p>
        </div>

        <div className="glass rounded-2xl p-8">
          <h2 className="text-xl font-semibold text-white mb-6" style={{ fontFamily: 'Space Grotesk' }}>
            {isRegister ? 'Create Account' : 'Sign In'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label className="text-xs text-white/60 uppercase tracking-wider mb-1.5 block">Full Name</label>
                <Input
                  data-testid="register-name-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  className="bg-black/20 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-cyan-400/50"
                />
              </div>
            )}
            <div>
              <label className="text-xs text-white/60 uppercase tracking-wider mb-1.5 block">Email</label>
              <Input
                data-testid="login-email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
                className="bg-black/20 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-cyan-400/50"
              />
            </div>
            <div>
              <label className="text-xs text-white/60 uppercase tracking-wider mb-1.5 block">Password</label>
              <Input
                data-testid="login-password-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
                className="bg-black/20 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-cyan-400/50"
              />
            </div>

            <Button
              data-testid="login-submit-button"
              type="submit"
              disabled={loading}
              className="w-full bg-cyan-400/90 text-slate-950 hover:bg-cyan-300 font-semibold h-11 shadow-[0_0_20px_rgba(0,240,255,0.2)]"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
              ) : isRegister ? (
                <><UserPlus className="w-4 h-4 mr-2" /> Create Account</>
              ) : (
                <><LogIn className="w-4 h-4 mr-2" /> Sign In</>
              )}
            </Button>
          </form>

          <div className="mt-4 text-center">
            <button
              data-testid="toggle-auth-mode"
              onClick={() => setIsRegister(!isRegister)}
              className="text-sm text-cyan-400/70 hover:text-cyan-400 transition-colors duration-200"
            >
              {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Create one"}
            </button>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10">
            <p className="text-xs text-white/40 text-center">Default: admin@franchise.com / admin123</p>
          </div>
        </div>
      </div>
    </div>
  );
}
