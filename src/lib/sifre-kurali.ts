import { z } from 'zod'

/** Yeni şifre kuralı: kayıt, şifre sıfırlama ve Hesabım'da aynı. */
export const sifreKurali = z
  .string()
  .min(8, 'Şifre en az 8 karakter olmalı.')
  .regex(/[a-zA-ZğüşıöçĞÜŞİÖÇ]/, 'Şifre en az bir harf içermeli.')
  .regex(/[0-9]/, 'Şifre en az bir rakam içermeli.')
