import React, { useState } from 'react';
import { CheckCircle2, Clock, Lock, ShieldCheck, X } from 'lucide-react';
import { UserProfile, VALIDATION_LIMITS } from '../types/campus';
import { submitCollegeEmailRequest } from '../lib/firestoreService';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  userProfile: UserProfile | null;
  onProfileUpdated: (updated: UserProfile) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function AuthModal({
  isOpen,
  onClose,
  onGoogleSignIn,
  userProfile,
  onProfileUpdated,
  onNotify,
}: AuthModalProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [collegeEmail, setCollegeEmail] = useState(userProfile?.collegeEmail || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleGoogleClick = async () => {
    setError('');
    setSigningIn(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete Google sign-in.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSubmitCollegeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;
    setError('');
    const normalized = collegeEmail.trim().toLowerCase();
    if (!VALIDATION_LIMITS.COLLEGE_EMAIL_PATTERN.test(normalized)) {
      setError('Enter a valid college email ending in .edu or .ac.* (e.g. alex@campus.edu).');
      return;
    }

    setSubmitting(true);
    try {
      const autoVerified = await submitCollegeEmailRequest(userProfile, normalized);
      onProfileUpdated({
        ...userProfile,
        collegeEmail: normalized,
        collegeVerified: autoVerified,
      });
      onNotify(
        'success',
        autoVerified
          ? `Campus email ${normalized} verified via Google OAuth.`
          : `Campus email ${normalized} submitted for Campus Security ID verification.`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit campus email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-no-spark="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#292D32]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      data-sensitive="true"
    >
      <div className="cf-modal-enter w-full max-w-md rounded-xl border border-[#B4B6B7]/70 bg-[#FFFFFF] p-6 shadow-[0_20px_45px_-12px_rgba(41,45,50,0.22)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#B4B6B7]/35 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#168E6A]/10 text-[#168E6A]">
              <Lock className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 id="auth-modal-title" className="text-base font-semibold text-[#292D32]">
                {userProfile ? 'Campus Email Verification' : 'Verified Campus Sign In'}
              </h2>
              <p className="text-xs text-[#292D32]/65">
                Protected authentication · Decorative animations disabled
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="rounded-lg p-1.5 text-[#292D32]/60 transition-colors hover:bg-[#F8F9F7] hover:text-[#292D32]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[#FBB03B] bg-[#FBB03B]/15 px-3.5 py-2.5 text-xs font-medium text-[#292D32]"
          >
            {error}
          </div>
        )}

        {!userProfile ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm leading-relaxed text-[#292D32]/80">
              Sign in with your verified Google account to report lost or found property, submit
              private ownership claims, and receive OTP pickup passes.
            </p>

            <div className="rounded-lg border border-[#B4B6B7]/45 bg-[#F8F9F7] p-3.5 text-xs text-[#292D32]/75">
              <div className="flex items-center gap-2 font-semibold text-[#292D32]">
                <ShieldCheck className="h-4 w-4 text-[#168E6A]" />
                <span>Security Safeguards</span>
              </div>
              <p className="mt-1.5 leading-relaxed">
                Your email is never displayed on public item cards. Institutional .edu Google
                accounts are verified automatically; external accounts require Campus Security desk
                approval.
              </p>
            </div>

            <button
              type="button"
              disabled={signingIn}
              onClick={handleGoogleClick}
              className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-[#168E6A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F6B4F] disabled:opacity-60"
            >
              {signingIn ? 'Verifying session...' : 'Continue with Verified Google Account'}
            </button>
          </div>
        ) : userProfile.collegeVerified ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-3 rounded-lg border border-[#168E6A]/30 bg-[#168E6A]/8 p-4">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#168E6A]" />
              <div>
                <p className="text-sm font-semibold text-[#292D32]">Institutional Email Verified</p>
                <p className="mt-0.5 text-xs text-[#292D32]/75">{userProfile.collegeEmail}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg bg-[#292D32] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#292D32]/90"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-[#292D32]/80">
              Signed in as <span className="font-semibold text-[#292D32]">{userProfile.email}</span>.
              {userProfile.collegeEmail
                ? ' Your institutional email is pending verification by Campus Security with your Student ID.'
                : ' Sign in with an .edu Google Workspace account for instant verification, or submit your .edu email below for Campus Security review.'}
            </p>

            {userProfile.collegeEmail && (
              <div className="flex items-center gap-2.5 rounded-lg border border-[#FBB03B] bg-[#FBB03B]/15 p-3 text-xs text-[#292D32]">
                <Clock className="h-4 w-4 shrink-0 text-[#292D32]" />
                <span>
                  Pending Campus Security verification: <strong>{userProfile.collegeEmail}</strong>
                </span>
              </div>
            )}

            <form onSubmit={handleSubmitCollegeEmail} className="space-y-3">
              <div>
                <label htmlFor="college-email-input" className="block text-xs font-semibold text-[#292D32]">
                  College or University Email (.edu / .ac.*)
                </label>
                <input
                  id="college-email-input"
                  type="email"
                  required
                  value={collegeEmail}
                  onChange={(e) => setCollegeEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="mt-1.5 w-full rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#292D32] transition-colors focus:border-[#168E6A] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#168E6A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F6B4F] disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Institutional Email for Verification'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
