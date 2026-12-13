import { useState } from 'react';
import { Star, Heart, Gamepad2 } from 'lucide-react';

// Fundo escuro + blur para o texto continuar legível em cima de qualquer capa
const STATUS_COLORS = {
  'Jogado': 'bg-black/65 text-green-300 border-green-500/40',
  'Jogando': 'bg-black/65 text-blue-300 border-blue-500/40',
  'Quero Jogar': 'bg-black/65 text-yellow-300 border-yellow-500/40',
  'Abandonado': 'bg-black/65 text-red-300 border-red-500/40',
  'Platinado': 'bg-black/65 text-purple-300 border-purple-500/40',
};

export default function GameCard({ game, libraryEntry, onClick }) {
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
      className="group relative flex flex-col h-full min-w-0 cursor-pointer overflow-hidden rounded-xl border border-white/[0.07] hover:border-purple-500/30 transition-all duration-300 md:hover:scale-[1.02] hover:shadow-xl hover:shadow-purple-900/20"
      style={{ background: 'rgba(15,8,35,0.6)', backdropFilter: 'blur(10px)' }}
    >
      {/* Capa */}
      <div className="relative w-full aspect-[2/2.8] overflow-hidden bg-white/[0.03] flex-shrink-0">
        {hasCover ? (
          <img
            src={game.cover}
            alt={game.title}
            loading="lazy"
            onError={() => setImgError(true)}
            className="block w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-3 text-center bg-gradient-to-br from-purple-900/40 to-blue-900/20">
            <Gamepad2 className="w-8 h-8 text-purple-300/30" />
            <span className="text-white/30 text-[11px] font-medium leading-tight line-clamp-3">{game.title}</span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />

        {/* Badges: menores no mobile e nunca maiores que a capa */}
        <div className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 flex flex-col gap-1 items-end max-w-[85%]">
          {status && (
            <div className={`max-w-full truncate px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-medium border backdrop-blur-sm ${STATUS_COLORS[status] || 'bg-black/65 text-white/70 border-white/20'}`}>
              {status}
            </div>
          )}
          {favorite && (
            <div className="px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-medium border bg-black/65 text-pink-300 border-pink-500/40 backdrop-blur-sm flex items-center gap-1">
              <Heart className="w-2.5 h-2.5 fill-pink-300" />Fav
            </div>
          )}
        </div>

        {rating && (
          <div className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 flex items-center gap-1 bg-black/70 rounded-full px-1.5 sm:px-2 py-0.5">
            <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
            <span className="text-white text-[11px] sm:text-xs font-medium">{rating}</span>
          </div>
        )}
      </div>

      {/* Informações */}
      <div className="flex-1 min-w-0 p-2.5 sm:p-3">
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
}