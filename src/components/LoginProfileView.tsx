import React, { useRef, useState } from 'react';
import { ArrowRight, Camera, CheckCircle2, Cloud, Lock, Mail, Phone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TopBar } from './TopBar';

export const LoginProfileView: React.FC = () => {
  const {
    userName,
    userContact,
    userAvatar,
    isAuthenticated,
    cloudSynced,
    signInWithGoogle,
    saveProfile,
    navigate,
  } = useApp();

  const [authMode, setAuthMode] = useState<'otp' | 'email'>('otp');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [mobile, setMobile] = useState(userContact.includes('@') ? '' : userContact);
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [email, setEmail] = useState(userContact.includes('@') ? userContact : '');
  const [password, setPassword] = useState('');
  const [verifiedContact, setVerifiedContact] = useState<string | null>(
    isAuthenticated ? userContact : null
  );
  const [nameInput, setNameInput] = useState(userName);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(userAvatar);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const profileStepRef = useRef<HTMLElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setStatusMessage(null);
    setProfileError(null);
    try {
      const result = await signInWithGoogle();
      setVerifiedContact(result.email);
      if (result.name && !nameInput.trim()) setNameInput(result.name);
      if (result.avatarUrl) setAvatarPreview(result.avatarUrl);
      if (result.hasExistingProfile) {
        navigate('home');
        return;
      }
      setStatusMessage('Signed in with Google! Confirm your name below to start syncing.');
      profileStepRef.current?.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => nameInputRef.current?.focus(), 250);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled.';
      setStatusMessage(
        msg.includes('popup-closed') ? 'Sign-in popup closed. Please try again.' : 'Could not sign in with Google right now. Please try again.'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const initials =
    nameInput
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'SR';

  const handleSendOtp = () => {
    const digits = mobile.replace(/\D/g, '');
    if (digits.length < 8) {
      setStatusMessage('Please enter a valid mobile number first.');
      return;
    }
    const code = String(Math.floor(1000 + Math.random() * 9000));
    setGeneratedOtp(code);
    setOtpInput('');
    setStatusMessage(`OTP sent to ${mobile.trim()}. Preview code: ${code}`);
  };

  const handleVerifyOtp = () => {
    if (!generatedOtp) {
      setStatusMessage('Please tap "Send OTP" first to receive your 4-digit code.');
      return;
    }
    if (otpInput.trim() !== generatedOtp) {
      setStatusMessage(`Incorrect OTP. Please enter the 4-digit code (${generatedOtp}).`);
      return;
    }
    const contact = mobile.trim();
    setVerifiedContact(contact);
    setStatusMessage('Mobile number verified! Now enter your name below to start riyaz.');
    profileStepRef.current?.scrollIntoView({ behavior: 'smooth' });
    window.setTimeout(() => nameInputRef.current?.focus(), 250);
  };

  const handleEmailContinue = () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setStatusMessage('Please enter a valid email address.');
      return;
    }
    if (password.trim().length < 4) {
      setStatusMessage('Please enter a password (at least 4 characters).');
      return;
    }
    setVerifiedContact(trimmedEmail);
    setStatusMessage('Email confirmed! Now enter your name below to start riyaz.');
    profileStepRef.current?.scrollIntoView({ behavior: 'smooth' });
    window.setTimeout(() => nameInputRef.current?.focus(), 250);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = () => {
    const cleanName = nameInput.trim();
    if (!verifiedContact) {
      setProfileError('Please verify your mobile OTP or email address in Step 1 first.');
      return;
    }
    if (!cleanName) {
      setProfileError('Please enter your name so we can personalize your riyaz studio.');
      nameInputRef.current?.focus();
      return;
    }
    setProfileError(null);
    saveProfile(cleanName, verifiedContact, avatarPreview);
    navigate('home');
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface pb-12">
      <TopBar
        mode="brand"
        subtitle="स्वररियाज़ • Classical Practice"
        showOverflowMenu={isAuthenticated}
        containerClass="max-w-4xl"
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-gutter-md py-gutter-lg md:py-10 flex flex-col gap-gutter-lg">
        {/* Welcome Hero */}
        <section className="flex flex-col gap-gutter-xs max-w-2xl">
          <h1 className="font-headline text-[30px] md:text-[40px] leading-tight font-bold text-light-on-surface">
            {isAuthenticated ? 'Your Profile' : 'Begin your daily riyaz'}
          </h1>
          <p className="text-[15px] leading-relaxed text-light-on-surface-variant">
            Sign in with your mobile number OTP or email address, then enter your name to save your shruti scale, practice minutes, and raag history.
          </p>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-start">
          {/* Step 1: Login / OTP Card */}
          <section className="rounded-[24px] bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-light-primary">
                Step 1 • Verify Account
              </span>
              {verifiedContact && (
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-success">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  {cloudSynced ? 'Cloud Synced' : 'Verified'}
                </span>
              )}
            </div>

            {/* Primary Cloud Sync Login: Google Sign-In */}
            <button
              type="button"
              disabled={googleLoading}
              onClick={handleGoogleSignIn}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[52px] px-6 rounded-full bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer disabled:opacity-60"
            >
              <Cloud className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{googleLoading ? 'Signing in...' : 'Continue with Google (Sync Database)'}</span>
            </button>

            <div className="flex items-center gap-3 text-[12px] text-light-on-surface-variant">
              <div className="flex-1 h-px bg-light-outline-variant" />
              <span>or use local preview login</span>
              <div className="flex-1 h-px bg-light-outline-variant" />
            </div>

            <div
              role="tablist"
              aria-label="Login method"
              className="grid grid-cols-2 p-1 rounded-full bg-light-surface-container-high border border-light-outline-variant"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'otp'}
                onClick={() => {
                  setAuthMode('otp');
                  setStatusMessage(null);
                }}
                className={`min-h-[44px] px-3 rounded-full text-[14px] font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  authMode === 'otp'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Mobile OTP
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'email'}
                onClick={() => {
                  setAuthMode('email');
                  setStatusMessage(null);
                }}
                className={`min-h-[44px] px-3 rounded-full text-[14px] font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  authMode === 'email'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Email ID
              </button>
            </div>

            {authMode === 'otp' ? (
              <div className="flex flex-col gap-gutter-md pt-1">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[14px] font-semibold text-light-on-surface">
                    Mobile Number
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 flex items-center">
                      <Phone
                        className="w-5 h-5 absolute left-3.5 text-light-on-surface-variant"
                        aria-hidden="true"
                      />
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full min-h-[48px] pl-11 pr-4 py-2 rounded-[12px] bg-light-surface-container-low border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none font-mono text-[15px] tabular-nums"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      className="min-h-[48px] px-4 rounded-[12px] bg-light-surface-container-high border border-light-outline-variant text-light-primary text-[13px] font-semibold hover:bg-light-surface-container-highest transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {generatedOtp ? 'Resend OTP' : 'Send OTP'}
                    </button>
                  </div>
                  <span className="text-[12px] text-light-on-surface-variant">
                    We will generate a 4-digit verification code right here in preview
                  </span>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[14px] font-semibold text-light-on-surface">
                    Enter 4-Digit OTP
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    className="w-full min-h-[48px] px-4 py-2 rounded-[12px] bg-light-surface-container-low border border-light-outline text-light-on-surface font-mono text-[20px] font-semibold tracking-widest text-center tabular-nums focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none"
                  />
                </label>

                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  className="w-full inline-flex items-center justify-center min-h-[52px] px-6 rounded-full bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
                >
                  Verify OTP &amp; Continue
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-md pt-1">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[14px] font-semibold text-light-on-surface">
                    Email ID
                  </span>
                  <div className="relative flex items-center">
                    <Mail
                      className="w-5 h-5 absolute left-3.5 text-light-on-surface-variant"
                      aria-hidden="true"
                    />
                    <input
                      type="email"
                      inputMode="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[48px] pl-11 pr-4 py-2 rounded-[12px] bg-light-surface-container-low border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none text-[15px]"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[14px] font-semibold text-light-on-surface">
                    Password
                  </span>
                  <div className="relative flex items-center">
                    <Lock
                      className="w-5 h-5 absolute left-3.5 text-light-on-surface-variant"
                      aria-hidden="true"
                    />
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full min-h-[48px] pl-11 pr-4 py-2 rounded-[12px] bg-light-surface-container-low border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none text-[15px]"
                    />
                  </div>
                </label>

                <button
                  type="button"
                  onClick={handleEmailContinue}
                  className="w-full inline-flex items-center justify-center min-h-[52px] px-6 rounded-full bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
                >
                  Sign In / Sign Up
                </button>
              </div>
            )}

            {statusMessage && (
              <p className="text-[13px] font-medium text-light-primary bg-light-surface-container-low border border-light-outline-variant rounded-[12px] px-3.5 py-2.5">
                {statusMessage}
              </p>
            )}
          </section>

          {/* Step 2: Musician Profile Card */}
          <section
            ref={profileStepRef}
            className="rounded-[24px] bg-light-surface-container-low border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-light-secondary">
                Step 2 • Personalize
              </span>
              <h2 className="font-headline text-[22px] font-semibold text-light-on-surface">
                Your Musician Profile
              </h2>
              <p className="text-[14px] text-light-on-surface-variant">
                Enter your name to personalize your riyaz studio
              </p>
            </div>

            <div className="flex items-center gap-gutter-md p-gutter-md rounded-[16px] bg-light-surface-container-lowest border border-light-outline-variant">
              <div className="w-16 h-16 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0 overflow-hidden">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt={nameInput || 'Profile'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-headline text-[22px] font-semibold">{initials}</span>
                )}
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-[16px] font-semibold text-light-on-surface truncate">
                  {nameInput.trim() || 'Your Name'}
                </span>
                <span className="font-mono text-[12px] text-light-on-surface-variant tabular-nums truncate">
                  {verifiedContact || 'Not verified yet'}
                </span>
                <label className="inline-flex items-center gap-1.5 text-light-primary cursor-pointer hover:underline w-fit">
                  <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-[12px] font-medium">Choose Profile Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-[14px] font-semibold text-light-on-surface">
                What should we call you?
              </span>
              <input
                ref={nameInputRef}
                type="text"
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (profileError) setProfileError(null);
                }}
                placeholder="Enter your name"
                className="w-full min-h-[48px] px-4 py-2 rounded-[12px] bg-light-surface-container-lowest border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none text-[15px]"
              />
            </label>

            {profileError && (
              <p className="text-[13px] font-medium text-light-error bg-light-error-container border border-light-error rounded-[12px] px-3.5 py-2.5">
                {profileError}
              </p>
            )}

            <button
              type="button"
              onClick={handleSaveProfile}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[52px] px-6 rounded-full bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
            >
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
              <span>Save Profile &amp; Start Riyaz</span>
            </button>
          </section>
        </div>
      </main>
    </div>
  );
};
