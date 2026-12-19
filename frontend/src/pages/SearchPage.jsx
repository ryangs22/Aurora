import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Sparkles, Search, SlidersHorizontal, X, Plus, Rocket, Loader2, RefreshCw, Check
} from 'lucide-react';
import GameCard from '../components/games/GameCard';
import GameDetailModal from '../components/games/GameDetailModal';
import PageHeader from '../components/layout/PageHeader';

import { getExploreGames, getFilteredGames } from '../lib/igdb';

const RATING_OPS = [
  { id: 'eq', symbol: '=', label: 'Igual a', hint: 'Apenas jogos exibidos com nota' },
  { id: 'lt', symbol: '<', label: 'Menor que', hint: 'Apenas jogos abaixo de' },
  { id: 'gt', symbol: '>', label: 'Maior que', hint: 'Apenas jogos acima de' },
];

const PLATFORM_OPTIONS = [
  { value: 'PC', label: 'PC' },
  { value: 'PlayStation', label: 'PlayStation' },
  { value: 'Xbox', label: 'Xbox' },
  { value: 'Nintendo', label: 'Nintendo' },
  { value: 'Apple Macintosh', label: 'Mac' },
  { value: 'Linux', label: 'Linux' },
  { value: 'iOS', label: 'iOS' },
  { value: 'Android', label: 'Android' },
  { value: 'SEGA', label: 'SEGA' },
  { value: 'Web', label: 'Web' },
];

const RATING_INPUT_REGEX = /^(?:[0-4](?:[.,]\d?)?|5(?:[.,]0?)?)?$/;

const parseRatingValue = (raw) => {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized || normalized.endsWith('.')) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0 || num > 5) return null;
  return Math.round(num * 10) / 10;
};

function FilterInput({ label, values, onAdd, onRemove, placeholder }) {
  const [draft, setDraft] = useState('');

  const apply = () => {
    const v = draft.trim();
    if (v && !values.some((item) => item.toLowerCase() === v.toLowerCase())) onAdd(v);
    setDraft('');
  };

  return (
    <div className="space-y-2">
      <label className="text-[10px] uppercase tracking-[0.2em] font-black text-white/30 ml-1">
        {label}
      </label>
      <div className="relative group">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              apply();
            }
          }}
          placeholder={placeholder}
          className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-white/20 text-sm focus:outline-none focus:border-purple-500/50 focus:bg-white/[0.06] transition-all pr-12"
        />
        <button
          type="button"
          onClick={apply}
          aria-label={`Adicionar ${label}`}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600 text-purple-400 hover:text-white transition-all"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {values.map((v) => (
            <span
              key={v}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-white/70 text-[11px] font-medium animate-in fade-in zoom-in duration-300"
            >
              {v}
              <button
                type="button"
                onClick={() => onRemove(v)}
                aria-label={`Remover ${v}`}
                className="hover:text-red-400 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SearchPage({ appState }) {
  const {
    state, setGameStatus, removeGameStatus, setGameRating, setGameHours,
    toggleAchievement, addCustomAchievement, removeCustomAchievement,
    addGameToList, removeGameFromList, setGameFavorite
  } = appState;

  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [apiGames, setApiGames] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [genres, setGenres] = useState([]);
  const [years, setYears] = useState([]);
  const [platforms, setPlatforms] = useState([]);
  const [ratingDraft, setRatingDraft] = useState('');
  const [ratingOp, setRatingOp] = useState('eq');
  const [selectedGame, setSelectedGame] = useState(null);

  const ratingVal = useMemo(() => parseRatingValue(ratingDraft), [ratingDraft]);
  const currentOp = RATING_OPS.find((op) => op.id === ratingOp) || RATING_OPS[0];

  const genresKey = genres.join('|');
  const yearsKey = years.join('|');
  const platformsKey = platforms.join('|');

  const hasFilters = !!(genres.length || years.length || platforms.length || ratingVal !== null);

  const cycleRatingOp = () => {
    const idx = RATING_OPS.findIndex((op) => op.id === ratingOp);
    setRatingOp(RATING_OPS[(idx + 1) % RATING_OPS.length].id);
  };

  const handleRatingChange = (e) => {
    const next = e.target.value;
    if (RATING_INPUT_REGEX.test(next)) setRatingDraft(next);
  };

  const togglePlatform = (value) => {
    setPlatforms((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  };

  const clearAll = () => {
    setGenres([]);
    setYears([]);
    setPlatforms([]);
    setRatingDraft('');
    setRatingOp('eq');
  };

  const runFetch = useCallback(async (isCancelled = () => false, isRefresh = false) => {
    if (!isRefresh) setIsLoading(true);
    try {
      const results =
        !query.trim() && !hasFilters
          ? await getExploreGames()
          : await getFilteredGames({ query, genres, years, platforms, ratingVal, ratingOp });
      if (!isCancelled()) setApiGames(results);
    } catch (error) {
      console.error('Falha ao buscar jogos', error);
      if (!isCancelled()) setApiGames([]);
    } finally {
      if (!isCancelled()) setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, hasFilters, genresKey, yearsKey, platformsKey, ratingVal, ratingOp]);

  useEffect(() => {
    let cancelled = false;
    const timeoutId = setTimeout(() => {
      runFetch(() => cancelled);
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [runFetch]);

  // Filtro imediato no cliente enquanto o debounce busca no backend e para alinhar arredondamentos
  const filtered = useMemo(() => {
    return apiGames.filter((g) => {
      if (
        genres.length &&
        !genres.every(
          (genre) =>
            Array.isArray(g.genres) &&
            g.genres.some((item) => item.toLowerCase().includes(genre.toLowerCase()))
        )
      ) {
        return false;
      }
      if (years.length && !years.includes(String(g.releaseYear))) return false;
      if (
        platforms.length &&
        !platforms.every((p) => Array.isArray(g.platforms) && g.platforms.includes(p))
      ) {
        return false;
      }
      if (ratingVal !== null) {
        const r = Number(g.rating) || 0;
        const lo = ratingVal - 0.05 - 1e-6;
        const hi = ratingVal + 0.05 - 1e-6;
        if (ratingOp === 'eq' && (r <= 0 || r < lo || r >= hi)) return false;
        if (ratingOp === 'lt' && (r <= 0 || r >= lo)) return false;
        if (ratingOp === 'gt' && r < hi) return false;
      }
      return true;
    });
  }, [apiGames, genres, years, platforms, ratingVal, ratingOp]);

  const activeFilterCount =
    genres.length + years.length + platforms.length + (ratingVal !== null ? 1 : 0);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 sm:space-y-8 pb-24 font-main text-white">
      <PageHeader
        icon={Rocket}
        iconClassName="from-purple-500 to-blue-600 shadow-purple-500/20"
        title="Alcance as Estrelas"
        subtitle={
          query.trim() || hasFilters
            ? 'Explorando setores específicos'
            : 'Sugestões da Central de Comando (Nota 4.0+)'
        }
        action={
          !query.trim() && !hasFilters && (
            <button
              type="button"
              onClick={() => runFetch(() => false, true)}
              className="flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/40 hover:text-white hover:bg-white/10 transition-all active:scale-95 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Novas Coordenadas
            </button>
          )
        }
      />

      <div className="flex flex-col md:flex-row gap-3 sm:gap-4 items-stretch">
        <div className="relative flex-1 group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-white/20 group-focus-within:text-purple-400 transition-colors" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Digite o nome de um jogo..."
            className="w-full bg-white/[0.03] border border-white/10 rounded-2xl py-3 sm:py-4 pl-11 sm:pl-12 pr-11 sm:pr-12 text-white placeholder-white/20 text-sm sm:text-base focus:outline-none focus:border-purple-500/40 focus:bg-white/[0.06] transition-all shadow-2xl"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpar busca"
              className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-white/10 text-white/30 transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center justify-center gap-2 px-4 sm:px-6 py-3 sm:py-4 rounded-2xl font-bold text-sm transition-all border whitespace-nowrap ${
            showFilters
              ? 'bg-purple-600 border-purple-500 text-white shadow-lg shadow-purple-500/20'
              : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          Filtros Avançados
          {activeFilterCount > 0 && (
            <span className="px-1.5 py-0.5 min-w-[20px] rounded-full bg-white/20 text-white text-[10px] font-black leading-none text-center">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {showFilters && (
        <div className="p-4 sm:p-6 rounded-3xl border border-white/10 bg-white/[0.02] backdrop-blur-md space-y-5 sm:space-y-6 animate-in slide-in-from-top-4 duration-300">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
            <FilterInput
              label="Gênero"
              values={genres}
              onAdd={(v) => setGenres((p) => [...p, v])}
              onRemove={(v) => setGenres((p) => p.filter((x) => x !== v))}
              placeholder="Action, RPG..."
            />

            <FilterInput
              label="Ano"
              values={years}
              onAdd={(v) => setYears((p) => [...p, v])}
              onRemove={(v) => setYears((p) => p.filter((x) => x !== v))}
              placeholder="2024, 1998..."
            />

            {/* Nota da Comunidade */}
            <div className="space-y-2">
              <label className="text-[10px] uppercase tracking-[0.2em] font-black text-white/30 ml-1">
                Nota da Comunidade
              </label>
              <div className="relative flex items-center bg-white/[0.03] border border-white/10 rounded-xl p-1 focus-within:border-purple-500/50 focus-within:bg-white/[0.06] transition-all">
                <button
                  type="button"
                  onClick={cycleRatingOp}
                  title={`${currentOp.label} — clique para alternar (=, <, >)`}
                  aria-label={`Operador atual: ${currentOp.label}. Clique para alternar.`}
                  className="flex-shrink-0 w-10 h-9 rounded-lg bg-purple-600/25 hover:bg-purple-600 border border-purple-500/40 text-purple-200 hover:text-white font-black text-lg leading-none flex items-center justify-center transition-all active:scale-95"
                >
                  {currentOp.symbol}
                </button>
                <input
                  type="text"
                  inputMode="decimal"
                  value={ratingDraft}
                  onChange={handleRatingChange}
                  placeholder="Ex: 3.2 (0–5)"
                  className="w-full bg-transparent px-3 py-1.5 text-white placeholder-white/20 text-sm focus:outline-none"
                />
                {ratingDraft && (
                  <button
                    type="button"
                    onClick={() => setRatingDraft('')}
                    aria-label="Limpar nota"
                    className="flex-shrink-0 p-1.5 mr-0.5 rounded-lg text-white/30 hover:text-red-400 hover:bg-white/5 transition-all"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-[10px] text-white/30 ml-1 leading-snug">
                {ratingVal !== null
                  ? `${currentOp.hint} ${ratingVal.toFixed(1)}`
                  : 'Toque no símbolo para alternar entre =, < e >'}
              </p>
            </div>
          </div>

          {/* Sistemas Disponíveis */}
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2 ml-1">
              <label className="text-[10px] uppercase tracking-[0.2em] font-black text-white/30">
                Sistemas Disponíveis
              </label>
              {platforms.length > 0 && (
                <span className="text-[10px] text-purple-300/70">
                  {platforms.length === 1
                    ? `Disponível em ${PLATFORM_OPTIONS.find((o) => o.value === platforms[0])?.label || platforms[0]}`
                    : `Simultaneamente em ${platforms
                        .map((v) => PLATFORM_OPTIONS.find((o) => o.value === v)?.label || v)
                        .join(' e ')}`}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {PLATFORM_OPTIONS.map((opt) => {
                const active = platforms.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => togglePlatform(opt.value)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all active:scale-95 ${
                      active
                        ? 'bg-purple-600/30 border-purple-400/60 text-purple-100 shadow-sm shadow-purple-500/20'
                        : 'bg-white/[0.03] border-white/10 text-white/50 hover:text-white hover:bg-white/[0.07]'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {hasFilters && (
            <div className="flex justify-end pt-2 border-t border-white/5">
              <button
                type="button"
                onClick={clearAll}
                className="flex items-center gap-2 text-red-400/60 hover:text-red-400 text-[11px] font-black uppercase tracking-widest transition-all"
              >
                <X className="w-3.5 h-3.5" /> Resetar Sensores
              </button>
            </div>
          )}
        </div>
      )}

      <div className="space-y-4 sm:space-y-6">
        <div className="flex items-center justify-between px-1 sm:px-2">
          <h2 className="text-white/40 text-[10px] uppercase tracking-[0.2em] sm:tracking-[0.3em] font-black flex items-center gap-2">
            <Sparkles className="w-3 h-3 flex-shrink-0" />
            {isLoading ? 'Escaneando a galáxia...' : `${filtered.length} Destinos Encontrados`}
          </h2>
        </div>

        {isLoading ? (
          <div className="text-center py-16 sm:py-32 flex flex-col items-center justify-center">
            <Loader2 className="w-10 h-10 sm:w-12 sm:h-12 text-purple-500 animate-spin mb-4" />
            <p className="text-white/40 font-bold uppercase tracking-widest text-[10px] sm:text-xs px-4">
              Rastreando jogos entre as estrelas...
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 sm:py-32 px-4 rounded-3xl border border-dashed border-white/5 bg-white/[0.01]">
            <Search className="w-12 h-12 sm:w-16 sm:h-16 text-white/5 mx-auto mb-4" />
            <p className="text-white/40 font-bold text-base sm:text-lg">Sinais não encontrados.</p>
            <p className="text-white/10 text-sm mt-1">Tente ajustar a sua busca ou resetar os filtros.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-6">
            {filtered.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                libraryEntry={state.library[game.id]}
                onClick={setSelectedGame}
              />
            ))}
          </div>
        )}
      </div>

      {selectedGame && (
        <GameDetailModal
          game={selectedGame}
          libEntry={state.library[selectedGame.id]}
          customAchs={state.customAchievements[selectedGame.id]}
          lists={state.lists}
          onSetStatus={setGameStatus}
          onRemoveStatus={removeGameStatus}
          onSaveRating={setGameRating}
          onSetHours={setGameHours}
          onToggleAchievement={toggleAchievement}
          onAddCustomAchievement={addCustomAchievement}
          onRemoveCustomAchievement={removeCustomAchievement}
          onAddToList={addGameToList}
          onRemoveFromList={removeGameFromList}
          onToggleFavorite={(id) => setGameFavorite(id, !state.library[id]?.favorite)}
          onClose={() => setSelectedGame(null)}
        />
      )}
    </div>
  );
}