import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, KeyRound, Eye, EyeOff, ArrowLeft, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../lib/api';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState('');

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setInfoMessage(res.data.message);
      setDevCode(res.data.dev_code || null);
      if (res.data.dev_code) {
        setCode(res.data.dev_code);
      }
      toast.success('Reset code generated!');
      setStep('reset');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not process request');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/reset-password', {
        email,
        code: code.trim(),
        new_password: newPassword,
      });
      toast.success(res.data.message || 'Password reset successful!');
      navigate('/login');
    } catch (err: any) {
      const apiErrors = err.response?.data?.errors;
      if (apiErrors?.length) {
        setError(apiErrors.map((item: any) => item.message).join('. '));
      } else {
        setError(err.response?.data?.error || 'Password reset failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-gradient-hero">
      <div className="w-full max-w-md animate-slide-up">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600 mb-4 shadow-xl shadow-orange-500/30">
            {step === 'request' ? (
              <ShoppingBag className="w-7 h-7 text-white" />
            ) : (
              <KeyRound className="w-7 h-7 text-white" />
            )}
          </div>
          <h1 className="font-display text-3xl font-bold text-white">
            {step === 'request' ? 'Forgot password?' : 'Reset your password'}
          </h1>
          <p className="text-navy-400 mt-2">
            {step === 'request'
              ? 'Enter your registered email to receive a 6-digit reset code'
              : `Enter the 6-digit code for ${email}`}
          </p>
        </div>

        <div className="card p-6">
          {step === 'request' ? (
            <form onSubmit={handleRequestCode} className="space-y-4">
              <div>
                <label className="input-label">Email Address</label>
                <input
                  type="email"
                  className="input"
                  placeholder="you@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} className="btn-primary w-full btn-lg">
                {loading ? <span className="spinner" /> : 'Send Reset Code'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4">
              {infoMessage && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{infoMessage}</span>
                </div>
              )}

              {devCode && (
                <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/30 text-orange-300 text-sm">
                  Dev preview reset code: <span className="font-mono font-bold text-white">{devCode}</span>
                </div>
              )}

              <div>
                <label className="input-label">6-Digit Reset Code</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  className="input font-mono tracking-widest text-center text-lg"
                  placeholder="123456"
                  value={code}
                  onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                  required
                />
              </div>

              <div>
                <label className="input-label">
                  New Password <span className="text-navy-500 text-xs">(min 8 chars, 1 uppercase, 1 number, 1 special)</span>
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    className="input pr-12"
                    placeholder="••••••••"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-navy-400 hover:text-white"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="input-label">Confirm New Password</label>
                <input
                  type={showPass ? 'text' : 'password'}
                  className="input"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} className="btn-primary w-full btn-lg">
                {loading ? <span className="spinner" /> : 'Reset Password'}
              </button>

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('request');
                    setError('');
                    setDevCode(null);
                  }}
                  className="text-navy-400 hover:text-white"
                >
                  Change email
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRequestCode}
                  className="text-orange-400 hover:text-orange-300 font-medium"
                >
                  Resend code
                </button>
              </div>
            </form>
          )}
        </div>

        <p className="text-center text-navy-400 mt-6 text-sm">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-orange-400 hover:text-orange-300 font-medium">
            <ArrowLeft className="w-4 h-4" />
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
