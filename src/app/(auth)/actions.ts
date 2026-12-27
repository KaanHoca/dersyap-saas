'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { DAVET_CEREZI, DAVET_YOLU } from '@/lib/davet'
import { env } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'

export type ActionState = {
  error?: string
  success?: string
}

const girisSchema = z.object({
  email: z.email({ message: 'Geçerli bir e-posta adresi girin.' }),
  password: z.string().min(1, 'Şifrenizi girin.'),
})

const sifreKurali = z
  .string()
  .min(8, 'Şifre en az 8 karakter olmalı.')
  .regex(/[a-zA-ZğüşıöçĞÜŞİÖÇ]/, 'Şifre en az bir harf içermeli.')
  .regex(/[0-9]/, 'Şifre en az bir rakam içermeli.')

const kayitSchema = z.object({
  firstName: z.string().trim().min(2, 'Adınızı girin.'),
  lastName: z.string().trim().min(2, 'Soyadınızı girin.'),
  email: z.email({ message: 'Geçerli bir e-posta adresi girin.' }),
  password: sifreKurali,
})

const yeniSifreSchema = z
  .object({ password: sifreKurali, passwordRepeat: z.string() })
  .refine((d) => d.password === d.passwordRepeat, { message: 'Şifreler aynı değil.' })

/**
 * Supabase hata mesajlarını Türkçeleştirir.
 *
 * Ham mesajları kullanıcıya göstermek iki sorun yaratır: İngilizce olmaları ve
 * bazılarının gereğinden fazla bilgi vermesi. "User already registered"
 * mesajı, bir e-postanın sistemde kayıtlı olduğunu doğrular; bu kayıt
 * ekranında bilinçli olarak sızdırılmaz.
 */
function translateAuthError(message: string): string {
  const normalized = message.toLowerCase()

  if (normalized.includes('invalid login credentials')) {
    return 'E-posta veya şifre hatalı.'
  }
  if (normalized.includes('email not confirmed')) {
    return 'E-posta adresinizi doğrulamanız gerekiyor. Gelen kutunuzu kontrol edin.'
  }
  if (normalized.includes('user already registered')) {
    return 'Bu e-posta adresiyle işlem tamamlanamadı. Şifrenizi hatırlamıyorsanız sıfırlayabilirsiniz.'
  }
  if (normalized.includes('rate limit') || normalized.includes('too many')) {
    return 'Çok fazla deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.'
  }
  if (normalized.includes('password')) {
    return 'Şifre gereksinimleri karşılanmıyor.'
  }
  return 'İşlem tamamlanamadı. Lütfen tekrar deneyin.'
}

export async function girisYap(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = girisSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Bilgileri kontrol edin.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)

  if (error) {
    return { error: translateAuthError(error.message) }
  }

  // Açık yönlendirmeyi önle: yalnız site-içi mutlak yol kabul edilir.
  // '//evil.com' (protokol-göreli) ve '/\evil.com' (ters bölü hilesi) dış
  // adreslere kaçış sağladığından reddedilir.
  const devam = formData.get('devam')
  const guvenliDevam =
    typeof devam === 'string' &&
    devam.startsWith('/') &&
    !devam.startsWith('//') &&
    !devam.startsWith('/\\')
      ? devam
      : '/panel'
  revalidatePath('/', 'layout')
  redirect(guvenliDevam)
}

export async function kayitOl(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = kayitSchema.safeParse({
    firstName: formData.get('firstName'),
    lastName: formData.get('lastName'),
    email: formData.get('email'),
    password: formData.get('password'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Bilgileri kontrol edin.' }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      // Bu alanlar auth.users.raw_user_meta_data'ya yazılır; veritabanındaki
      // tetikleyici profiles kaydını buradan doldurur.
      data: {
        first_name: parsed.data.firstName,
        last_name: parsed.data.lastName,
      },
      emailRedirectTo: `${env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=/kurum-olustur`,
    },
  })

  if (error) {
    return { error: translateAuthError(error.message) }
  }

  // E-posta doğrulaması kapalıysa signUp doğrudan oturum döner: kullanıcıyı
  // "e-postanı kontrol et" ekranında bekletmek yerine onboarding'e alıyoruz.
  // Doğrulama açıksa (oturum yok) klasik doğrulama mesajı gösterilir.
  // Davet bağlantısıyla gelindiyse kurum açmak yerine davete dönülür.
  const devam = formData.get('devam')
  const davet = typeof devam === 'string' && DAVET_YOLU.test(devam) ? devam : null

  if (data.session) {
    revalidatePath('/', 'layout')
    redirect(davet ?? '/kurum-olustur')
  }

  if (davet) {
    // E-posta doğrulama bağlantısı sabit adrese döner; davet yolu çerezde bekler.
    ;(await cookies()).set(DAVET_CEREZI, davet, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    })
    return {
      success:
        'Hesabınız oluşturuldu. E-posta adresinize gönderdiğimiz bağlantıya tıklayarak doğrulayın; ardından davet ekranına döneceksiniz. E-posta birkaç dakika içinde gelmezse bu adresle zaten bir hesabınız olabilir: giriş yapmayı ya da şifrenizi sıfırlamayı deneyin.',
    }
  }

  // Adres zaten kayıtlıysa Supabase mail göndermez ama aynı yanıtı verir (adres taramasını önlemek için);
  // yanıtı ayırmıyoruz, yönlendirmeyi herkese gösterilen metne koyuyoruz.
  return {
    success:
      'Hesabınız oluşturuldu. E-posta adresinize gönderdiğimiz bağlantıya tıklayarak doğrulayın. E-posta birkaç dakika içinde gelmezse bu adresle zaten bir hesabınız olabilir: giriş yapmayı ya da şifrenizi sıfırlamayı deneyin.',
  }
}

export async function sifreSifirlamaGonder(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = formData.get('email')
  const parsed = z.email().safeParse(email)

  if (!parsed.success) {
    return { error: 'Geçerli bir e-posta adresi girin.' }
  }

  const supabase = await createClient()
  await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=/sifre-sifirla`,
  })

  // Hata olsa da aynı mesaj dönüyor: aksi halde bu ekran, bir e-postanın
  // sistemde kayıtlı olup olmadığını sorgulamak için kullanılabilirdi.
  return {
    success:
      'Eğer bu adresle kayıtlı bir hesap varsa, şifre sıfırlama bağlantısı gönderildi.',
  }
}

/**
 * Şifre sıfırlama bağlantısından gelen kullanıcının yeni şifresini kaydeder.
 * Bağlantı (/auth/confirm, type=recovery) oturumu açmış olmalı.
 */
export async function sifreGuncelle(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = yeniSifreSchema.safeParse({
    password: formData.get('password'),
    passwordRepeat: formData.get('passwordRepeat'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Şifreyi kontrol edin.' }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Bağlantının süresi dolmuş. Yeni bir sıfırlama bağlantısı isteyin.' }
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) {
    if (error.message.toLowerCase().includes('different from the old')) {
      return { error: 'Yeni şifre eskisiyle aynı olamaz.' }
    }
    return { error: translateAuthError(error.message) }
  }

  revalidatePath('/', 'layout')
  redirect('/panel')
}

export async function cikisYap() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/giris')
}
