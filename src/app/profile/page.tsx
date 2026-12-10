'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Camera, KeyRound, LogOut, Package, Shield, User } from 'lucide-react';
import { SafeImage } from '../../components/common/SafeImage';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import {
  deleteCloudinaryImages,
  isCloudinaryUrl,
  uploadOptimizedImageToCloudinary,
} from '../../utils/imageOptimizer';
import { AvatarCropModal } from '../../components/storefront/AvatarCropModal';

export default function ProfilePage() {
  const router = useRouter();
  const {
    firebaseUser,
    profile,
    loading: authLoading,
    isAdmin,
    hasPasswordProvider,
    getIdToken,
    updateMyProfile,
    linkPasswordToAccount,
    resendVerificationEmail,
    logout,
  } = useAuth();
  const { notifySuccess, notifyError } = useStore();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [defaultAddress, setDefaultAddress] = useState(profile?.defaultAddress || '');
  const [photoURL, setPhotoURL] = useState(profile?.photoURL || '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [linkingPassword, setLinkingPassword] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhone(profile.phone || '');
      setDefaultAddress(profile.defaultAddress || '');
      setPhotoURL(profile.photoURL || '');
    }
  }, [profile]);

  useEffect(() => {
    if (!authLoading && !firebaseUser) {
      router.replace('/login');
    }
  }, [authLoading, firebaseUser, router]);

  if (authLoading) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-16 text-center text-sm text-flow-muted">
        جاري تحميل البيانات...
      </main>
    );
  }

  if (!firebaseUser) {
    return null;
  }

  const handleSaveCroppedAvatar = async (croppedFile: File) => {
    setUploading(true);
    setFeedback(null);
    const previousPhotoUrl = photoURL || profile?.photoURL || '';
    try {
      const token = await getIdToken();
      if (!token) throw new Error('يرجى إعادة تسجيل الدخول');
      const res = await uploadOptimizedImageToCloudinary(
        croppedFile,
        token,
        'flow-flowers/avatars',
        croppedFile.name
      );
      if (!res.url) {
        notifyError('تعذر حفظ الصورة، يرجى المحاولة مرة أخرى.');
        return;
      }

      setPhotoURL(res.url);
      try {
        await updateMyProfile({
          displayName: displayName || profile?.displayName || 'عميل Flow',
          phone,
          defaultAddress,
          photoURL: res.url,
        });
      } catch (profileErr) {
        await deleteCloudinaryImages([res.url], token);
        throw profileErr;
      }

      if (
        previousPhotoUrl &&
        isCloudinaryUrl(previousPhotoUrl) &&
        previousPhotoUrl !== res.url
      ) {
        await deleteCloudinaryImages([previousPhotoUrl], token);
      }

      setAvatarModalOpen(false);
      notifySuccess('تم تحديث الصورة الشخصية بنجاح');
      setFeedback('تم تحديث الصورة الشخصية بنجاح.');
    } catch {
      notifyError('تعذر معالجة الصورة المختارة.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await updateMyProfile({ displayName, phone, defaultAddress, photoURL });
      notifySuccess('تم حفظ بيانات الحساب بنجاح');
      setFeedback('تم حفظ بياناتك بنجاح؛ سيتم ملؤها تلقائياً عند الطلب.');
    } catch {
      notifyError('حدث خطأ أثناء حفظ البيانات.');
      setFeedback('حدث خطأ أثناء حفظ البيانات.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-flow-ink">الملف الشخصي</h1>
        <Link
          href="/orders"
          className="inline-flex items-center gap-2 px-4 py-2 bg-flow-surface border border-flow-border text-sm font-semibold text-flow-ink rounded-lg hover:border-flow-accent"
        >
          <Package className="w-4 h-4 text-flow-accent" />
          <span>طلباتي</span>
        </Link>
      </div>

      {/* Verification Warning if Email/Password unverified */}
      {!firebaseUser.emailVerified && (
        <div className="bg-flow-gold-soft border border-flow-gold/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-flow-ink">
            حسابك غير مفعّل بعد بالبريد الإلكتروني. فعّل بريدك لإضافة التقييمات والصلاحيات الكاملة.
          </p>
          <button
            type="button"
            onClick={() => resendVerificationEmail()}
            className="px-4 py-2 bg-flow-accent text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            إرسال رابط التفعيل
          </button>
        </div>
      )}

      {/* Profile Form Only */}
      <form
        onSubmit={handleSave}
        className="bg-flow-card border border-flow-border rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between pb-4 border-b border-flow-border">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => setAvatarModalOpen(true)}
              aria-label="عرض أو تغيير الصورة الشخصية"
              className="relative group w-16 h-16 rounded-full cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-flow-accent"
            >
              <div className="w-full h-full rounded-full overflow-hidden bg-flow-surface border border-flow-border flex items-center justify-center">
                {photoURL ? (
                  <SafeImage src={photoURL} alt={displayName} className="w-full h-full object-cover" />
                ) : (
                  <User className="w-7 h-7 text-flow-muted" />
                )}
              </div>
              <span className="absolute inset-0 rounded-full bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                <Camera className="w-5 h-5" />
              </span>
              <span className="absolute -bottom-0.5 -left-0.5 w-6 h-6 rounded-full bg-flow-accent text-white border-2 border-flow-card flex items-center justify-center shadow-xs">
                <Camera className="w-3 h-3" />
              </span>
            </button>
            <div>
              <h2 dir="auto" className="text-lg font-bold text-flow-ink text-start">
                {profile?.displayName || 'حسابي'}
              </h2>
              <p className="text-xs text-flow-muted" dir="ltr">
                {firebaseUser.email}
              </p>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-flow-ink mb-1">
            الاسم <span className="text-flow-danger">*</span>
          </label>
          <input
            type="text"
            required
            dir={displayName ? 'auto' : 'rtl'}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={120}
            className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm text-start"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-flow-ink mb-1">
            رقم التليفون (للملء التلقائي عند الطلب)
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={30}
            placeholder="01xxxxxxxxx"
            className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm tabular-nums"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-flow-ink mb-1">
            العنوان الافتراضي (للملء التلقائي عند الطلب)
          </label>
          <textarea
            rows={3}
            value={defaultAddress}
            onChange={(e) => setDefaultAddress(e.target.value)}
            maxLength={400}
            placeholder="العنوان الكامل لتوصيل البوكيهات"
            className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
          />
        </div>

        {feedback && <p className="text-xs text-flow-accent font-medium">{feedback}</p>}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={
              saving ||
              displayName.trim().length === 0 ||
              (displayName === (profile?.displayName || '') &&
                phone === (profile?.phone || '') &&
                defaultAddress === (profile?.defaultAddress || ''))
            }
            className="flex-1 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {saving ? 'جاري الحفظ...' : 'حفظ البيانات'}
          </button>
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.push('/');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-flow-surface text-flow-ink text-sm font-medium rounded-lg hover:bg-flow-border/60 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>خروج</span>
          </button>
        </div>

        {isAdmin && (
          <Link
            href="/admin"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-flow-gold-soft border border-flow-gold/40 text-flow-ink text-sm font-semibold rounded-lg hover:bg-flow-gold/20"
          >
            <Shield className="w-4 h-4 text-flow-gold" />
            <span>دخول لوحة التحكم الإدارية</span>
          </Link>
        )}
      </form>

      {!hasPasswordProvider && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (newPassword.length < 6) {
              notifyError('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
              return;
            }
            setLinkingPassword(true);
            try {
              await linkPasswordToAccount(newPassword);
              setNewPassword('');
              notifySuccess('تم إضافة كلمة المرور؛ يمكنك الآن الدخول بالبريد أو بحساب Google');
            } catch {
              notifyError('تعذر إضافة كلمة المرور، يرجى المحاولة مرة أخرى');
            } finally {
              setLinkingPassword(false);
            }
          }}
          className="bg-flow-card border border-flow-border rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-flow-accent" />
            <h3 className="text-sm font-bold text-flow-ink">
              إضافة كلمة مرور لتسجيل الدخول بالبريد الإلكتروني
            </h3>
          </div>
          <p className="text-xs text-flow-muted">
            حسابك مرتبط حالياً بحساب Google؛ يمكنك تعيين كلمة مرور هنا للدخول بنفس البريد الإلكتروني وكلمة المرور أيضاً.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="password"
              required
              minLength={6}
              dir={newPassword ? 'ltr' : 'rtl'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="كلمة مرور جديدة (6 أحرف على الأقل)"
              className={`flex-1 px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm ${
                newPassword ? 'text-left' : 'text-right'
              }`}
            />
            <button
              type="submit"
              disabled={linkingPassword || newPassword.length < 6}
              className="px-5 py-2.5 bg-flow-accent text-white text-xs font-semibold rounded-lg hover:bg-flow-accent-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              {linkingPassword ? 'جاري الربط...' : 'تعيين كلمة المرور'}
            </button>
          </div>
        </form>
      )}

      <AvatarCropModal
        isOpen={avatarModalOpen}
        onClose={() => setAvatarModalOpen(false)}
        currentPhotoUrl={photoURL}
        userName={displayName || profile?.displayName || 'حسابي'}
        uploading={uploading}
        onSaveCroppedFile={handleSaveCroppedAvatar}
      />
    </main>
  );
}
