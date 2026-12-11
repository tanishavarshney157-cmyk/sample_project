import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { AuthUser } from '../types';
import { PageMeta } from '../components/PageMeta';

export function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setAuth = useAppStore((s) => s.setAuth);
  const guestToken = useAppStore((s) => s.guestToken);
  const addToast = useAppStore((s) => s.addToast);

  const [tab, setTab] = useState<'password' | 'phone'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpPreview, setDevOtpPreview] = useState('');
  const [loading, setLoading] = useState(false);

  const { data: capsRes } = useQuery({
    queryKey: ['auth-capabilities'],
    queryFn: () =>
      api.get<{
        data: {
          password: boolean;
          googleConfigured: boolean;
          firebaseOtpConfigured: boolean;
          devAuthMode: boolean;
        };
      }>('/auth/capabilities'),
  });

  const caps = capsRes?.data;

  const afterLogin = async (user: AuthUser, token: string) => {
    setAuth(user, token);
    if (guestToken) {
      try {
        await api.post('/cart/sync', { guestToken });
      } catch {
        // Ignore empty guest cart
      }
    }
    queryClient.invalidateQueries({ queryKey: ['cart'] });
    queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    addToast(`Welcome back, ${user.name}`, 'success');
    navigate(user.roleName === 'customer' ? '/account' : '/admin');
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post<{ data: { user: AuthUser; accessToken: string } }>('/auth/login', {
        email,
        password,
      });
      await afterLogin(res.data.user, res.data.accessToken);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Sign in failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    setLoading(true);
    try {
      const res = await api.post<{ data: { mode: string; devOtpPreview?: string } }>(
        '/auth/phone/send-otp',
        { phone }
      );
      setOtpSent(true);
      if (res.data.devOtpPreview) setDevOtpPreview(res.data.devOtpPreview);
      addToast('OTP challenge ready', 'info');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Unable to send OTP', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post<{ data: { user: AuthUser; accessToken: string } }>(
        '/auth/phone/verify',
        { phone, otp }
      );
      await afterLogin(res.data.user, res.data.accessToken);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'OTP verification failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <PageMeta title="Sign In | VASTA" canonicalPath="/login" noIndex />
      <div className="border border-[#C9A45C]/35 bg-white p-8">
        <p className="text-center text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">
          VASTA Patron Portal
        </p>
        <h1 className="mt-2 text-center font-display text-4xl text-[#063D30]">Sign In</h1>

        <div className="mt-6 grid grid-cols-2 border border-[#063D30]/15 text-xs">
          <button
            type="button"
            onClick={() => setTab('password')}
            className={`py-2.5 uppercase tracking-wider ${
              tab === 'password' ? 'bg-[#063D30] text-white' : 'bg-[#FAF7EF] text-[#10251E]'
            }`}
          >
            Email &amp; Password
          </button>
          <button
            type="button"
            onClick={() => setTab('phone')}
            className={`py-2.5 uppercase tracking-wider ${
              tab === 'phone' ? 'bg-[#063D30] text-white' : 'bg-[#FAF7EF] text-[#10251E]'
            }`}
          >
            Mobile OTP
          </button>
        </div>

        {tab === 'password' ? (
          <form onSubmit={handlePasswordLogin} className="mt-6 space-y-4 text-xs">
            <div>
              <label className="block uppercase tracking-wider">Email Address</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full border border-[#063D30]/20 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block uppercase tracking-wider">Password</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full border border-[#063D30]/20 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-[#063D30] underline">
                Forgot password?
              </Link>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#063D30] py-3 text-xs font-semibold uppercase tracking-[0.2em] text-white hover:bg-[#10251E]"
            >
              {loading ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4 text-xs">
            {caps?.devAuthMode && !caps.firebaseOtpConfigured && (
              <div className="border border-[#C9A45C]/50 bg-[#FAF7EF] p-3 text-[11px] text-[#063D30]">
                Development OTP Mode active (Firebase Phone Auth credentials not configured).
              </div>
            )}
            <div>
              <label className="block uppercase tracking-wider">Mobile Number</label>
              <div className="mt-1.5 flex gap-2">
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="flex-1 border border-[#063D30]/20 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={!phone || loading}
                  className="border border-[#063D30] px-3 py-2 uppercase tracking-wider text-[#063D30]"
                >
                  Send OTP
                </button>
              </div>
            </div>
            {devOtpPreview && (
              <p className="bg-[#063D30]/10 p-2 text-xs text-[#063D30]">
                Dev Mode OTP: <strong>{devOtpPreview}</strong>
              </p>
            )}
            {otpSent && (
              <div>
                <label className="block uppercase tracking-wider">Enter 6-digit OTP</label>
                <input
                  required
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="mt-1.5 w-full border border-[#063D30]/20 px-3.5 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="mt-4 w-full bg-[#063D30] py-3 text-xs uppercase tracking-[0.2em] text-white"
                >
                  Verify &amp; Sign In
                </button>
              </div>
            )}
          </form>
        )}

        <div className="mt-6 border-t border-[#063D30]/10 pt-5 text-center text-xs">
          <GoogleSignInSection
            googleConfigured={Boolean(caps?.googleConfigured)}
            onToken={async (idToken) => {
              setLoading(true);
              try {
                const res = await api.post<{ data: { user: AuthUser; accessToken: string } }>(
                  '/auth/google',
                  { idToken }
                );
                await afterLogin(res.data.user, res.data.accessToken);
              } catch (err) {
                addToast(err instanceof Error ? err.message : 'Google Sign-In failed', 'error');
              } finally {
                setLoading(false);
              }
            }}
          />
          <p className="text-[#10251E]/75">
            New to VASTA?{' '}
            <Link to="/register" className="font-semibold text-[#063D30] underline">
              Create an Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAppStore((s) => s.setAuth);
  const addToast = useAppStore((s) => s.addToast);

  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post<{ data: { user: AuthUser; accessToken: string } }>(
        '/auth/register',
        form
      );
      setAuth(res.data.user, res.data.accessToken);
      addToast('Account created successfully', 'success');
      navigate('/account');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Registration failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <PageMeta title="Create Account | VASTA" canonicalPath="/register" noIndex />
      <div className="border border-[#C9A45C]/35 bg-white p-8">
        <h1 className="text-center font-display text-4xl text-[#063D30]">Create Account</h1>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-xs">
          <div>
            <label className="block uppercase tracking-wider">Full Name *</label>
            <input
              required
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full border border-[#063D30]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block uppercase tracking-wider">Email Address *</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full border border-[#063D30]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block uppercase tracking-wider">Phone (Optional)</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1 w-full border border-[#063D30]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block uppercase tracking-wider">
              Password (8+ chars, 1 uppercase, 1 number) *
            </label>
            <input
              required
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="mt-1 w-full border border-[#063D30]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#063D30] py-3 text-xs font-semibold uppercase tracking-[0.2em] text-white"
          >
            {loading ? 'Creating...' : 'Create Account'}
          </button>
        </form>
        <p className="mt-5 text-center text-xs text-[#10251E]/75">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#063D30] underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState('');
  const addToast = useAppStore((s) => s.addToast);

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <PageMeta title="Forgot Password | VASTA" noIndex />
      <div className="border border-[#C9A45C]/35 bg-white p-8">
        <h1 className="font-display text-3xl text-[#063D30]">Reset Password</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api.post<{ data: { resetToken?: string } }>('/auth/forgot-password', {
                email,
              });
              setSent(true);
              if (res.data?.resetToken) setDevToken(res.data.resetToken);
              addToast('Reset request processed', 'info');
            } catch (err) {
              addToast(err instanceof Error ? err.message : 'Request failed', 'error');
            }
          }}
          className="mt-5 space-y-4 text-xs"
        >
          <input
            required
            type="email"
            placeholder="Registered email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border border-[#063D30]/20 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="w-full bg-[#063D30] py-3 text-xs uppercase tracking-[0.2em] text-white"
          >
            Send Reset Link
          </button>
        </form>
        {sent && (
          <div className="mt-4 bg-[#FAF7EF] p-3 text-xs text-[#063D30]">
            If an account matches, reset instructions have been dispatched.
            {devToken && (
              <p className="mt-2">
                Dev link:{' '}
                <Link to={`/reset-password?token=${devToken}`} className="underline">
                  Reset Password Now
                </Link>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const addToast = useAppStore((s) => s.addToast);
  const [password, setPassword] = useState('');

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <PageMeta title="Set New Password | VASTA" noIndex />
      <div className="border border-[#C9A45C]/35 bg-white p-8">
        <h1 className="font-display text-3xl text-[#063D30]">Set New Password</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api.post('/auth/reset-password', {
                token: params.get('token') || '',
                password,
              });
              addToast('Password updated. Please sign in.', 'success');
              navigate('/login');
            } catch (err) {
              addToast(err instanceof Error ? err.message : 'Reset failed', 'error');
            }
          }}
          className="mt-5 space-y-4 text-xs"
        >
          <input
            required
            type="password"
            placeholder="New password (8+ chars, uppercase & digit)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-[#063D30]/20 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="w-full bg-[#063D30] py-3 text-xs uppercase tracking-[0.2em] text-white"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}

function GoogleSignInSection({
  googleConfigured,
  onToken,
}: {
  googleConfigured: boolean;
  onToken: (idToken: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!googleConfigured || !googleClientId || !containerRef.current) return;

    const initButton = () => {
      const g = (window as unknown as {
        google?: {
          accounts?: {
            id?: {
              initialize: (cfg: { client_id: string; callback: (resp: { credential: string }) => void }) => void;
              renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
            };
          };
        };
      }).google;

      if (!g?.accounts?.id || !containerRef.current) return;
      g.accounts.id.initialize({
        client_id: googleClientId,
        callback: (resp) => {
          if (resp.credential) onToken(resp.credential);
        },
      });
      containerRef.current.innerHTML = '';
      g.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
      });
    };

    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      initButton();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initButton;
    document.head.appendChild(script);
  }, [googleConfigured, googleClientId, onToken]);

  if (!googleConfigured || !googleClientId) {
    return (
      <p className="mb-3 text-[11px] text-[#10251E]/55">
        Google Sign-In unavailable (configure GOOGLE_CLIENT_ID &amp; VITE_GOOGLE_CLIENT_ID to enable).
      </p>
    );
  }

  return <div ref={containerRef} className="mb-4 flex justify-center" />;
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState<'verifying' | 'ok' | 'error'>('verifying');
  const [msg, setMsg] = useState('Verifying your email address...');

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setStatus('error');
      setMsg('Verification token is missing.');
      return;
    }
    api
      .post('/auth/verify-email', { token })
      .then(() => {
        setStatus('ok');
        setMsg('Your email address has been verified.');
      })
      .catch((err) => {
        setStatus('error');
        setMsg(err instanceof Error ? err.message : 'Verification link is invalid or expired.');
      });
  }, [params]);

  return (
    <div className="mx-auto max-w-md px-6 py-20 text-center">
      <PageMeta title="Verify Email | VASTA" noIndex />
      <div className="border border-[#C9A45C]/35 bg-white p-8">
        <h1 className="font-display text-3xl text-[#063D30]">
          {status === 'ok' ? 'Email Verified' : status === 'error' ? 'Verification Failed' : 'Verifying Email'}
        </h1>
        <p className="mt-3 text-xs text-[#10251E]/75">{msg}</p>
        <Link
          to="/login"
          className="mt-6 inline-block bg-[#063D30] px-6 py-2.5 text-xs uppercase tracking-wider text-white"
        >
          Proceed to Sign In
        </Link>
      </div>
    </div>
  );
}
