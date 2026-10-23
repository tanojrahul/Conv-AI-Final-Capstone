import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en'
import te from './te'

const stored = (() => {
  try {
    return JSON.parse(localStorage.getItem('bhasha-auth') || '{}')?.state?.user?.ui_lang as string | undefined
  } catch {
    return undefined
  }
})()

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, te: { translation: te } },
  lng: stored ?? (navigator.language.startsWith('te') ? 'te' : 'en'),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnObjects: true,
})

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng
})
document.documentElement.lang = i18n.language

export default i18n
