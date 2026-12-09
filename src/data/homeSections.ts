export interface HomeSectionOption {
  id: string;
  label: string;
}

export const HOME_SECTION_OPTIONS: HomeSectionOption[] = [
  { id: 'hero-section', label: 'الواجهة الرئيسية (الهيرو)' },
  { id: 'discounts-section', label: 'قسم الخصومات والعروض' },
  { id: 'featured-products-section', label: 'قسم المنتجات المختارة' },
  { id: 'packages-section', label: 'قسم الباقات والعروض الخاصة' },
  { id: 'reviews-section', label: 'قسم آراء العملاء' },
];

export function getHomeSectionLabel(sectionId: string): string {
  return (
    HOME_SECTION_OPTIONS.find((s) => s.id === sectionId)?.label || 'قسم في الصفحة الرئيسية'
  );
}
