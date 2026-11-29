import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import {
  CAMPUS_BUILDINGS,
  ITEM_CATEGORIES,
  ItemCategory,
  ItemType,
  UserProfile,
  VALIDATION_LIMITS,
} from '../types/campus';
import { reportCampusItem } from '../lib/firestoreService';

const SAMPLE_IMAGE_PRESETS: { label: string; url: string }[] = [
  { label: 'No photo (Category icon)', url: '' },
  { label: 'Laptop / Felt Sleeve', url: '/src/assets/images/item_laptop_sleeve_1795768000761.jpg' },
  { label: 'Wireless Headphones', url: '/src/assets/images/item_headphones_case_1795768001368.jpg' },
  { label: 'Insulated Water Bottle', url: '/src/assets/images/item_water_bottle_1795768003089.jpg' },
  { label: 'Canvas Backpack', url: '/src/assets/images/item_student_backpack_1795768002192.jpg' },
];

interface ReportItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  userProfile: UserProfile | null;
  onRequireAuth: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function ReportItemModal({
  isOpen,
  onClose,
  userProfile,
  onRequireAuth,
  onNotify,
}: ReportItemModalProps) {
  const [type, setType] = useState<ItemType>('found');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [building, setBuilding] = useState(CAMPUS_BUILDINGS[0]);
  const [location, setLocation] = useState('');
  const [dateOccurred, setDateOccurred] = useState('2026-11-27');
  const [description, setDescription] = useState('');
  const [verificationPrompt, setVerificationPrompt] = useState('');
  const [secretMark, setSecretMark] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) {
      onRequireAuth();
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await reportCampusItem(userProfile, {
        title,
        type,
        category,
        location,
        building,
        dateOccurred,
        description,
        verificationPrompt,
        secretMark,
        serialNumber,
        imageUrl,
      });
      onNotify(
        'success',
        `${type === 'found' ? 'Found' : 'Lost'} item "${title.trim()}" logged with isolated ownership verification.`
      );
      setTitle('');
      setLocation('');
      setDescription('');
      setVerificationPrompt('');
      setSecretMark('');
      setSerialNumber('');
      setImageUrl('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit item report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#292D32]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="cf-modal-enter max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#B4B6B7]/70 bg-[#FFFFFF] p-6 shadow-[0_20px_45px_-12px_rgba(41,45,50,0.22)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#B4B6B7]/35 pb-4">
          <div>
            <h2 id="report-modal-title" className="text-lg font-semibold text-[#292D32]">
              Report Lost or Found Property
            </h2>
            <p className="mt-0.5 text-xs text-[#292D32]/65">
              Public catalog details are separated from private ownership verification secrets.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="rounded-lg p-1.5 text-[#292D32]/60 hover:bg-[#F8F9F7] hover:text-[#292D32]"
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Segmented Lost / Found selector */}
          <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F8F9F7] p-1 border border-[#B4B6B7]/40">
            <button
              type="button"
              onClick={() => setType('found')}
              className={`rounded-md py-2 text-xs font-semibold transition-all duration-150 ${
                type === 'found'
                  ? 'bg-[#168E6A] text-white shadow-xs'
                  : 'text-[#292D32]/75 hover:text-[#292D32]'
              }`}
            >
              I Found an Item
            </button>
            <button
              type="button"
              onClick={() => setType('lost')}
              className={`rounded-md py-2 text-xs font-semibold transition-all duration-150 ${
                type === 'lost'
                  ? 'bg-[#FBB03B] text-[#292D32] shadow-xs'
                  : 'text-[#292D32]/75 hover:text-[#292D32]'
              }`}
            >
              I Lost an Item
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="report-title" className="block text-xs font-semibold text-[#292D32]">
                Public Item Title
              </label>
              <input
                id="report-title"
                type="text"
                required
                minLength={VALIDATION_LIMITS.TITLE_MIN}
                maxLength={VALIDATION_LIMITS.TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Silver 14-inch Laptop in Charcoal Sleeve"
                className="mt-1.5 w-full rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#292D32] focus:border-[#168E6A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="report-category" className="block text-xs font-semibold text-[#292D32]">
                Category
              </label>
              <select
                id="report-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="mt-1.5 w-full rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-3 py-2 text-sm text-[#292D32] focus:border-[#168E6A] focus:outline-none"
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-date" className="block text-xs font-semibold text-[#292D32]">
                Date {type === 'found' ? 'Found' : 'Lost'}
              </label>
              <input
                id="report-date"
                type="date"
                required
                value={dateOccurred}
                onChange={(e) => setDateOccurred(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-3 py-2 text-sm text-[#292D32] focus:border-[#168E6A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="report-building" className="block text-xs font-semibold text-[#292D32]">
                Campus Building
              </label>
              <select
                id="report-building"
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-3 py-2 text-sm text-[#292D32] focus:border-[#168E6A] focus:outline-none"
              >
                {CAMPUS_BUILDINGS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-location" className="block text-xs font-semibold text-[#292D32]">
                Specific Area / Room
              </label>
              <input
                id="report-location"
                type="text"
                required
                minLength={VALIDATION_LIMITS.LOCATION_MIN}
                maxLength={VALIDATION_LIMITS.LOCATION_MAX}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., 2nd Floor Reading Table"
                className="mt-1.5 w-full rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#292D32] focus:border-[#168E6A] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="report-desc" className="block text-xs font-semibold text-[#292D32]">
                Public Description (Avoid revealing unique secret marks)
              </label>
              <textarea
                id="report-desc"
                rows={2}
                required
                minLength={VALIDATION_LIMITS.DESCRIPTION_MIN}
                maxLength={VALIDATION_LIMITS.DESCRIPTION_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="General size, color, or where it was turned in."
                className="mt-1.5 w-full rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#292D32] focus:border-[#168E6A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="report-image" className="block text-xs font-semibold text-[#292D32]">
                Catalog Visual Thumbnail
              </label>
              <select
                id="report-image"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-3 py-2 text-sm text-[#292D32] focus:border-[#168E6A] focus:outline-none"
              >
                {SAMPLE_IMAGE_PRESETS.map((preset) => (
                  <option key={preset.label} value={preset.url}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-prompt" className="block text-xs font-semibold text-[#292D32]">
                Public Verification Question
              </label>
              <input
                id="report-prompt"
                type="text"
                maxLength={VALIDATION_LIMITS.PROMPT_MAX}
                value={verificationPrompt}
                onChange={(e) => setVerificationPrompt(e.target.value)}
                placeholder="e.g., What initials are inside the lid?"
                className="mt-1.5 w-full rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#292D32] focus:border-[#168E6A] focus:outline-none"
              />
            </div>
          </div>

          {/* Isolated Private Ownership Section */}
          <div
            data-no-spark="true"
            className="rounded-xl border border-[#168E6A]/35 bg-[#F8F9F7] p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F6B4F]">
              <Lock className="h-3.5 w-3.5" />
              <span>Private Ownership Verification (Never Displayed Publicly)</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="report-secret" className="block text-xs font-semibold text-[#292D32]">
                  Hidden Distinguishing Details / Contents
                </label>
                <input
                  id="report-secret"
                  type="text"
                  required
                  minLength={VALIDATION_LIMITS.SECRET_MIN}
                  maxLength={VALIDATION_LIMITS.SECRET_MAX}
                  value={secretMark}
                  onChange={(e) => setSecretMark(e.target.value)}
                  placeholder="Stored strictly in private custody record for Campus Security review"
                  className="mt-1 w-full rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#292D32] focus:border-[#168E6A] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="report-serial" className="block text-xs font-semibold text-[#292D32]">
                  Serial / Asset Tag / Key Code (Optional)
                </label>
                <input
                  id="report-serial"
                  type="text"
                  maxLength={VALIDATION_LIMITS.SERIAL_MAX}
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="e.g., C02YM492JHD5"
                  className="font-mono-tabular mt-1 w-full rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#292D32] focus:border-[#168E6A] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#B4B6B7]/35 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#B4B6B7] px-4 py-2 text-xs font-semibold text-[#292D32] transition-colors hover:bg-[#F8F9F7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#168E6A] px-5 py-2 text-xs font-semibold text-white transition-all duration-150 hover:bg-[#0F6B4F] active:scale-[0.98] disabled:opacity-60"
            >
              {submitting ? 'Encrypting & Submitting...' : 'Submit Secure Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
