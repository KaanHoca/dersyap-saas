'use client'

import { useActionState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { daveteKatil } from './actions'

export function KatilFormu({ token }: { token: string }) {
  const [state, action, pending] = useActionState(daveteKatil.bind(null, token), {})
  return (
    <form action={action} className="flex flex-col gap-3">
      {state.error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" disabled={pending} className="w-full">
        {pending && <Loader2 className="size-4 animate-spin" />}
        Daveti kabul et
      </Button>
    </form>
  )
}
