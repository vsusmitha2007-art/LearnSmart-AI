import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { StudentProfile } from '../types';
import {
  confirmPasswordReset,
  loginAsDemoStudent,
  loginStudent,
  registerStudent,
  requestPasswordReset,
} from '../services/authService';

interface AuthScreenProps {
  onAuthenticated: (profile: StudentProfile, isDemo?: boolean) => void;
}

type AuthMode = 'login' | 'register' | 'forgot';

const EDITORIAL_IMAGE = '/src/assets/images/auth_study_editorial_1797688198420.jpg';

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [issuedResetCode, setIssuedResetCode] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const resetMessages = () => {
    setError(null);
    setSuccess(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const profile = await loginStudent(email, password);
      onAuthenticated(profile, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const profile = await registerStudent({ name, email, password, confirmPassword });
      onAuthenticated(profile, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestReset = (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    try {
      const result = requestPasswordReset(email);
      setIssuedResetCode(result.resetCode);
      setSuccess(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create reset code.');
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      await confirmPasswordReset({
        email,
        resetCode,
        newPassword: password,
        confirmPassword,
      });
      setIssuedResetCode(null);
      setResetCode('');
      setPassword('');
      setConfirmPassword('');
      setMode('login');
      setSuccess('Password updated. You can now sign in with your new password.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoAccess = async () => {
    resetMessages();
    setBusy(true);
    try {
      const demo = await loginAsDemoStudent();
      onAuthenticated(demo, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not launch demo workspace.');
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'mt-1.5 w-full rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-[#F9F7FC] dark:bg-[#271F35] px-4 py-2.5 text-sm text-[#2E233B] dark:text-[#F2ECF9] placeholder:text-[#8E7EA0] focus:border-[#5B447E] focus:outline-none focus:ring-2 focus:ring-[#B9A5D6]/40 transition-colors';

  return (
    <div className="min-h-screen bg-[#EDE7F6] dark:bg-[#15111D] px-4 py-8 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="w-full max-w-5xl overflow-hidden rounded-3xl bg-white dark:bg-[#1F192A] shadow-[0_20px_50px_-20px_rgba(73,53,104,0.22)] border border-[#655477]/12 dark:border-[#D8C9EE]/14 grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Editorial Left Panel */}
        <div className="relative hidden lg:flex lg:col-span-5 flex-col justify-between overflow-hidden bg-[#D8C9EE] dark:bg-[#2A203A]">
          {!imageFailed && (
            <img
              src={EDITORIAL_IMAGE}
              alt="Minimalist sunlit student study desk with notebooks and dried lavender"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#241A31]/90 via-[#241A31]/45 to-[#241A31]/25" />

          <div className="relative z-10 p-8">
            <span className="text-lg font-bold tracking-tight text-white">LearnSmart AI</span>
          </div>

          <div className="relative z-10 p-8">
            <h1 className="headline-balance text-2xl font-semibold leading-snug text-white">
              Retain what you study. Revise right on time.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-white/85">
              Track study sessions, inspect memory retention predictions, schedule focused
              revisions, and practice with Gemini-powered quizzes.
            </p>
            <div className="mt-6 flex items-center gap-2 text-xs text-white/75">
              <span>Lavender Dream Edition</span>
              <span aria-hidden="true">·</span>
              <span>Local Encrypted Passwords</span>
            </div>
          </div>
        </div>

        {/* Auth Form Right Panel */}
        <div className="lg:col-span-7 flex flex-col justify-center p-7 sm:p-10 lg:p-12">
          <div className="mb-6 lg:hidden">
            <span className="text-lg font-bold tracking-tight text-[#2E233B] dark:text-[#F2ECF9]">
              LearnSmart AI
            </span>
          </div>

          <div className="max-w-md w-full mx-auto">
            <h2 className="text-2xl font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
              {mode === 'login'
                ? 'Welcome back'
                : mode === 'register'
                  ? 'Create student account'
                  : 'Reset your password'}
            </h2>
            <p className="mt-1.5 text-sm text-[#655477] dark:text-[#C6B9D8]">
              {mode === 'login'
                ? 'Sign in to access your study tracker, retention curves, and revision plan.'
                : mode === 'register'
                  ? 'Passwords are hashed locally using salted PBKDF2 — never stored as plain text.'
                  : 'Generate a local reset code to choose a new password.'}
            </p>

            {/* Interactive Mode Switcher */}
            {mode !== 'forgot' && (
              <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-[#EDE7F6] dark:bg-[#271F35] p-1">
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setMode('login');
                  }}
                  className={`rounded-lg py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white text-[#2E233B] shadow-sm dark:bg-[#3A2D4F] dark:text-[#F2ECF9]'
                      : 'text-[#655477] dark:text-[#C6B9D8]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setMode('register');
                  }}
                  className={`rounded-lg py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    mode === 'register'
                      ? 'bg-white text-[#2E233B] shadow-sm dark:bg-[#3A2D4F] dark:text-[#F2ECF9]'
                      : 'text-[#655477] dark:text-[#C6B9D8]'
                  }`}
                >
                  Register
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
              >
                {error}
              </div>
            )}

            {success && (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200">
                {success}
                {issuedResetCode && (
                  <div className="mt-1.5 font-mono text-sm font-semibold">
                    Local Reset Code: {issuedResetCode}
                  </div>
                )}
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@college.edu"
                    className={inputClass}
                    autoComplete="email"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        resetMessages();
                        setIssuedResetCode(null);
                        setMode('forgot');
                      }}
                      className="text-xs font-medium text-[#5B447E] hover:underline dark:text-[#B9A5D6]"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className={`${inputClass} pr-10`}
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-[56%] -translate-y-1/2 text-[#766588] hover:text-[#2E233B] dark:text-[#9E8EB5] dark:hover:text-[#F2ECF9]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#5B447E] px-5 py-3 text-sm font-semibold text-white hover:bg-[#493568] disabled:opacity-60 transition-colors"
                >
                  <span>{busy ? 'Signing in…' : 'Sign In'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <div className="pt-2 text-center text-xs text-[#655477] dark:text-[#C6B9D8]">
                  New to LearnSmart AI?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setMode('register');
                    }}
                    className="font-semibold text-[#5B447E] hover:underline dark:text-[#B9A5D6]"
                  >
                    Create an account
                  </button>
                </div>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                    Student name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rohan Verma"
                    className={inputClass}
                    autoComplete="name"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@college.edu"
                    className={inputClass}
                    autoComplete="email"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 8 chars"
                      className={inputClass}
                      autoComplete="new-password"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                      Confirm password
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className={inputClass}
                      autoComplete="new-password"
                    />
                  </div>
                </div>

                <p className="text-xs text-[#766588] dark:text-[#9E8EB5]">
                  Use at least 8 characters with letters and numbers.
                </p>

                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5B447E] px-5 py-3 text-sm font-semibold text-white hover:bg-[#493568] disabled:opacity-60 transition-colors"
                >
                  <span>{busy ? 'Creating account…' : 'Register'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {mode === 'forgot' && (
              <form
                onSubmit={issuedResetCode ? handleConfirmReset : handleRequestReset}
                className="mt-6 space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                    Registered email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@college.edu"
                    className={inputClass}
                  />
                </div>

                {issuedResetCode && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                        Reset code
                      </label>
                      <input
                        type="text"
                        required
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        placeholder="Enter 6-character code"
                        className={`${inputClass} font-mono uppercase`}
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                          New password
                        </label>
                        <input
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                          Confirm password
                        </label>
                        <input
                          type="password"
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-[#5B447E] px-5 py-3 text-sm font-semibold text-white hover:bg-[#493568] disabled:opacity-60 transition-colors"
                >
                  {issuedResetCode ? 'Save New Password' : 'Generate Reset Code'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setIssuedResetCode(null);
                    setMode('login');
                  }}
                  className="w-full rounded-xl py-2 text-xs font-medium text-[#655477] hover:text-[#2E233B] dark:text-[#C6B9D8] dark:hover:text-[#F2ECF9]"
                >
                  Back to Sign In
                </button>
              </form>
            )}

            {/* Demo Workspace Option */}
            <div className="mt-7 border-t border-[#655477]/14 dark:border-[#D8C9EE]/14 pt-6">
              <button
                type="button"
                disabled={busy}
                onClick={handleDemoAccess}
                className="w-full rounded-xl border border-[#B9A5D6] bg-[#F4EFFB] dark:bg-[#271F35] dark:border-[#4B3B66] px-4 py-2.5 text-sm font-semibold text-[#4A3768] dark:text-[#E5DCF2] hover:bg-[#E7DDF5] dark:hover:bg-[#322745] transition-colors"
              >
                Explore Demo Student Workspace
              </button>
              <p className="mt-2 text-center text-xs text-[#766588] dark:text-[#9E8EB5]">
                Loads sample subjects, study logs, retention curves, and revision tasks.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
