import { useEffect, useMemo, useState } from 'react'
import './NftSearch.css'

type Attribute = {
  id: number
  name: string
  rarity_permille?: number
  tier?: string
  image?: string
  image_large?: string
  colors?: number[]
}

type Collection = {
  slug: string
  title: string
  live?: number
  models: number
  backdrops: number
  symbols: number
  icon: string
}

type CollectionDetails = {
  models: Attribute[]
  backdrops: Attribute[]
  symbols: Attribute[]
}

type Owner = {
  id: string
  kind: string
  name: string
  username?: string
  photo?: string
  premium?: boolean
  address?: string
}

type OwnerProfile = Owner & {
  tg_id?: number | string
  gifts?: number
}

type Gift = {
  slug: string
  collection: string
  num: number
  model: Attribute
  backdrop: Attribute
  symbol: Attribute
  image: { small: string; medium: string; large: string; card: string }
  owner: Owner
}

type GiftsResponse = {
  count: number
  items: Gift[]
  next?: string
}

type Sheet = 'collection' | 'model' | 'backdrop' | 'symbol' | null

const apiBase = '/api/nft'
const apiToken = import.meta.env.VITE_0351_API_TOKEN

async function fetchApi<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: apiToken ? { Authorization: `Bearer ${apiToken}` } : {},
  })
  const result = await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      result && typeof result.error === 'string'
        ? result.error
        : `0351 API вернул ошибку (${response.status})`
    throw new Error(message)
  }

  return result as T
}

function rarityValue(attribute: Attribute) {
  if (attribute.rarity_permille !== undefined) {
    return attribute.rarity_permille
  }

  const tierOrder: Record<string, number> = {
    legendary: 1,
    epic: 2,
    rare: 3,
    uncommon: 4,
  }
  return tierOrder[attribute.tier ?? ''] ?? 5
}

function rarityLabel(attribute: Attribute) {
  if (attribute.rarity_permille !== undefined) {
    return `${(attribute.rarity_permille / 10).toLocaleString('ru-RU')}%`
  }
  return attribute.tier ?? 'редкость неизвестна'
}

function giftRarityScore(gift: Gift) {
  return (
    rarityValue(gift.model) *
    rarityValue(gift.backdrop) *
    rarityValue(gift.symbol)
  )
}

function GiftTile({
  gift,
  layout,
  onSelect,
}: {
  gift: Gift
  layout: 'grid' | 'list'
  onSelect: () => void
}) {
  return (
    <button className={`nft-result ${layout}`} onClick={onSelect}>
      <img src={gift.image.medium || gift.image.small} alt="" loading="lazy" />
      <span className="nft-result-info">
        <strong>{gift.collection} #{gift.num}</strong>
        <span>
          {gift.model.name} · {gift.backdrop.name} · {gift.symbol.name}
        </span>
      </span>
    </button>
  )
}

export default function NftSearch({ onBack }: { onBack: () => void }) {
  const [collections, setCollections] = useState<Collection[]>([])
  const [details, setDetails] = useState<CollectionDetails | null>(null)
  const [selectedCollection, setSelectedCollection] = useState<Collection | null>(
    null,
  )
  const [selectedModel, setSelectedModel] = useState<Attribute | null>(null)
  const [selectedBackdrop, setSelectedBackdrop] = useState<Attribute | null>(null)
  const [selectedSymbol, setSelectedSymbol] = useState<Attribute | null>(null)
  const [number, setNumber] = useState('')
  const [sheet, setSheet] = useState<Sheet>(null)
  const [sheetSearch, setSheetSearch] = useState('')
  const [gifts, setGifts] = useState<Gift[]>([])
  const [resultCount, setResultCount] = useState<number | null>(null)
  const [selectedGift, setSelectedGift] = useState<Gift | null>(null)
  const [giftOwnerProfile, setGiftOwnerProfile] = useState<OwnerProfile | null>(null)
  const [giftOwnerError, setGiftOwnerError] = useState('')
  const [selectedOwner, setSelectedOwner] = useState<Owner | null>(null)
  const [ownerProfile, setOwnerProfile] = useState<OwnerProfile | null>(null)
  const [ownerLoading, setOwnerLoading] = useState(false)
  const [ownerError, setOwnerError] = useState('')
  const [layout, setLayout] = useState<'grid' | 'list'>('grid')
  const [loadingCollections, setLoadingCollections] = useState(true)
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    fetchApi<{ items: Collection[] }>(`${apiBase}/collections`)
      .then((response) => {
        if (!cancelled) setCollections(response.items)
      })
      .catch((requestError: Error) => {
        if (!cancelled) setError(requestError.message)
      })
      .finally(() => {
        if (!cancelled) setLoadingCollections(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!selectedCollection) return

    let cancelled = false
    fetchApi<CollectionDetails>(
      `${apiBase}/collections/${encodeURIComponent(selectedCollection.slug)}`,
    )
      .then((response) => {
        if (!cancelled) setDetails(response)
      })
      .catch((requestError: Error) => {
        if (!cancelled) setError(requestError.message)
      })
      .finally(() => {
        if (!cancelled) setLoadingDetails(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedCollection])

  useEffect(() => {
    if (!selectedOwner) return

    let cancelled = false
    fetchApi<OwnerProfile>(
      `${apiBase}/owners/${encodeURIComponent(selectedOwner.id)}`,
    )
      .then((response) => {
        if (!cancelled) setOwnerProfile(response)
      })
      .catch((requestError: Error) => {
        if (!cancelled) setOwnerError(requestError.message)
      })
      .finally(() => {
        if (!cancelled) setOwnerLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedOwner])

  useEffect(() => {
    if (!selectedGift) return

    let cancelled = false
    fetchApi<OwnerProfile>(
      `${apiBase}/owners/${encodeURIComponent(selectedGift.owner.id)}`,
    )
      .then((response) => {
        if (!cancelled) setGiftOwnerProfile(response)
      })
      .catch((requestError: Error) => {
        if (!cancelled) setGiftOwnerError(requestError.message)
      })
    return () => {
      cancelled = true
    }
  }, [selectedGift])

  const sheetItems = useMemo(() => {
    const query = sheetSearch.trim().toLocaleLowerCase()
    if (sheet === 'collection') {
      return [...collections]
        .filter((item) => item.title.toLocaleLowerCase().includes(query))
        .sort((left, right) => (right.live ?? 0) - (left.live ?? 0))
    }
    const attributes =
      sheet === 'model'
        ? details?.models
        : sheet === 'backdrop'
          ? details?.backdrops
          : details?.symbols
    return (attributes ?? [])
      .filter((item) => item.name.toLocaleLowerCase().includes(query))
      .sort((left, right) => rarityValue(left) - rarityValue(right))
  }, [collections, details, sheet, sheetSearch])

  async function search() {
    setError('')
    const cleanNumber = number.trim().replace(/^#/, '')
    if (cleanNumber && !/^\d+$/.test(cleanNumber)) {
      setError('Номер должен содержать только цифры.')
      return
    }
    if (
      selectedModel &&
      selectedCollection &&
      !details?.models.some((model) => model.id === selectedModel.id)
    ) {
      setError('Не удалось проверить выбранную модель. Попробуйте выбрать её снова.')
      return
    }

    const params = new URLSearchParams({ sort: 'num', limit: '48' })
    if (selectedCollection) params.set('collection', selectedCollection.slug)
    if (selectedModel) params.set('model', String(selectedModel.id))
    if (selectedBackdrop) params.set('backdrop_name', selectedBackdrop.name)
    if (selectedSymbol) params.set('symbol_name', selectedSymbol.name)
    if (cleanNumber) params.set('num', cleanNumber)

    setSearching(true)
    try {
      const response = await fetchApi<GiftsResponse>(
        `${apiBase}/gifts?${params.toString()}`,
      )
      setGifts(
        [...response.items].sort(
          (left, right) => giftRarityScore(left) - giftRarityScore(right),
        ),
      )
      setResultCount(response.count)
    } catch (requestError) {
      setError((requestError as Error).message)
    } finally {
      setSearching(false)
    }
  }

  function openSheet(nextSheet: Exclude<Sheet, null>) {
    setSheetSearch('')
    setSheet(nextSheet)
  }

  async function copyOwnerId(id: number | string) {
    try {
      await navigator.clipboard.writeText(String(id))
    } catch {
      setOwnerError('Не удалось скопировать ID. Проверьте разрешение браузера.')
    }
  }

  function sheetTitle() {
    if (sheet === 'collection') return 'Подарок'
    if (sheet === 'model') return 'Модель'
    if (sheet === 'backdrop') return 'Фон'
    return 'Узор'
  }

  function sheetAttribute() {
    if (sheet === 'model') return selectedModel
    if (sheet === 'backdrop') return selectedBackdrop
    if (sheet === 'symbol') return selectedSymbol
    return null
  }

  function selectSheetAttribute(attribute: Attribute | null) {
    if (sheet === 'model') setSelectedModel(attribute)
    if (sheet === 'backdrop') setSelectedBackdrop(attribute)
    if (sheet === 'symbol') setSelectedSymbol(attribute)
    setSheet(null)
  }

  return (
    <section className="nft-page">
      <header className="nft-header">
        <button className="nft-back" onClick={onBack} aria-label="Назад">
          ‹
        </button>
        <div>
          <h1>NFT-поиск</h1>
          <p>Найди подарок по коллекции и атрибутам</p>
        </div>
      </header>

      {resultCount === null ? (
        <div className="nft-search-panel">
          <button className="nft-picker" onClick={() => openSheet('collection')}>
            <span>Подарок</span>
            <strong>
              {selectedCollection?.title ?? (loadingCollections ? 'Загрузка…' : 'Выбрать коллекцию')}
            </strong>
            {selectedCollection && (
              <small>
                {selectedCollection.models} моделей · {selectedCollection.backdrops} фонов ·{' '}
                {selectedCollection.symbols} узоров
              </small>
            )}
          </button>

          <button
            className="nft-picker"
            onClick={() => openSheet('model')}
            disabled={!selectedCollection || loadingDetails}
          >
            <span>Модель</span>
            <strong>
              {loadingDetails
                ? 'Загрузка моделей…'
                : selectedModel?.name ?? 'Любая модель'}
            </strong>
            {selectedModel && <small>Редкость: {rarityLabel(selectedModel)}</small>}
          </button>

          <button
            className="nft-picker"
            onClick={() => openSheet('backdrop')}
            disabled={!selectedCollection || loadingDetails}
          >
            <span>Фон</span>
            <strong>
              {loadingDetails
                ? 'Загрузка фонов…'
                : selectedBackdrop?.name ?? 'Любой фон'}
            </strong>
            {selectedBackdrop && (
              <small>Редкость: {rarityLabel(selectedBackdrop)}</small>
            )}
          </button>

          <button
            className="nft-picker"
            onClick={() => openSheet('symbol')}
            disabled={!selectedCollection || loadingDetails}
          >
            <span>Узор</span>
            <strong>
              {loadingDetails
                ? 'Загрузка узоров…'
                : selectedSymbol?.name ?? 'Любой узор'}
            </strong>
            {selectedSymbol && (
              <small>Редкость: {rarityLabel(selectedSymbol)}</small>
            )}
          </button>

          <label className="nft-input-field">
            <span>Номер</span>
            <input
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              placeholder="#12345"
              inputMode="numeric"
              autoComplete="off"
            />
          </label>

          {error && <p className="nft-error" role="alert">{error}</p>}
          <button
            className="nft-search-button"
            onClick={search}
            disabled={searching || loadingCollections}
          >
            {searching ? 'Ищем…' : 'Найти'}
          </button>
        </div>
      ) : (
        <section className="nft-results-section">
          <div className="nft-results-top">
            <button
              className="nft-results-back"
              onClick={() => {
                setResultCount(null)
                setError('')
              }}
            >
              ‹ Изменить фильтры
            </button>
            <span>{resultCount.toLocaleString('ru-RU')} найдено</span>
          </div>
          <div className="nft-filter-summary">
            {[selectedCollection?.title, selectedModel?.name, selectedBackdrop?.name, selectedSymbol?.name, number && `#${number.replace(/^#/, '')}`]
              .filter(Boolean)
              .join(' · ') || 'Все коллекции'}
          </div>
          <div className="nft-layout-switch" aria-label="Вид результатов">
            <button
              className={layout === 'grid' ? 'active' : ''}
              onClick={() => setLayout('grid')}
              aria-label="Плитка"
            >
              ▦
            </button>
            <button
              className={layout === 'list' ? 'active' : ''}
              onClick={() => setLayout('list')}
              aria-label="Список"
            >
              ☰
            </button>
          </div>
          {error && <p className="nft-error" role="alert">{error}</p>}
          {gifts.length ? (
            <>
              <div className={`nft-results ${layout}`}>
                {gifts.map((gift) => (
                  <GiftTile
                    key={gift.slug}
                    gift={gift}
                    layout={layout}
                    onSelect={() => {
                      setGiftOwnerProfile(null)
                      setGiftOwnerError('')
                      setSelectedGift(gift)
                    }}
                  />
                ))}
              </div>
              {resultCount > gifts.length && (
                <p className="nft-pagination-note">
                  Показаны первые {gifts.length} из {resultCount.toLocaleString('ru-RU')}.
                  Загрузка следующих страниц пока не подключена.
                </p>
              )}
            </>
          ) : (
            <p className="nft-no-results">По этим фильтрам ничего не найдено.</p>
          )}
        </section>
      )}

      {selectedGift && (
        <div className="nft-modal-backdrop" onClick={() => setSelectedGift(null)}>
          <section
            className="nft-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedGift.collection} #${selectedGift.num}`}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="nft-modal-close"
              onClick={() => setSelectedGift(null)}
              aria-label="Закрыть"
            >
              ×
            </button>
            <img
              className="nft-detail-image"
              src={selectedGift.image.large || selectedGift.image.medium}
              alt={`${selectedGift.collection} #${selectedGift.num}`}
            />
            <h2>{selectedGift.collection} #{selectedGift.num}</h2>
            <div className="nft-detail-attributes">
              <p><span>Модель</span><strong>{selectedGift.model.name} · {rarityLabel(selectedGift.model)}</strong></p>
              <p><span>Фон</span><strong>{selectedGift.backdrop.name} · {rarityLabel(selectedGift.backdrop)}</strong></p>
              <p><span>Узор</span><strong>{selectedGift.symbol.name} · {rarityLabel(selectedGift.symbol)}</strong></p>
              <div className="nft-owner-card">
                {giftOwnerProfile?.photo || selectedGift.owner.photo ? (
                  <img
                    className="nft-owner-avatar"
                    src={giftOwnerProfile?.photo ?? selectedGift.owner.photo}
                    alt=""
                  />
                ) : (
                  <span className="nft-owner-avatar nft-owner-avatar-fallback">
                    {(giftOwnerProfile?.name ?? selectedGift.owner.name).slice(0, 1)}
                  </span>
                )}
                <div className="nft-owner-info">
                  <span>Владелец</span>
                  <strong>{giftOwnerProfile?.name ?? selectedGift.owner.name}</strong>
                  {(giftOwnerProfile?.username ?? selectedGift.owner.username) && (
                    <a
                      className="nft-owner-telegram"
                      href={`https://t.me/${encodeURIComponent(giftOwnerProfile?.username ?? selectedGift.owner.username ?? '')}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      @{giftOwnerProfile?.username ?? selectedGift.owner.username}
                    </a>
                  )}
                  {giftOwnerError && (
                    <span className="nft-owner-load-error">
                      Не удалось загрузить фото и профиль владельца
                    </span>
                  )}
                  <button
                    className="nft-account-link"
                    onClick={() => {
                      setOwnerProfile(null)
                      setOwnerLoading(true)
                      setOwnerError('')
                      setSelectedOwner(selectedGift.owner)
                    }}
                  >
                    Об аккаунте
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {selectedOwner && (
        <div
          className="nft-modal-backdrop nft-owner-backdrop"
          onClick={() => setSelectedOwner(null)}
        >
          <section
            className="nft-owner-profile"
            role="dialog"
            aria-modal="true"
            aria-label="Об аккаунте"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="nft-modal-close"
              onClick={() => setSelectedOwner(null)}
              aria-label="Назад"
            >
              ‹
            </button>
            <div className="nft-owner-profile-heading">
              {(ownerProfile?.photo || selectedOwner.photo) ? (
                <img
                  className="nft-owner-profile-avatar"
                  src={ownerProfile?.photo || selectedOwner.photo}
                  alt=""
                />
              ) : (
                <span className="nft-owner-profile-avatar nft-owner-avatar-fallback">
                  {selectedOwner.name.slice(0, 1)}
                </span>
              )}
              <h2>{ownerProfile?.name ?? selectedOwner.name}</h2>
              {ownerProfile?.username ?? selectedOwner.username ? (
                <a
                  href={`https://t.me/${encodeURIComponent(ownerProfile?.username ?? selectedOwner.username ?? '')}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  @{ownerProfile?.username ?? selectedOwner.username}
                </a>
              ) : (
                <span className="nft-owner-hidden">Username недоступен</span>
              )}
            </div>
            {ownerLoading && <p className="nft-owner-status">Загружаем профиль…</p>}
            {ownerError && <p className="nft-error" role="alert">{ownerError}</p>}
            {(ownerProfile?.tg_id !== undefined ||
              selectedOwner.address ||
              ownerProfile?.address) && (
              <div className="nft-owner-profile-details">
                {ownerProfile?.tg_id !== undefined && (
                  <div>
                    <span>Telegram ID</span>
                    <strong>{ownerProfile.tg_id}</strong>
                    <button onClick={() => void copyOwnerId(ownerProfile.tg_id!)}>
                      Копировать
                    </button>
                  </div>
                )}
                {(ownerProfile?.address || selectedOwner.address) && (
                  <div>
                    <span>Кошелёк</span>
                    <strong>
                      {ownerProfile?.address ?? selectedOwner.address}
                    </strong>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {sheet && (
        <div className="nft-modal-backdrop nft-sheet-backdrop" onClick={() => setSheet(null)}>
          <section
            className="nft-picker-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={`Выбор: ${sheetTitle().toLocaleLowerCase()}`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="nft-sheet-handle" />
            <header>
              <div>
                <h2>{sheetTitle()}</h2>
                <span>
                  {sheet === 'collection'
                    ? `${collections.length} коллекций`
                    : `${sheetItems.length} вариантов`}
                </span>
              </div>
              <button onClick={() => setSheet(null)} aria-label="Закрыть">×</button>
            </header>
            <input
              className="nft-sheet-search"
              value={sheetSearch}
              onChange={(event) => setSheetSearch(event.target.value)}
              placeholder="Поиск"
              autoComplete="off"
            />
            <div className="nft-sheet-options">
              {sheet !== 'collection' && (
                <button
                  className="nft-option"
                  onClick={() => selectSheetAttribute(null)}
                >
                  <span><strong>Любой {sheetTitle().toLocaleLowerCase()}</strong></span>
                  {!sheetAttribute() && <i>✓</i>}
                </button>
              )}
              {sheetItems.map((item) => {
                const isCollection = 'title' in item
                const isSelected = isCollection
                  ? selectedCollection?.slug === item.slug
                  : sheetAttribute()?.id === item.id
                return (
                  <button
                    className="nft-option"
                    key={isCollection ? item.slug : item.id}
                    onClick={() => {
                      if (isCollection) {
                        if (selectedCollection?.slug !== item.slug) {
                          setDetails(null)
                          setLoadingDetails(true)
                          setSelectedCollection(item)
                          setSelectedModel(null)
                          setSelectedBackdrop(null)
                          setSelectedSymbol(null)
                        }
                      } else {
                        selectSheetAttribute(item)
                      }
                      if (isCollection) setSheet(null)
                    }}
                  >
                    {isCollection && <img src={item.icon} alt="" loading="lazy" />}
                    <span>
                      <strong>{isCollection ? item.title : item.name}</strong>
                      {!isCollection && <small>{rarityLabel(item)}</small>}
                    </span>
                    {isSelected && <i>✓</i>}
                  </button>
                )
              })}
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
