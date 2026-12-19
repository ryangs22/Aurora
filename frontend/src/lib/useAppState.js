import { useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';

const STORAGE_KEY = 'noctis_state';

import { API_URL, REQUEST_TIMEOUT_MS } from './config';

function apiFetch(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal })
    .then((res) => {
      if (res.status === 401) window.dispatchEvent(new Event('aurora:session-expired'));
      return res;
    })
    .finally(() => clearTimeout(timer));
}

const defaultState = {
  user: null,
  library: {},
  lists: [],
  customAchievements: {},
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaultState, ...JSON.parse(raw) } : defaultState;
  } catch {
    return defaultState;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

function safeParse(value, fallback) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

const applyEntryPatch = (s, gameId, patch) => {
  const id = String(gameId);
  return {
    ...s,
    library: {
      ...s.library,
      [id]: { ...(s.library[id] || {}), ...patch },
    },
  };
};

const withoutGame = (s, gameId) => {
  const id = String(gameId);
  const library = { ...s.library };
  delete library[id];
  const customAchievements = { ...s.customAchievements };
  delete customAchievements[id];
  const lists = s.lists.map(l =>
    l.gameIds.map(String).includes(id)
      ? { ...l, gameIds: l.gameIds.filter(gid => String(gid) !== id) }
      : l
  );
  return { ...s, library, customAchievements, lists };
};

export function useAppState() {
  const { isAuthenticated, updateUser, logout: authLogout } = useAuth();
  const [state, setState] = useState(loadState);
  const [syncing, setSyncing] = useState(() => !!localStorage.getItem('token'));
  const [initialLoaded, setInitialLoaded] = useState(false);
  const libraryInFlight = useRef(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  const saveQueue = useRef(Promise.resolve());
  const enqueue = (task) => {
    saveQueue.current = saveQueue.current.catch(() => {}).then(task);
    return saveQueue.current;
  };

  const librarySyncSeq = useRef(0);
  const removedIds = useRef(new Set());

  useEffect(() => {
    saveState(state);
  }, [state]);

  const updateEntry = (gameId, patch) => {
    const id = String(gameId);
    stateRef.current = applyEntryPatch(stateRef.current, id, patch);
    setState(s => applyEntryPatch(s, id, patch));
    return stateRef.current.library[id];
  };

  const setCustoms = (gameId, customs) => {
    const id = String(gameId);
    stateRef.current = {
      ...stateRef.current,
      customAchievements: { ...stateRef.current.customAchievements, [id]: customs },
    };
    setState(s => ({ ...s, customAchievements: { ...s.customAchievements, [id]: customs } }));
  };

  const persistEntry = (gameId, entry, customs) => {
    const id = String(gameId);
    const token = localStorage.getItem('token');
    if (!token || !entry?.game || !entry?.status) return Promise.resolve();

    const game = entry.game;
    const customList = customs !== undefined ? customs : stateRef.current.customAchievements[id];

    const payload = {
      game_id: id,
      status_principal: entry.status,
      favorito: !!entry.favorite,
      horas_jogadas: entry.hoursPlayed || 0,
      nota_geral: entry.rating ?? null,
      comentario: entry.comment ?? null,
      criterios: entry.criteria ? JSON.stringify(entry.criteria) : null,
      conquistas: entry.achievements ? JSON.stringify(entry.achievements) : null,
      conquistas_personalizadas: customList ? JSON.stringify(customList) : null,
      titulo: game.title || game.name,
      capa: game.cover || game.background_image,
      dados_jogo: JSON.stringify(game),
    };

    return enqueue(async () => {
      try {
        const res = await apiFetch(`${API_URL}/biblioteca`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) console.error('Falha ao salvar jogo no banco:', res.status);
      } catch (e) {
        console.error('Erro ao salvar jogo no banco:', e);
      }
    });
  };

  const syncUser = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await apiFetch(`${API_URL}/users/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const userData = await response.json();
        const mappedUser = {
          id: userData.id || Date.now().toString(),
          name: userData.username,
          email: userData.email,
          avatar: userData.avatar || userData.username.charAt(0).toUpperCase(),
        };
        setState(s => ({ ...s, user: mappedUser }));
        updateUser(mappedUser);
      }
    } catch (error) {
      console.error('Erro ao sincronizar dados do usuário:', error);
    }
  };

  const runSyncLibrary = async () => {
    const token = localStorage.getItem('token');
    const seq = ++librarySyncSeq.current;

    if (!token) {
      if (Object.keys(stateRef.current.library).length > 0) {
        setState(s => ({ ...s, library: {} }));
      }
      return;
    }

    try {
      const response = await apiFetch(`${API_URL}/biblioteca`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (seq !== librarySyncSeq.current) return;

      if (response.ok) {
        const dadosDoBanco = await response.json();
        if (seq !== librarySyncSeq.current) return;

        const bibliotecaSincronizada = {};
        const customAchsSincronizados = {};
        const orfaos = [];

        dadosDoBanco.forEach(item => {
          const id = String(item.game_id);
          if (removedIds.current.has(id)) return;
          let jogoCompleto = safeParse(item.dados_jogo, null);

          if (!jogoCompleto && item.titulo) {
            jogoCompleto = {
              id,
              title: item.titulo,
              name: item.titulo,
              cover: item.capa,
              background_image: item.capa,
            };
          }

          if (!jogoCompleto || !(jogoCompleto.title || jogoCompleto.name)) {
            orfaos.push(id);
            return;
          }
          if (!jogoCompleto.title) jogoCompleto.title = jogoCompleto.name;
          if (jogoCompleto.id === undefined || jogoCompleto.id === null) jogoCompleto.id = id;

          bibliotecaSincronizada[id] = {
            status: item.status_principal,
            favorite: item.favorito,
            hoursPlayed: item.horas_jogadas,
            rating: item.nota_geral,
            comment: item.comentario,
            criteria: safeParse(item.criterios, {}),
            achievements: safeParse(item.conquistas, {}),
            game: jogoCompleto,
          };

          const customs = safeParse(item.conquistas_personalizadas, null);
          if (customs) customAchsSincronizados[id] = customs;
        });

        stateRef.current = {
          ...stateRef.current,
          library: bibliotecaSincronizada,
          customAchievements: customAchsSincronizados,
        };
        setState(s => ({
          ...s,
          library: bibliotecaSincronizada,
          customAchievements: customAchsSincronizados,
        }));

        orfaos.forEach(id => {
          enqueue(async () => {
            try {
              await apiFetch(`${API_URL}/biblioteca/${id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` },
              });
            } catch (e) {
              console.error('Erro ao limpar registro órfão:', e);
            }
          });
        });
      } else if (response.status === 401) {
        logout();
        authLogout();
      }
    } catch (error) {
      console.error('Erro de conexão ao sincronizar biblioteca:', error);
    }
  };

  const syncLibrary = () => {
    if (libraryInFlight.current) return libraryInFlight.current;
    const promise = runSyncLibrary().finally(() => {
      libraryInFlight.current = null;
    });
    libraryInFlight.current = promise;
    return promise;
  };

  const syncLists = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setState(s => ({ ...s, lists: [] }));
      return;
    }

    try {
      const response = await apiFetch(`${API_URL}/listas`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const listasDB = await response.json();
        const listasSincronizadas = listasDB.map(l => ({
          id: l.list_id,
          name: l.nome,
          description: l.descricao,
          gameIds: safeParse(l.jogos, []).map(String),
          createdAt: l.criado_em,
        }));
        stateRef.current = { ...stateRef.current, lists: listasSincronizadas };
        setState(s => ({ ...s, lists: listasSincronizadas }));
      }
    } catch (error) {
      console.error('Erro ao sincronizar listas:', error);
    }
  };

  useEffect(() => {
    const hasToken = !!localStorage.getItem('token');

    if (isAuthenticated || hasToken) {
      setSyncing(true);
      Promise.allSettled([syncUser(), syncLibrary(), syncLists()]).finally(() => {
        setSyncing(false);
        setInitialLoaded(true);
      });
    } else {
      setSyncing(false);
      setInitialLoaded(false);
      removedIds.current.clear();
      localStorage.removeItem(STORAGE_KEY);
      setState({ user: null, library: {}, customAchievements: {}, lists: [] });
    }
  }, [isAuthenticated]);

  const login = (name, email) => {
    setState(s => ({
      ...s,
      user: { id: Date.now().toString(), name, email, avatar: name.charAt(0).toUpperCase() },
      library: {},
      customAchievements: {},
      lists: [],
    }));
  };

  const logout = () => {
    localStorage.removeItem('token');
    removedIds.current.clear();
    setState(s => ({ ...s, user: null, library: {}, customAchievements: {}, lists: [] }));
  };

  const updateProfile = async (profileData) => {
    const token = localStorage.getItem('token');
    if (!token) return false;

    try {
      const response = await apiFetch(`${API_URL}/users/me`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(profileData),
      });

      if (response.ok) {
        const updatedUser = await response.json();
        const mappedUser = {
          ...stateRef.current.user,
          name: updatedUser.username,
          email: updatedUser.email,
          avatar: updatedUser.avatar,
        };

        setState(s => ({ ...s, user: mappedUser }));
        updateUser(mappedUser);
        return true;
      } else {
        const err = await response.json();
        alert(err.detail || 'Erro ao atualizar perfil AURORA.');
        return false;
      }
    } catch (error) {
      console.error('Erro na conexão:', error);
      return false;
    }
  };

  const setGameStatus = async (game, status) => {
    const id = String(game.id);
    removedIds.current.delete(id);
    const prev = stateRef.current.library[id] || {};

    const entry = updateEntry(id, {
      status,
      addedAt: prev.addedAt || Date.now(),
      game: { ...game, id },
    });

    await persistEntry(id, entry);
  };

  const setGameFavorite = async (gameId, value) => {
    const id = String(gameId);
    const entry = updateEntry(id, {
      favorite: value,
      addedAt: stateRef.current.library[id]?.addedAt || Date.now(),
    });
    await persistEntry(id, entry);
  };

  const removeGameStatus = async (gameId) => {
    const id = String(gameId);
    const token = localStorage.getItem('token');

    const snapshot = stateRef.current;
    const listasAfetadas = snapshot.lists
      .filter(l => l.gameIds.map(String).includes(id))
      .map(l => ({ ...l, gameIds: l.gameIds.filter(gid => String(gid) !== id) }));

    removedIds.current.add(id);
    librarySyncSeq.current += 1;
    stateRef.current = withoutGame(stateRef.current, id);
    setState(s => withoutGame(s, id));

    if (!token) return;

    const ok = await enqueue(async () => {
      try {
        const res = await apiFetch(`${API_URL}/biblioteca/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        return res.ok || res.status === 404;
      } catch (error) {
        console.error('Erro ao remover jogo:', error);
        return false;
      }
    });

    if (ok) {
      listasAfetadas.forEach(saveListToDB);
      return;
    }

    removedIds.current.delete(id);
    const restore = (s) => ({
      ...s,
      library: snapshot.library[id] ? { ...s.library, [id]: snapshot.library[id] } : s.library,
      customAchievements: snapshot.customAchievements[id]
        ? { ...s.customAchievements, [id]: snapshot.customAchievements[id] }
        : s.customAchievements,
      lists: s.lists.map(l =>
        listasAfetadas.some(a => a.id === l.id) && !l.gameIds.map(String).includes(id)
          ? { ...l, gameIds: [...l.gameIds, id] }
          : l
      ),
    });
    stateRef.current = restore(stateRef.current);
    setState(restore);
    alert('Não foi possível remover o jogo: o servidor não respondeu. Tente novamente em instantes.');
  };

  const setGameRating = async (gameId, ratingData) => {
    const id = String(gameId);
    const entry = updateEntry(id, {
      rating: ratingData.rating,
      comment: ratingData.comment,
      criteria: ratingData.criteria,
    });
    await persistEntry(id, entry);
  };

  const setGameHours = async (gameId, hours) => {
    const id = String(gameId);
    const parsedHours = parseFloat(hours) || 0;
    const entry = updateEntry(id, { hoursPlayed: parsedHours });
    await persistEntry(id, entry);
  };

  const toggleAchievement = (gameId, achievementId) => {
    const id = String(gameId);
    const gameAchs = stateRef.current.library[id]?.achievements || {};
    const newAchs = { ...gameAchs, [achievementId]: !gameAchs[achievementId] };
    const entry = updateEntry(id, { achievements: newAchs });
    persistEntry(id, entry);
  };

  const addCustomAchievement = (gameId, ach) => {
    const id = String(gameId);
    const newCustoms = [...(stateRef.current.customAchievements[id] || []), ach];
    setCustoms(id, newCustoms);
    persistEntry(id, stateRef.current.library[id], newCustoms);
  };

  const removeCustomAchievement = (gameId, achId) => {
    const id = String(gameId);
    const newCustoms = (stateRef.current.customAchievements[id] || []).filter(a => a.id !== achId);
    const newAchs = { ...(stateRef.current.library[id]?.achievements || {}) };
    delete newAchs[achId];

    const entry = updateEntry(id, { achievements: newAchs });
    setCustoms(id, newCustoms);
    persistEntry(id, entry, newCustoms);
  };

  const saveListToDB = (list) => {
    const token = localStorage.getItem('token');
    if (!token) return Promise.resolve();

    const payload = {
      list_id: list.id,
      nome: list.name,
      descricao: list.description || '',
      jogos: JSON.stringify(list.gameIds.map(String)),
      criado_em: list.createdAt,
    };

    return enqueue(async () => {
      try {
        await apiFetch(`${API_URL}/listas`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } catch (e) {
        console.error('Erro ao salvar lista no banco:', e);
      }
    });
  };

  const mutateList = (listId, fn) => {
    const current = stateRef.current.lists.find(l => l.id === listId);
    if (!current) return;
    const updated = fn(current);
    const swap = (lists) => lists.map(l => (l.id === listId ? updated : l));

    stateRef.current = { ...stateRef.current, lists: swap(stateRef.current.lists) };
    setState(s => ({ ...s, lists: swap(s.lists) }));
    saveListToDB(updated);
  };

  const createList = (name, description) => {
    const newList = { id: Date.now().toString(), name, description, gameIds: [], createdAt: Date.now() };
    stateRef.current = { ...stateRef.current, lists: [...stateRef.current.lists, newList] };
    setState(s => ({ ...s, lists: [...s.lists, newList] }));
    saveListToDB(newList);
  };

  const updateList = (listId, updates) => {
    mutateList(listId, l => ({ ...l, ...updates }));
  };

  const deleteList = async (listId) => {
    stateRef.current = { ...stateRef.current, lists: stateRef.current.lists.filter(l => l.id !== listId) };
    setState(s => ({ ...s, lists: s.lists.filter(l => l.id !== listId) }));

    const token = localStorage.getItem('token');
    if (token) {
      await enqueue(async () => {
        try {
          await apiFetch(`${API_URL}/listas/${listId}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
        } catch (e) {
          console.error('Erro ao deletar lista do banco:', e);
        }
      });
    }
  };

  const addGameToList = (listId, gameId) => {
    const id = String(gameId);
    mutateList(listId, l =>
      l.gameIds.map(String).includes(id) ? l : { ...l, gameIds: [...l.gameIds, id] }
    );
  };

  const removeGameFromList = (listId, gameId) => {
    const id = String(gameId);
    mutateList(listId, l => ({ ...l, gameIds: l.gameIds.filter(gid => String(gid) !== id) }));
  };

  const reorderListGames = (listId, gameIds) => {
    mutateList(listId, l => ({ ...l, gameIds: gameIds.map(String) }));
  };

  return {
    state,
    syncing,
    initialLoaded,
    syncLibrary,
    syncLists,
    login,
    logout,
    updateProfile,
    setGameStatus,
    setGameFavorite,
    removeGameStatus,
    setGameRating,
    setGameHours,
    toggleAchievement,
    addCustomAchievement,
    removeCustomAchievement,
    createList,
    updateList,
    deleteList,
    addGameToList,
    removeGameFromList,
    reorderListGames,
  };
}