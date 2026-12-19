import { useState, memo } from 'react';
import { Star, Heart, Gamepad2 } from 'lucide-react';

// Fundo escuro no mobile (mais leve para a GPU); blur apenas a partir de sm:
const STATUS_COLORS = {
  'Jogado': 'bg-black/80 sm:bg-black/65 text-green-300 border-green-500/40',
  'Jogando': 'bg-black/80 sm:bg-black/65 text-blue-300 border-blue-500/40',
  'Quero Jogar': 'bg-black/80 sm:bg-black/65 text-yellow-300 border-yellow-500/40',
  'Abandonado': 'bg-black/80 sm:bg-black/65 text-red-300 border-red-500/40',
  'Platinado': 'bg-black/80 sm:bg-black/65 text-purple-300 border-purple-500/40',
};

const GameCard = memo(function GameCard({ game, libraryEntry, onClick, disableEffects = false }) {
  const [imgError, setImgError] = useState(false);

  const status = libraryEntry?.status;
  const favorite = libraryEntry?.favorite;
  const rating = Number(libraryEntry?.rating) > 0 ? libraryEntry.rating : null;

  // Proteção: entrada sem dados do jogo (card "fantasma") não é renderizada
  if (!game || !game.title) return null;

  const displayYear = game?.year || game?.releaseYear;

  const genresArray = Array.isArray(game?.genres)
    ? game.genres
    : (typeof game?.genre === 'string' ? game.genre.split(', ') : []);

  const hasCover = !!game?.cover && !imgError;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onClick(game)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(game); } }}
      className={`group relative flex flex-col h-full min-w-0 cursor-pointer overflow-hidden rounded-xl bg-[#0f0823] border border-white/[0.07] select-none ${
        disableEffects
          ? ''
          : 'hover:border-purple-500/30 transition-colors duration-200 sm:transition-all sm:duration-300 md:hover:-translate-y-1 hover:shadow-xl hover:shadow-purple-900/20'
      }`}
    >
      {/* Capa */}
      <div className="relative w-full aspect-[2/2.8] overflow-hidden bg-[#0f0823] flex-shrink-0">
        {hasCover ? (
          <img
            src={game.cover}
            alt={game.title}
            loading="lazy"
            draggable={false}
            onError={() => setImgError(true)}
            style={{ WebkitTouchCallout: 'none' }}
            className={`block w-full h-full object-cover ${
              disableEffects ? '' : 'sm:group-hover:scale-105 sm:transition-transform sm:duration-500'
            }`}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-3 text-center bg-gradient-to-br from-purple-900/40 to-blue-900/20">
            <Gamepad2 className="w-8 h-8 text-purple-300/30" />
            <span className="text-white/30 text-[11px] font-medium leading-tight line-clamp-3">{game.title}</span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#0f0823] via-transparent to-transparent pointer-events-none" />

        {/* Badges: menores no mobile e nunca maiores que a capa */}
        <div className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 flex flex-col gap-1 items-end max-w-[85%] pointer-events-none">
          {status && (
            <div className={`max-w-full truncate px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-medium border sm:backdrop-blur-sm ${STATUS_COLORS[status] || 'bg-black/80 sm:bg-black/65 text-white/70 border-white/20'}`}>
              {status}
            </div>
          )}
          {favorite && (
            <div className="px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-medium border bg-black/80 sm:bg-black/65 text-pink-300 border-pink-500/40 sm:backdrop-blur-sm flex items-center gap-1">
              <Heart className="w-2.5 h-2.5 fill-pink-300" />Fav
            </div>
          )}
        </div>

        {rating && (
          <div className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 flex items-center gap-1 bg-black/75 rounded-full px-1.5 sm:px-2 py-0.5 pointer-events-none">
            <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
            <span className="text-white text-[11px] sm:text-xs font-medium">{rating}</span>
          </div>
        )}
      </div>

      {/* Informações */}
      <div className="relative z-10 -mt-px flex-1 min-w-0 bg-[#0f0823] p-2.5 sm:p-3">
        <h3 className="text-white text-[13px] sm:text-sm font-semibold truncate group-hover:text-purple-200 transition-colors">{game.title}</h3>

        <p className="text-white/40 text-[11px] sm:text-xs mt-0.5 truncate">
          {displayYear || 'Ano desconhecido'}
        </p>

        {genresArray.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {genresArray.slice(0, 2).map(g => (
              <span key={g} className="max-w-full truncate text-[10px] sm:text-xs px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300/70 border border-purple-500/20">{g}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

export default GameCard;