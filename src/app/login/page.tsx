'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';

export default function LoginPage() {
  const router = useRouter();
  const {
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendPasswordReset,
    firebaseUser,
  } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showDuplicateActions, setShowDuplicateActions] = useState(false);

  useEffect(() => {
    if (firebaseUser) {
      router.replace('/profile');
    }
  }, [firebaseUser, router]);

  if (firebaseUser) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setShowDuplicateActions(false);
    setLoading(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail(name, email, password);
      }
      router.push('/profile');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : '';

      if (msg === 'AUTH_EXISTS_GOOGLE') {
        setShowDuplicateActions(true);
        setErrorMsg(
          'هذا البريد الإلكتروني مسجّل بالفعل عبر حساب Google. يمكنك الدخول مباشرة بزر «المتابعة عبر حساب Google»، أو إرسال رابط تعيين كلمة مرور لاستخدام الدخول بالبريد وكلمة المرور على نفس الحساب.'
        );
      } else if (
        msg === 'AUTH_EXISTS_EMAIL' ||
        code === 'auth/email-already-in-use' ||
        msg.includes('email-already-in-use')
      ) {
        setShowDuplicateActions(true);
        setErrorMsg(
          'هذا البريد الإلكتروني مسجّل بالفعل (بالبريد أو عبر حساب Google). سجّل الدخول بدلاً من إنشاء حساب جديد، أو أرسل رابط تعيين كلمة مرور على بريدك.'
        );
      } else if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'تسجيل الدخول بالبريد وكلمة المرور غير مفعّل بعد في Firebase Console؛ يرجى تفعيله أو استخدام تسجيل الدخول بحساب Google.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        msg.includes('invalid-credential') ||
        msg.includes('wrong-password')
      ) {
        setErrorMsg(
          'البريد الإلكتروني أو كلمة المرور غير صحيحة. إذا كنت مسجلاً بحساب Google سابقاً، ادخل عبر Google أو استخدم «نسيت / تعيين كلمة المرور».'
        );
      } else if (code === 'auth/weak-password' || msg.includes('weak-password')) {
        setErrorMsg('كلمة المرور ضعيفة؛ يرجى اختيار 6 أحرف على الأقل.');
      } else if (code === 'auth/invalid-email' || msg.includes('invalid-email')) {
        setErrorMsg('صيغة البريد الإلكتروني غير صحيحة.');
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg('تم إرسال محاولات كثيرة متتالية، يرجى الانتظار قليلاً ثم المحاولة.');
      } else {
        setErrorMsg('تعذر إتمام العملية، يرجى التحقق من البيانات والمحاولة مجدداً.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('يرجى كتابة بريدك الإلكتروني أولاً لإرسال رابط تعيين كلمة المرور.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(cleanEmail);
      setShowDuplicateActions(false);
      setInfoMsg(
        'تم إرسال رابط تعيين / إعادة تعيين كلمة المرور إلى بريدك الإلكتروني. بعد التعيين يمكنك الدخول بالبريد وكلمة المرور أو بحساب Google.'
      );
    } catch {
      setErrorMsg('تعذر إرسال رابط التعيين؛ تأكد من صحة البريد الإلكتروني.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setShowDuplicateActions(false);
    setLoading(true);
    try {
      await loginWithGoogle();
      router.push('/profile');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/account-exists-with-different-credential') {
        setErrorMsg('هذا البريد مرتبط بطريقة دخول أخرى؛ يرجى تسجيل الدخول بالبريد وكلمة المرور.');
      } else {
        setErrorMsg('تم إلغاء تسجيل الدخول بحساب جوجل أو تعذر الاتصال.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="max-w-md mx-auto px-4 py-14">
      <div className="bg-flow-card border border-flow-border rounded-xl p-6 sm:p-8 space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-flow-ink mb-1">
            {mode === 'login' ? 'تسجيل الدخول إلى Flow' : 'إنشاء حساب جديد'}
          </h1>
          <p className="text-xs text-flow-muted">
            تابع طلباتك واحفظ بيانات التوصيل للملء التلقائي عند الشراء
          </p>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-flow-surface rounded-lg">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
              setInfoMsg(null);
              setShowDuplicateActions(false);
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-flow-card text-flow-ink shadow-sm' : 'text-flow-muted'
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
              setInfoMsg(null);
              setShowDuplicateActions(false);
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-flow-card text-flow-ink shadow-sm' : 'text-flow-muted'
            }`}
          >
            حساب جديد
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-flow-ink mb-1">
                الاسم بالكامل <span className="text-flow-danger">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={120}
                className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm focus:outline-none focus:border-flow-accent"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              البريد الإلكتروني <span className="text-flow-danger">*</span>
            </label>
            <input
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm text-left focus:outline-none focus:border-flow-accent"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-flow-ink">
                كلمة المرور <span className="text-flow-danger">*</span>
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={handleResetPassword}
                  disabled={loading}
                  className="text-[11px] font-medium text-flow-accent hover:underline cursor-pointer"
                >
                  نسيت / تعيين كلمة المرور؟
                </button>
              )}
            </div>
            <input
              type="password"
              required
              minLength={6}
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm text-left focus:outline-none focus:border-flow-accent"
            />
          </div>

          {errorMsg && (
            <div className="bg-red-50/70 border border-red-200 rounded-lg p-3 space-y-2.5">
              <p className="text-xs text-flow-danger leading-relaxed">{errorMsg}</p>
              {showDuplicateActions && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setErrorMsg(null);
                      setShowDuplicateActions(false);
                    }}
                    className="px-3 py-1.5 bg-flow-card border border-flow-border text-flow-ink text-xs font-semibold rounded-md hover:border-flow-accent cursor-pointer"
                  >
                    الانتقال لتسجيل الدخول
                  </button>
                  <button
                    type="button"
                    onClick={handleResetPassword}
                    disabled={loading}
                    className="px-3 py-1.5 bg-flow-accent text-white text-xs font-semibold rounded-md hover:bg-flow-accent-hover cursor-pointer"
                  >
                    تعيين كلمة مرور لهذا البريد
                  </button>
                </div>
              )}
            </div>
          )}

          {infoMsg && (
            <p className="text-xs text-flow-accent bg-flow-surface border border-flow-border rounded-lg p-3 leading-relaxed">
              {infoMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={
              loading ||
              !email.trim().includes('@') ||
              password.length < 6 ||
              (mode === 'register' && name.trim().length === 0)
            }
            className="w-full py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? 'يرجى الانتظار...' : mode === 'login' ? 'دخول بالبريد' : 'إنشاء الحساب'}
          </button>
        </form>

        <div className="relative flex items-center justify-center text-xs text-flow-muted">
          <span className="bg-flow-card px-3 z-10">أو</span>
          <div className="absolute inset-x-0 h-px bg-flow-border" />
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="w-full py-2.5 px-4 bg-flow-surface border border-flow-border text-flow-ink text-sm font-semibold rounded-lg hover:border-flow-accent transition-colors cursor-pointer"
        >
          المتابعة عبر حساب Google
        </button>
      </div>
    </main>
  );
}
