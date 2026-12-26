import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type TouchEvent,
} from 'react'
import NftSearch from './NftSearch'
import './App.css'

type TelegramWebApp = {
  initData: string
  ready: () => void
  expand: () => void
}

type Profile = {
  telegramId: number
  username: string | null
  firstName: string
  photoUrl: string | null
  balance: number
}

type Recipient = {
  telegram_id: number
  username: string | null
  first_name: string
}

type Screen = 'home' | 'services' | 'nft' | 'transfer' | 'tasks' | 'referrals'

const telegram = (window as Window & {
  Telegram?: { WebApp?: TelegramWebApp }
}).Telegram?.WebApp

const screenOrder: Screen[] = [
  'home',
  'services',
  'nft',
  'transfer',
  'tasks',
  'referrals',
]

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

async function api<T>(
  initData: string,
  action: string,
  values: Record<string, unknown> = {},
): Promise<T> {
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Не заданы настройки Supabase в .env.local')
  }

  const response = await fetch(`${supabaseUrl}/functions/v1/telegram-api`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabaseKey,
    },
    body: JSON.stringify({ action, initData, ...values }),
  })

  const result = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(result.error || 'Не удалось выполнить запрос')
  }

  return result as T
}

function Icon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    chart: (
      <>
        <path d="M4 19V5" />
        <path d="M4 19h16" />
        <path d="M9 15V9" />
        <path d="M14 15V5" />
        <path d="M19 15v-4" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
    people: (
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20v-1.5a6.5 6.5 0 0 1 13 0V20" />
        <path d="M16 5a3.5 3.5 0 0 1 0 6.8" />
        <path d="M18 14.5a5.5 5.5 0 0 1 3.5 5.2" />
      </>
    ),
    tasks: (
      <>
        <path d="m5 12 4.5 4.5L19 7" />
        <circle cx="12" cy="12" r="9" />
      </>
    ),
    referral: (
      <>
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <path d="m8.7 10.7 6.6-4.4" />
        <path d="m8.7 13.3 6.6 4.4" />
      </>
    ),
    back: <path d="m15 18-6-6 6-6" />,
    arrowUp: (
      <>
        <path d="M12 19V5" />
        <path d="m6 11 6-6 6 6" />
      </>
    ),
    arrowDown: (
      <>
        <path d="M12 5v14" />
        <path d="m18 13-6 6-6-6" />
      </>
    ),
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  )
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [transitionDirection, setTransitionDirection] = useState(1)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [pageError, setPageError] = useState('')
  const [toast, setToast] = useState('')
  const [username, setUsername] = useState('')
  const [recipient, setRecipient] = useState<Recipient | null>(null)
  const [lookupMessage, setLookupMessage] = useState('')
  const [amountText, setAmountText] = useState('')
  const [promoCode, setPromoCode] = useState('')
  const [confirmAmount, setConfirmAmount] = useState<number | null>(null)
  const [transferKey, setTransferKey] = useState('')
  const [busy, setBusy] = useState(false)
  const swipeStart = useRef<{ x: number; y: number } | null>(null)

  const initData = telegram?.initData ?? ''

  useEffect(() => {
    telegram?.ready()
    telegram?.expand()

    if (!initData) {
      setPageError('Откройте приложение через Telegram, чтобы войти в аккаунт.')
      return
    }

    api<Profile>(initData, 'profile')
      .then(setProfile)
      .catch((error: Error) => setPageError(error.message))
  }, [initData])

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(''), 3000)
    return () => window.clearTimeout(timeout)
  }, [toast])

  useEffect(() => {
    if (screen !== 'transfer') return

    const cleanUsername = username.trim().replace(/^@/, '')
    setRecipient(null)
    setLookupMessage('')

    if (!/^[a-zA-Z0-9_]{5,32}$/.test(cleanUsername)) return

    let cancelled = false
    const timeout = window.setTimeout(() => {
      setLookupMessage('Ищем пользователя…')
      api<Recipient>(initData, 'lookup', { username: cleanUsername })
        .then((found) => {
          if (cancelled) return
          setRecipient(found)
          setLookupMessage(
            `Найден: ${found.first_name || `@${found.username}`}`,
          )
        })
        .catch((error: Error) => {
          if (cancelled) return
          setLookupMessage(error.message)
        })
    }, 1300)

    return () => {
      cancelled = true
      window.clearTimeout(timeout)
    }
  }, [username, screen, initData])

  function navigateTo(nextScreen: Screen) {
    const currentIndex = screenOrder.indexOf(screen)
    const nextIndex = screenOrder.indexOf(nextScreen)
    setTransitionDirection(nextIndex >= currentIndex ? 1 : -1)
    setScreen(nextScreen)
  }

  function goBack() {
    navigateTo('home')
    setConfirmAmount(null)
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    if (confirmAmount !== null) return

    const target = event.target
    if (
      target instanceof Element &&
      target.closest('input, textarea, .confirm-modal')
    ) {
      swipeStart.current = null
      return
    }

    const touch = event.touches[0]
    swipeStart.current = { x: touch.clientX, y: touch.clientY }
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    if (!swipeStart.current || confirmAmount !== null) return

    const touch = event.changedTouches[0]
    const deltaX = touch.clientX - swipeStart.current.x
    const deltaY = touch.clientY - swipeStart.current.y
    swipeStart.current = null

    if (Math.abs(deltaX) < 70 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) {
      return
    }

    const currentIndex = screenOrder.indexOf(screen)
    const nextIndex = deltaX < 0 ? currentIndex + 1 : currentIndex - 1
    const nextScreen = screenOrder[nextIndex]

    if (nextScreen) navigateTo(nextScreen)
  }

  async function refreshProfile() {
    const nextProfile = await api<Profile>(initData, 'profile')
    setProfile(nextProfile)
  }

  function startTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!/^[0-9]+$/.test(amountText)) {
      setToast('неверный ввод (Typeerr)')
      return
    }

    const amount = Number(amountText)
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setToast('неверный ввод (Typeerr)')
      return
    }

    if (amount > (profile?.balance ?? 0)) {
      setToast('недостаточно средств')
      return
    }

    if (!recipient) {
      setToast('Сначала укажите найденного пользователя')
      return
    }

    setTransferKey(crypto.randomUUID())
    setConfirmAmount(amount)
  }

  async function confirmTransfer() {
    if (!recipient || confirmAmount === null || !transferKey) return

    setBusy(true)
    try {
      await api(initData, 'transfer', {
        username: recipient.username,
        amount: confirmAmount,
        idempotencyKey: transferKey,
      })
      await refreshProfile()
      setConfirmAmount(null)
      setUsername('')
      setAmountText('')
      setToast('Перевод выполнен')
    } catch (error) {
      setToast((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function redeemPromo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!promoCode.trim()) {
      setToast('Введите промокод')
      return
    }

    setBusy(true)
    try {
      const result = await api<{ message: string }>(initData, 'redeem_promo', {
        code: promoCode.trim(),
      })
      await refreshProfile()
      setPromoCode('')
      setToast(result.message)
    } catch (error) {
      setToast((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!initData) {
    return (
      <main className="startup">
        <div className="startup-card">
          <h1>Откройте приложение в Telegram</h1>
          <p>{pageError}</p>
        </div>
      </main>
    )
  }

  if (!profile && !pageError) {
    return <main className="startup">Загрузка аккаунта…</main>
  }

  if (pageError && !profile) {
    return (
      <main className="startup">
        <div className="startup-card">
          <h1>Не удалось загрузить приложение</h1>
          <p>{pageError}</p>
        </div>
      </main>
    )
  }

  return (
    <main className="app-shell">
      {toast && (
        <div key={toast} className="toast" role="status">
          {toast}
        </div>
      )}

      <div
        key={screen}
        className="screen-content"
        data-direction={transitionDirection}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          swipeStart.current = null
        }}
      >
        {screen === 'home' && (
          <>
            <section className="balance-section">
              <div className="balance-label">Общий баланс</div>
              <div className="balance-value">
                <strong>
                  {(profile?.balance ?? 0).toLocaleString('ru-RU')}
                </strong>
                <span>Ntoken</span>
              </div>

              <div className="wallet-actions">
                <button
                  className="wallet-action"
                  onClick={() => setToast('функция пока что не работает')}
                >
                  <span className="wallet-icon">
                    <Icon name="arrowUp" />
                  </span>
                  Вывод
                </button>

                <button
                  className="wallet-action"
                  onClick={() =>
                    setToast(
                      'Скоро добавим другие способы оплаты. За пополнением обратитесь к разработчику.',
                    )
                  }
                >
                  <span className="wallet-icon">
                    <Icon name="arrowDown" />
                  </span>
                  Пополнение
                </button>
              </div>

              <p className="deposit-note">
                Скоро добавим другие способы оплаты. За пополнением обратитесь к{' '}
                <a
                  href="https://t.me/SupremeTheGod"
                  target="_blank"
                  rel="noreferrer"
                >
                  разработчику
                </a>
                .
              </p>
            </section>

            <a
              className="banner-placeholder"
              href="https://t.me/n9tydlink"
              target="_blank"
              rel="noreferrer"
            >
              <span>N9TYDTEAM</span>
              <small>КОМАНДА РАЗРАБОТЧИКОВ</small>
            </a>

            <h1 className="section-title">Сервисы</h1>
            <section className="service-grid">
              <button
                className="service-card service-card-wide"
                onClick={() => navigateTo('services')}
              >
                <span className="service-icon green">
                  <Icon name="chart" />
                </span>
                <strong>Услуги</strong>
              </button>

              <button
                className="service-card service-card-wide"
                onClick={() => navigateTo('transfer')}
              >
                <span className="service-icon orange">
                  <Icon name="people" />
                </span>
                <strong>Передача Ntoken</strong>
              </button>

              <button
                className="service-card"
                onClick={() => navigateTo('tasks')}
              >
                <span className="service-icon blue">
                  <Icon name="tasks" />
                </span>
                <strong>Промокоды</strong>
                <span className="service-caption">
                  Вводите промокоды и получайте награды
                </span>
              </button>

              <button
                className="service-card"
                onClick={() => navigateTo('referrals')}
              >
                <span className="service-icon tan">
                  <Icon name="referral" />
                </span>
                <strong>Рефералы</strong>
              </button>
            </section>
          </>
        )}

        {screen !== 'home' && screen !== 'nft' && (
          <header className="page-header">
            <button
              className="back-button"
              onClick={goBack}
              aria-label="Назад"
            >
              <Icon name="back" />
            </button>
            <h1>
              {screen === 'transfer' && 'Передача Ntoken'}
              {screen === 'services' && 'Услуги'}
              {screen === 'tasks' && 'Задания'}
              {screen === 'referrals' && 'Реферальная программа'}
            </h1>
          </header>
        )}

        {screen === 'transfer' && (
          <section className="panel transfer-panel">
            <div className="person-row">
              <div className="avatar">
                {profile?.photoUrl ? (
                  <img src={profile.photoUrl} alt="" />
                ) : (
                  'Вы'
                )}
              </div>
              <div className="person-details">
                <span className="muted">Отправитель</span>
                <strong>Вы</strong>
              </div>
              <span className="person-tag">Ntoken</span>
            </div>

            <div className="person-row">
              <div className="avatar recipient-avatar">
                {recipient?.first_name?.slice(0, 1).toUpperCase() || ''}
              </div>
              <label className="recipient-field">
                <span className="muted">Получатель</span>
                <input
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="@username"
                  autoComplete="off"
                  maxLength={33}
                />
              </label>
            </div>

            <p className="lookup-message">
              {lookupMessage || 'Введите username получателя'}
            </p>

            <form onSubmit={startTransfer}>
              <label className="amount-field">
                <span>Сумма:</span>
                <input
                  value={amountText}
                  onChange={(event) => setAmountText(event.target.value)}
                  placeholder="0"
                  inputMode="numeric"
                  autoComplete="off"
                />
                <b>Nt</b>
              </label>
              <button className="primary-button" type="submit">
                Провести транзакцию
              </button>
            </form>
          </section>
        )}

        {screen === 'services' && (
          <section className="service-grid service-grid-single">
            <button className="service-card nft-service-card" onClick={() => navigateTo('nft')}>
              <span className="nft-service-meta">
                <span className="service-icon blue">
                  <Icon name="search" />
                </span>
                <span className="nft-service-free">FREE</span>
                <span className="nft-service-status">в тестировании</span>
              </span>
              <strong>NFT-поиск</strong>
              <span className="nft-service-description">Поиск подарков по коллекции и атрибутам</span>
            </button>
          </section>
        )}

        {screen === 'nft' && (
          <NftSearch onBack={() => navigateTo('services')} />
        )}

        {screen === 'tasks' && (
          <section className="panel promo-panel">
            <h2>Промокоды</h2>
            <p className="muted">
              Вводите промокоды и получайте награды
            </p>
            <form onSubmit={redeemPromo}>
              <label className="promo-label" htmlFor="promo-code">
                Введите промокод
              </label>
              <input
                id="promo-code"
                className="text-input"
                value={promoCode}
                onChange={(event) => setPromoCode(event.target.value)}
                placeholder="Промокод"
                autoComplete="off"
                maxLength={64}
              />
              <button
                className="primary-button"
                type="submit"
                disabled={busy}
              >
                {busy ? 'Проверяем…' : 'Подтвердить'}
              </button>
            </form>
          </section>
        )}

        {screen === 'referrals' && (
          <section className="panel referral-panel">
            <div className="referral-symbol">
              <Icon name="people" />
            </div>
            <h2>Пригласите друзей</h2>
            <p className="muted">
              Приглашайте знакомых и получайте Ntoken за каждого зашедшего по
              вашей реферальной ссылке. Вы получите 2 Nt.
            </p>
            <p className="referral-unavailable">
              Генерация ссылки и начисление награды ещё не подключены на сервере.
            </p>
          </section>
        )}

        {confirmAmount !== null && (
          <div className="modal-backdrop" role="presentation">
            <section className="confirm-modal" role="dialog" aria-modal="true">
              <h2>Подтверждение перевода</h2>
              <p>
                Подтверждаете совершить транзакцию на{' '}
                <strong>{confirmAmount} Ntoken</strong>?
              </p>
              <div className="modal-actions">
                <button
                  className="secondary-button"
                  onClick={() => setConfirmAmount(null)}
                  disabled={busy}
                >
                  Отмена
                </button>
                <button
                  className="primary-button"
                  onClick={confirmTransfer}
                  disabled={busy}
                >
                  {busy ? 'Обработка…' : 'Подтвердить'}
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  )
}