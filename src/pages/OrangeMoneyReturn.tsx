import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { SiteLayout } from '../components/site/SiteLayout'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'

type PaymentStatus = Awaited<ReturnType<typeof api.orangeMoneyPaymentStatus>>

export default function OrangeMoneyReturn() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const { user, loading } = useAuth()
  const orderId = searchParams.get('order_id') || ''
  const [payment, setPayment] = useState<PaymentStatus | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!orderId || !user) return
    let active = true
    let timer: number | undefined

    const refresh = async () => {
      try {
        const result = await api.orangeMoneyPaymentStatus(orderId)
        if (!active) return
        setPayment(result)
        setError('')
        if (result.status === 'pending') timer = window.setTimeout(refresh, 5000)
      } catch (statusError) {
        if (!active) return
        setError(statusError instanceof Error ? statusError.message : 'Impossible de vérifier le paiement.')
      }
    }

    void refresh()
    return () => {
      active = false
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [orderId, retry, user])

  if (loading) {
    return <SiteLayout><main className="mx-auto max-w-xl px-4 py-16 text-center">Chargement…</main></SiteLayout>
  }
  if (!user) {
    const redirect = `${location.pathname}${location.search}`
    return <Navigate to={`/auth?mode=signin&redirect=${encodeURIComponent(redirect)}`} replace />
  }

  const returnTo = payment?.target_type === 'document' ? '/contrats-edl?tab=requests' : '/candidatures'
  const title = payment?.status === 'success'
    ? 'Paiement confirmé'
    : payment?.status === 'failed' || payment?.status === 'expired'
      ? 'Paiement non confirmé'
      : 'Vérification du paiement'

  return (
    <SiteLayout>
      <main className="mx-auto max-w-xl px-4 py-12">
        <section className="rounded-2xl border border-border bg-white p-6 text-center shadow-sm sm:p-8">
          {payment?.status === 'success'
            ? <CheckCircle2 className="mx-auto h-12 w-12 text-brand-green" />
            : error || payment?.status === 'failed' || payment?.status === 'expired'
              ? <AlertCircle className="mx-auto h-12 w-12 text-amber-600" />
              : <Loader2 className="mx-auto h-12 w-12 animate-spin text-brand-cyan" />}
          <h1 className="bebas mt-4 text-3xl">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {error
              ? error
              : payment?.status === 'success'
                ? `La transaction ${payment.order_id} a été confirmée par Orange Money.`
                : payment?.status === 'failed' || payment?.status === 'expired'
                  ? 'Orange Money n’a pas confirmé le règlement. Si tu as été débité, contacte notre équipe avant de réessayer.'
                  : 'Nous attendons la confirmation sécurisée d’Orange Money. Ne relance pas le paiement pendant cette vérification.'}
          </p>
          {payment?.status === 'pending' && <p className="mt-2 text-xs text-muted-foreground">Référence de commande : {payment.order_id}</p>}
          {error && (
            <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-5 rounded-xl border border-border px-4 py-2 text-sm font-semibold">
              Vérifier à nouveau
            </button>
          )}
          {payment?.status === 'success' && (
            <Link to={returnTo} className="mt-6 inline-flex rounded-xl bg-brand-cyan px-5 py-3 text-sm font-bold text-white">
              {payment.target_type === 'document' ? 'Voir mes demandes' : 'Retour à mes candidatures'}
            </Link>
          )}
          {(payment?.status === 'failed' || payment?.status === 'expired') && (
            <Link to={returnTo} className="mt-6 inline-flex rounded-xl border border-border px-5 py-3 text-sm font-semibold">
              Retourner à Coloc’KOO
            </Link>
          )}
          {!orderId && <p role="alert" className="mt-4 text-sm text-red-700">La référence de paiement est absente de l’URL de retour.</p>}
        </section>
      </main>
    </SiteLayout>
  )
}
