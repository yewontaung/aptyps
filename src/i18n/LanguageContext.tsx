import React, { createContext, useContext } from 'react';

export type AppLanguage = 'my' | 'en';

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
  /** Returns Burmese text when language === 'my', otherwise English text. */
  L: (myText: string, enText: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'my',
  setLanguage: () => {},
  toggleLanguage: () => {},
  L: (myText) => myText,
});

export function LanguageProvider({
  language,
  onChangeLanguage,
  children,
}: {
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  children: React.ReactNode;
}) {
  const value: LanguageContextValue = {
    language,
    setLanguage: onChangeLanguage,
    toggleLanguage: () => onChangeLanguage(language === 'my' ? 'en' : 'my'),
    L: (myText, enText) => (language === 'my' ? myText : enText),
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
