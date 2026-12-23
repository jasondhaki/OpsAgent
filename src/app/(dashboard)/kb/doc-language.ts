import { languageLabel } from '@/lib/labels';

/** A document in 'mixed' is written in both languages; a customer message in 'mixed' is usually Banglish. */
export const docLanguage = (l: string) => (l === 'mixed' ? 'Bangla and English' : languageLabel(l));
