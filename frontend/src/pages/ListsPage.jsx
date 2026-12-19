import { useState, useMemo, useEffect, memo } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Edit2, Trash2, ListMusic, X, Check, ArrowLeft, Move, Search, Loader2 } from 'lucide-react';import {
  DndContext,
  DragOverlay,
  closestCenter,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import GameCard from '../components/games/GameCard';
import GameDetailModal from '../components/games/GameDetailModal';
import PageHeader from '../components/layout/PageHeader';

const DROP_ANIMATION = {
  duration: 180,
  easing: 'cubic-bezier(0.25, 1, 0.5, 1)',
};

const HANDLE_STYLE = {
  touchAction: 'none',
  WebkitTouchCallout: 'none',
  WebkitUserSelect: 'none',
  userSelect: 'none',
  WebkitTapHighlightColor: 'transparent',
};

function ListCover({ games }) {
  const covers = games.slice(0, 4).map(g => g.cover || g.background_image);

  if (covers.length === 0) return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-purple-900/40 to-blue-900/20">
      <ListMusic className="w-12 h-12 text-purple-400/20" />
    </div>
  );

  if (covers.length < 4) return (
    <img src={covers[0]} alt="" draggable={false} className="w-full h-full object-cover" />
  );

  return (
    <div className="grid grid-cols-2 w-full h-full">
      {covers.map((c, i) => (
        <img key={i} src={c} alt="" draggable={false} className="w-full h-full object-cover border-[0.5px] border-black/20" />
      ))}
    </div>
  );
}

function ListCard({ list, games, onOpen, onEdit, onDelete }) {
  return (
    <div
      className="group relative min-w-0 rounded-2xl overflow-hidden border border-white/[0.06] hover:border-purple-500/40 transition-colors duration-200 sm:transition-all sm:duration-300 sm:hover:scale-[1.03] cursor-pointer select-none"
      style={{ background: 'rgba(20, 15, 35, 0.4)' }}
      onClick={onOpen}
    >
      <div className="relative aspect-[3/4] overflow-hidden">
        <ListCover games={games} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
        <div className="absolute bottom-2 left-2 sm:bottom-3 sm:left-3">
          <span className="text-white/70 text-[9px] sm:text-[10px] uppercase tracking-widest font-bold bg-black/70 sm:bg-black/40 px-2 py-1 rounded sm:backdrop-blur-md whitespace-nowrap">
            {games.length} {games.length === 1 ? 'Jogo' : 'Jogos'}
          </span>
        </div>
      </div>

      <div className="p-3 sm:p-4">
        <h3 className="text-white text-sm sm:text-base font-bold truncate group-hover:text-purple-300 transition-colors">
          {list.name}
        </h3>
        {list.description && (
          <p className="text-white/30 text-[11px] sm:text-xs mt-1 truncate font-light leading-relaxed">
            {list.description}
          </p>
        )}

        <div className="flex items-center gap-2 mt-3 sm:mt-4 min-w-0">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onEdit(); }}
            className="flex-1 min-w-0 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-white/40 hover:text-white/80 text-[11px] font-medium transition-colors flex items-center justify-center gap-1.5"
          >
            <Edit2 className="w-3 h-3 flex-shrink-0" /> Editar
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            aria-label="Excluir lista"
            className="flex-shrink-0 p-2 rounded-lg bg-red-500/5 hover:bg-red-500/20 text-white/20 hover:text-red-400 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

// Item da grade que pode ser arrastado e reordenado (dnd-kit)
const SortableGameItem = memo(function SortableGameItem({ game, libraryEntry, onOpen }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: String(game.id) });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition: isDragging ? undefined : transition,
    opacity: isDragging ? 0.3 : 1,
    willChange: isDragging ? 'transform' : undefined,
  };

  return (
    <div ref={setNodeRef} style={style} className="relative min-w-0 group/item select-none">
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        onContextMenu={(e) => e.preventDefault()}
        aria-label={`Reordenar ${game.title}`}
        style={HANDLE_STYLE}
        className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 z-20 flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-black/75 sm:bg-black/60 border border-white/15 sm:border-transparent text-white/85 sm:text-white/25 hover:text-white sm:backdrop-blur-md opacity-100 sm:opacity-0 sm:group-hover/item:opacity-100 focus-visible:opacity-100 transition-opacity cursor-grab active:cursor-grabbing select-none before:content-[''] before:absolute before:-inset-1.5 sm:before:inset-0"
      >
        <Move className="w-3.5 h-3.5 sm:w-4 sm:h-4 pointer-events-none" />
      </button>
      <GameCard
        game={game}
        libraryEntry={libraryEntry}
        onClick={isDragging ? () => {} : onOpen}
        disableEffects={isDragging}
      />
    </div>
  );
});

export default function ListsPage({ appState }) {
  const {
    state, createList, updateList, deleteList, reorderListGames,
    setGameStatus, removeGameStatus, setGameRating, setGameHours,
    toggleAchievement, addCustomAchievement, removeCustomAchievement,
    addGameToList, removeGameFromList, setGameFavorite
  } = appState;

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [editingList, setEditingList] = useState(null);
  const [openListId, setOpenListId] = useState(null);
  const [selectedGame, setSelectedGame] = useState(null);
  const [showAddGames, setShowAddGames] = useState(false);
  const [addSearch, setAddSearch] = useState('');
  const [activeId, setActiveId] = useState(null);

  // MouseSensor + TouchSensor separados para resposta limpa no mobile e no desktop
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const libraryGames = useMemo(() => {
    return Object.keys(state.library)
      .filter(id => state.library[id]?.status)
      .map(id => state.library[id].game)
      .filter(Boolean);
  }, [state.library]);

  const openList = state.lists.find(l => l.id === openListId);
  const syncingEmpty = !!appState.syncing && state.lists.length === 0;

  const openListGames = useMemo(() => {
    if (!openList) return [];
    return openList.gameIds.map(id => state.library[id]?.game).filter(Boolean);
  }, [openList, state.library]);

  const sortableIds = useMemo(
    () => openListGames.map(g => String(g.id)),
    [openListGames]
  );

  const activeGame = useMemo(
    () => (activeId ? openListGames.find(g => String(g.id) === activeId) : null),
    [activeId, openListGames]
  );

  // Impede seleção de texto em qualquer lugar da página enquanto arrasta
  useEffect(() => {
    if (!activeId) return;
    const prevUserSelect = document.body.style.userSelect;
    const prevWebkitUserSelect = document.body.style.webkitUserSelect;
    document.body.style.userSelect = 'none';
    document.body.style.webkitUserSelect = 'none';
    return () => {
      document.body.style.userSelect = prevUserSelect;
      document.body.style.webkitUserSelect = prevWebkitUserSelect;
    };
  }, [activeId]);

  const handleCreate = () => {
    if (!newName.trim()) return;
    createList(newName, newDesc);
    setNewName(''); setNewDesc(''); setCreating(false);
  };

  const handleUpdate = () => {
    if (!editingList) return;
    updateList(editingList.id, { name: editingList.name, description: editingList.description });
    setEditingList(null);
  };

  const handleDragStart = ({ active }) => setActiveId(String(active.id));

  const handleDragCancel = () => setActiveId(null);

  const handleDragEnd = ({ active, over }) => {
    setActiveId(null);
    if (!over || active.id === over.id || !openList) return;

    // Posições calculadas sobre gameIds (a lista real), não sobre a lista filtrada da tela
    const ids = openList.gameIds.map(String);
    const oldIndex = ids.indexOf(String(active.id));
    const newIndex = ids.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;

    reorderListGames(openList.id, arrayMove(openList.gameIds, oldIndex, newIndex));
  };

  if (openList) {
    return (
      <div className="p-4 sm:p-6 font-main">
        <button
          type="button"
          onClick={() => { setActiveId(null); setOpenListId(null); }}
          className="flex items-center gap-2 text-white/30 hover:text-white/80 text-sm mb-4 sm:mb-6 transition-all group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Voltar para listas
        </button>

        <PageHeader
          className="mb-5 sm:mb-8"
          icon={ListMusic}
          iconClassName="from-blue-500 to-cyan-600 shadow-blue-500/20"
          title={openList.name}
          subtitle={
            <>
              {openList.description && <span className="block text-white/50">{openList.description}</span>}
              <span className="block text-purple-400/60 text-[10px] sm:text-xs uppercase tracking-widest font-bold mt-1">
                {openListGames.length} títulos selecionados • Arraste pelo ícone para organizar
              </span>
            </>
          }
          action={
            <button
              type="button"
              onClick={() => setShowAddGames(true)}
              className="flex items-center justify-center gap-2 w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-bold shadow-lg shadow-purple-900/20 transition-all active:scale-95 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 sm:w-5 sm:h-5" /> Adicionar Jogos
            </button>
          }
        />

        {showAddGames && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={() => setShowAddGames(false)} />
            <div className="relative w-full max-w-lg rounded-3xl border border-white/10 overflow-hidden flex flex-col shadow-2xl" style={{ background: 'rgba(10, 5, 20, 0.98)', maxHeight: '85dvh' }}>
              <div className="p-4 sm:p-5 border-b border-white/5 flex items-center justify-between">
                <h3 className="text-white font-bold text-base sm:text-lg">Minha Biblioteca</h3>
                <button type="button" onClick={() => setShowAddGames(false)} className="p-2 rounded-xl hover:bg-white/5 text-white/40 transition-all"><X className="w-5 h-5" /></button>
              </div>
              <div className="p-3 sm:p-4">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                  <input
                    value={addSearch}
                    onChange={e => setAddSearch(e.target.value)}
                    placeholder="Filtrar biblioteca..."
                    className="w-full bg-white/[0.03] border border-white/10 rounded-2xl pl-11 pr-4 py-2.5 sm:py-3 text-white text-sm focus:outline-none focus:border-purple-500/40"
                  />
                </div>
              </div>
              <div className="overflow-y-auto flex-1 px-3 sm:px-4 pb-4 sm:pb-6 space-y-2">
                {libraryGames
                  .filter(g => {
                    const title = g.title || '';
                    return !addSearch || title.toLowerCase().includes(addSearch.toLowerCase());
                  })
                  .map(g => {
                    const inList = openList.gameIds.includes(g.id);

                    const title = g.title;
                    const cover = g.cover;
                    const year = g.releaseYear || 'N/A';
                    const platforms = g.developer || 'N/A';

                    return (
                      <button
                        type="button"
                        key={g.id}
                        onClick={() => inList ? removeGameFromList(openList.id, g.id) : addGameToList(openList.id, g.id)}
                        className={`w-full flex items-center gap-3 sm:gap-4 p-2.5 sm:p-3 rounded-2xl transition-all ${inList ? 'bg-purple-500/10 border border-purple-500/30' : 'bg-white/[0.02] border border-transparent hover:bg-white/[0.05]'}`}
                      >
                        <img src={cover} alt="" className="w-10 h-14 sm:w-12 sm:h-16 object-cover rounded-lg shadow-lg flex-shrink-0" />
                        <div className="flex-1 text-left min-w-0">
                          <p className="text-white font-bold text-sm truncate">{title}</p>
                          <p className="text-white/30 text-[11px] sm:text-xs uppercase tracking-tighter mt-1 truncate">
                            {platforms} • {year}
                          </p>
                        </div>
                        <div className={`w-6 h-6 flex-shrink-0 rounded-full border flex items-center justify-center transition-all ${inList ? 'bg-purple-500 border-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.4)]' : 'border-white/20'}`}>
                          {inList && <Check className="w-3.5 h-3.5 text-white" />}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {openListGames.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 sm:py-32 text-center opacity-30 px-4">
            <ListMusic className="w-12 h-12 sm:w-16 sm:h-16 mb-4" />
            <p className="text-base sm:text-lg font-medium italic">Sua lista está orbitando o vazio...</p>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          >
            <SortableContext items={sortableIds} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-6">
                {openListGames.map((game) => (
                  <SortableGameItem
                    key={game.id}
                    game={game}
                    libraryEntry={state.library[game.id]}
                    onOpen={setSelectedGame}
                  />
                ))}
              </div>
            </SortableContext>

            {/* Renderizado em document.body para ficar acima do header fixo do mobile */}
            {typeof document !== 'undefined' &&
              createPortal(
                <DragOverlay dropAnimation={DROP_ANIMATION}>
                  {activeGame ? (
                    <div className="rotate-2 scale-105 shadow-2xl shadow-black/60 cursor-grabbing pointer-events-none select-none rounded-xl">
                      <GameCard
                        game={activeGame}
                        libraryEntry={state.library[activeGame.id]}
                        onClick={() => {}}
                        disableEffects
                      />
                    </div>
                  ) : null}
                </DragOverlay>,
                document.body
              )}
          </DndContext>
        )}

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

  return (
    <div className="p-4 sm:p-6 font-main">
      <PageHeader
        className="mb-5 sm:mb-8"
        icon={ListMusic}
        iconClassName="from-blue-500 to-cyan-600 shadow-blue-500/20"
        title="Minhas Listas"
        subtitle={syncingEmpty ? 'Sincronizando suas coleções...' : `${state.lists.length} ${state.lists.length === 1 ? 'coleção personalizada' : 'coleções personalizadas'}`}
        action={
          <button
            type="button"
            onClick={() => setCreating(true)}
            disabled={syncingEmpty}
            className="flex items-center justify-center gap-2 w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-white text-sm font-bold transition-all whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4 sm:w-5 sm:h-5 text-purple-400" /> Nova Lista
          </button>
        }
      />

      {creating && (
        <div className="mb-6 sm:mb-10 p-4 sm:p-6 rounded-3xl border border-purple-500/20 bg-purple-500/5 backdrop-blur-sm animate-in fade-in slide-in-from-top-4 duration-300">
          <h3 className="text-white font-bold mb-3 sm:mb-4 text-base sm:text-lg">Criar Nova Coleção</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 mb-4">
            <input
              value={newName}
              onChange={e => setNewName(e.target.value)}
              placeholder="Ex: RPGs de Turno, Para Platinar..."
              className="w-full bg-black/40 border border-white/10 rounded-2xl px-4 sm:px-5 py-3 sm:py-3.5 text-white text-sm focus:outline-none focus:border-purple-500/50"
            />
            <input
              value={newDesc}
              onChange={e => setNewDesc(e.target.value)}
              placeholder="Uma breve descrição (opcional)"
              className="w-full bg-black/40 border border-white/10 rounded-2xl px-4 sm:px-5 py-3 sm:py-3.5 text-white text-sm focus:outline-none focus:border-purple-500/50"
            />
          </div>
          <div className="flex gap-2 sm:gap-3">
            <button type="button" onClick={handleCreate} className="flex-1 sm:flex-none px-6 sm:px-8 py-2.5 sm:py-3 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-bold transition-all shadow-lg shadow-purple-900/20">Criar Lista</button>
            <button type="button" onClick={() => setCreating(false)} className="flex-1 sm:flex-none px-6 py-2.5 sm:py-3 rounded-2xl bg-white/5 text-white/50 text-sm font-medium hover:text-white transition-all">Cancelar</button>
          </div>
        </div>
      )}

      {editingList && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={() => setEditingList(null)} />
          <div className="relative w-full max-w-sm rounded-3xl border border-white/10 p-5 sm:p-6 shadow-2xl" style={{ background: 'rgba(15,10,30,0.98)' }}>
            <h3 className="text-white font-black text-lg sm:text-xl mb-4 sm:mb-6">Editar Coleção</h3>
            <div className="space-y-3 sm:space-y-4">
              <input value={editingList.name} onChange={e => setEditingList({ ...editingList, name: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 sm:px-5 py-3 sm:py-3.5 text-white text-sm focus:border-purple-500/40 outline-none" />
              <input value={editingList.description || ''} onChange={e => setEditingList({ ...editingList, description: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 sm:px-5 py-3 sm:py-3.5 text-white text-sm focus:border-purple-500/40 outline-none" />
              <div className="flex gap-3 mt-4">
                <button type="button" onClick={handleUpdate} className="flex-1 py-2.5 sm:py-3 rounded-2xl bg-purple-600 text-white font-bold hover:bg-purple-500 transition-all">Salvar</button>
                <button type="button" onClick={() => setEditingList(null)} className="flex-1 py-2.5 sm:py-3 rounded-2xl bg-white/5 text-white/50 hover:text-white transition-all">Cancelar</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {syncingEmpty ? (
        <div className="flex flex-col items-center justify-center py-16 sm:py-32 text-center px-4">
          <Loader2 className="w-10 h-10 sm:w-12 sm:h-12 text-purple-500 animate-spin mb-4" />
          <p className="text-white/40 font-bold uppercase tracking-widest text-[10px] sm:text-xs">Sincronizando suas listas...</p>
        </div>
      ) : state.lists.length === 0 && !creating ? (
        <div className="flex flex-col items-center justify-center py-20 sm:py-40 text-center px-4">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/[0.02] flex items-center justify-center mb-4 sm:mb-6 border border-white/[0.05]">
            <ListMusic className="w-8 h-8 sm:w-10 sm:h-10 text-white/10" />
          </div>
          <p className="text-white/40 text-base sm:text-lg font-light max-w-xs leading-relaxed">
            Nenhuma lista encontrada. Comece criando uma para organizar seus jogos favoritos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-6">
          {state.lists.map(list => {
            const games = list.gameIds.map(id => state.library[id]?.game).filter(Boolean);
            return (
              <ListCard
                key={list.id}
                list={list}
                games={games}
                onOpen={() => setOpenListId(list.id)}
                onEdit={() => setEditingList({ ...list })}
                onDelete={() => deleteList(list.id)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}