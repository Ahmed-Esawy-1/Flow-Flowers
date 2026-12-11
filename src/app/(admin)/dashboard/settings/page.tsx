'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { useStore } from '../../../../context/StoreContext';
import { DEFAULT_LOGO_URL, saveSiteSettings } from '../../../../services/firestoreService';
import { ImageUploaderField } from '../../../../components/admin/ImageUploaderField';
import {
  deleteCloudinaryImages,
  isCloudinaryUrl,
  resolvePendingImagesForSave,
  revokePendingImageUrl,
} from '../../../../utils/imageOptimizer';

export default function SiteSettingsPage() {
  const { getIdToken } = useAuth();
  const { settings, refreshCatalog, notifySuccess, notifyError } = useStore();
  const [siteName, setSiteName] = useState(settings.siteName || 'Flow');
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber || '');
  const [logoImages, setLogoImages] = useState<string[]>([
    settings.logoUrl || DEFAULT_LOGO_URL,
  ]);
  const [seoTitle, setSeoTitle] = useState(settings.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(settings.seoDescription || '');
  const [seoKeywords, setSeoKeywords] = useState(settings.seoKeywords || '');
  const [ogImages, setOgImages] = useState<string[]>([
    settings.ogImageUrl || DEFAULT_LOGO_URL,
  ]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSiteName(settings.siteName || 'Flow');
    setWhatsappNumber(settings.whatsappNumber || '');
    setLogoImages([settings.logoUrl || DEFAULT_LOGO_URL]);
    setSeoTitle(settings.seoTitle || '');
    setSeoDescription(settings.seoDescription || '');
    setSeoKeywords(settings.seoKeywords || '');
    setOgImages([settings.ogImageUrl || DEFAULT_LOGO_URL]);
  }, [settings]);

  const initialSiteName = settings.siteName || 'Flow';
  const initialWhatsapp = settings.whatsappNumber || '';
  const initialLogo = settings.logoUrl || DEFAULT_LOGO_URL;
  const initialSeoTitle = settings.seoTitle || '';
  const initialSeoDescription = settings.seoDescription || '';
  const initialSeoKeywords = settings.seoKeywords || '';
  const initialOgImage = settings.ogImageUrl || DEFAULT_LOGO_URL;

  const isFormValid =
    siteName.trim().length > 0 &&
    whatsappNumber.trim().length >= 6 &&
    seoTitle.trim().length > 0 &&
    seoDescription.trim().length > 0;

  const hasChanges =
    siteName !== initialSiteName ||
    whatsappNumber !== initialWhatsapp ||
    (logoImages[0] || DEFAULT_LOGO_URL) !== initialLogo ||
    seoTitle !== initialSeoTitle ||
    seoDescription !== initialSeoDescription ||
    seoKeywords !== initialSeoKeywords ||
    (ogImages[0] || DEFAULT_LOGO_URL) !== initialOgImage;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const newlyUploadedUrls: string[] = [];
    let authToken: string | null = null;
    try {
      const hasPending =
        logoImages.some((img) => img.startsWith('blob:')) ||
        ogImages.some((img) => img.startsWith('blob:'));
      authToken = await getIdToken();
      if (hasPending && !authToken) {
        throw new Error('يرجى إعادة تسجيل الدخول لحفظ الصور');
      }

      const logoRes = await resolvePendingImagesForSave(
        logoImages,
        authToken || '',
        'flow-flowers'
      );
      newlyUploadedUrls.push(...logoRes.newlyUploadedUrls);

      const ogRes = await resolvePendingImagesForSave(
        ogImages,
        authToken || '',
        'flow-flowers'
      );
      newlyUploadedUrls.push(...ogRes.newlyUploadedUrls);

      const finalLogoUrl = logoRes.resolvedUrls[0] || DEFAULT_LOGO_URL;
      const finalOgUrl = ogRes.resolvedUrls[0] || DEFAULT_LOGO_URL;

      await saveSiteSettings({
        ...settings,
        siteName,
        logoUrl: finalLogoUrl,
        whatsappNumber,
        seoTitle,
        seoDescription,
        seoKeywords,
        ogImageUrl: finalOgUrl,
      });

      const oldUrlsToDelete: string[] = [];
      if (
        settings.logoUrl &&
        isCloudinaryUrl(settings.logoUrl) &&
        settings.logoUrl !== finalLogoUrl &&
        settings.logoUrl !== finalOgUrl
      ) {
        oldUrlsToDelete.push(settings.logoUrl);
      }
      if (
        settings.ogImageUrl &&
        isCloudinaryUrl(settings.ogImageUrl) &&
        settings.ogImageUrl !== finalOgUrl &&
        settings.ogImageUrl !== finalLogoUrl
      ) {
        oldUrlsToDelete.push(settings.ogImageUrl);
      }
      if (oldUrlsToDelete.length > 0 && authToken) {
        await deleteCloudinaryImages(oldUrlsToDelete, authToken);
      }
      [...logoRes.pendingBlobUrls, ...ogRes.pendingBlobUrls].forEach(revokePendingImageUrl);

      await refreshCatalog();
      notifySuccess('تم حفظ معلومات الموقع وإعدادات SEO بنجاح');
    } catch (err) {
      if (newlyUploadedUrls.length > 0 && authToken) {
        await deleteCloudinaryImages(newlyUploadedUrls, authToken);
      }
      notifyError(err instanceof Error && err.message ? err.message : 'تعذر حفظ إعدادات الموقع');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-flow-ink">معلومات الموقع و SEO</h1>
        <p className="text-xs text-flow-muted mt-1">
          التحكم باسم المتجر، الشعار، رقم الواتساب، وعلامات محركات البحث
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-flow-card border border-flow-border rounded-xl p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              اسم الموقع <span className="text-flow-danger">*</span>
            </label>
            <input
              type="text"
              required
              dir="auto"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              maxLength={100}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm text-start"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              رقم الواتساب <span className="text-flow-danger">*</span>
            </label>
            <input
              type="text"
              required
              minLength={6}
              dir="ltr"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              maxLength={30}
              placeholder="2010XXXXXXXX"
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm text-left tabular-nums"
            />
          </div>
        </div>

        <ImageUploaderField
          images={logoImages}
          onChange={setLogoImages}
          single
          label="شعار الموقع (Logo)"
        />

        <div className="border-t border-flow-border pt-4 space-y-4">
          <h2 className="text-base font-bold text-flow-ink">تحسين محركات البحث (SEO)</h2>

          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              عنوان الصفحة (SEO Title) <span className="text-flow-danger">*</span>
            </label>
            <input
              type="text"
              required
              dir="auto"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              maxLength={140}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm text-start"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              وصف الموقع (Meta Description) <span className="text-flow-danger">*</span>
            </label>
            <textarea
              rows={2}
              required
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              maxLength={320}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              الكلمات المفتاحية (Keywords)
            </label>
            <input
              type="text"
              value={seoKeywords}
              onChange={(e) => setSeoKeywords(e.target.value)}
              maxLength={400}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
            />
          </div>

          <ImageUploaderField
            images={ogImages}
            onChange={setOgImages}
            single
            label="صورة المشاركة الاجتماعية (OpenGraph Image)"
          />
        </div>

        <button
          type="submit"
          disabled={saving || !isFormValid || !hasChanges}
          className="px-6 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
        </button>
      </form>
    </div>
  );
}
