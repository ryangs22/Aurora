import { useState, useRef, useEffect } from 'react';
import { 
  Star, Clock, Trophy, GamepadIcon, Edit2, Check, X, Camera, 
  TrendingUp, TrendingDown, Award, Heart, Eye, EyeOff, Zap, User, Loader2
} from 'lucide-react';
import { LIB_RANKS, RATING_TITLES, getRank, getNextRank } from '../lib/ranks';
import PageHeader from '../components/layout/PageHeader';

// Placeholder embutido (não depende de nenhum site externo)
const NO_COVER = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400">' +
  '<rect width="100%" height="100%" fill="#1a1530"/>' +
  '<text x="50%" y="50%" fill="#8b7fb8" font-family="sans-serif" font-size="20" ' +
  'text-anchor="middle" dominant-baseline="middle">Sem capa</text></svg>'
)}`;

const MAX_AVATAR_SIZE = 256;            // lado final da foto, em pixels
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // recusa arquivos acima de 15 MB
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Lê a imagem, recorta o centro em formato quadrado e reduz para 256x256 (JPEG).
// Uma foto de celular de vários MB vira algo em torno de 10 a 30 KB.
function resizeImageToDataUrl(file, maxSize = MAX_AVATAR_SIZE) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagem inválida'));
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        const size = Math.min(maxSize, side);

        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        // fundo escuro para PNGs com transparência não ficarem pretos de forma estranha
        ctx.fillStyle = '#0a0514';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function RankBar({ rank, nextRank, count, label }) {
  const pct = nextRank
    ? Math.min(100, Math.round(((count - rank.min) / (nextRank.min - rank.min)) * 100))
    : 100;
  
  const RankIcon = rank.icon;

  return (
    <div className="group">
      <div className="flex flex-col items-center gap-1 sm:flex-row sm:justify-between sm:items-center mb-2 text-[10px] uppercase tracking-widest font-bold">
        <span style={{ color: rank.color }} className="flex items-center gap-1.5">
          <RankIcon className="w-4 h-4" /> {rank.name}
        </span>
        {nextRank ? (
          <span className="text-white/20 group-hover:text-white/40 transition-colors text-center sm:text-right">
            Faltam {nextRank.min - count} {label} para {nextRank.name}
          </span>
        ) : (
          <span className="text-amber-400 animate-pulse">Nível Máximo Alcançado</span>
        )}
      </div>
      <div className="h-1.5 rounded-full bg-white/5 overflow-hidden border border-white/5">
        <div 
          className="h-full rounded-full transition-all duration-1000 ease-out shadow-[0_0_10px_rgba(0,0,0,0.5)]"
          style={{ 
            width: `${pct}%`, 
            background: `linear-gradient(90deg, ${rank.color}dd, ${nextRank?.color || rank.color}ff)`,
            boxShadow: `0 0 8px ${rank.color}40`
          }} 
        />
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="p-3 sm:p-4 rounded-2xl border border-white/[0.05] bg-white/[0.02] flex flex-col items-center justify-center text-center transition-all hover:bg-white/[0.04] hover:border-white/10 group min-w-0">
      <Icon className={`w-5 h-5 ${color} mb-2 opacity-60 group-hover:opacity-100 transition-opacity`} />
      <p className="text-white font-black text-lg sm:text-xl tracking-tight">{value}</p>
      <p className="text-white/30 text-[10px] uppercase tracking-tighter font-bold">{label}</p>
    </div>
  );
}

export default function ProfilePage({ appState }) {
  const { state, updateProfile } = appState;
  const { library } = state;
  const user = state.user || { name: 'Explorador', email: 'demo@aurora.app', avatar: 'E' };

  const [editing, setEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPw, setEditPw] = useState('');
  const [editNewPw, setEditNewPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [photo, setPhoto] = useState(null);
  
  const fileRef = useRef();

  useEffect(() => {
    if (user) {
      setEditName(user.name || '');
      setEditEmail(user.email || '');
      if (user.avatar && user.avatar.length > 5) {
        setPhoto(user.avatar);
      } else {
        setPhoto(null);
      }
    }
  }, [user.name, user.email, user.avatar]);

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // permite escolher a mesma foto novamente depois
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Escolha um arquivo de imagem.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      alert('A imagem é muito grande (máximo de 15 MB).');
      return;
    }

    const fotoAnterior = photo;
    try {
      const novaFotoBase64 = await resizeImageToDataUrl(file);
      setPhoto(novaFotoBase64);
      setIsSaving(true);
      const success = await updateProfile({ avatar: novaFotoBase64 });
      setIsSaving(false);
      if (!success) {
        setPhoto(fotoAnterior);
        alert("Erro ao salvar a foto no servidor.");
      }
    } catch {
      setIsSaving(false);
      setPhoto(fotoAnterior);
      alert('Não foi possível processar essa imagem. Tente outra.');
    }
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      alert("O nome não pode ficar vazio.");
      return;
    }
    if (editEmail !== user.email && !EMAIL_REGEX.test(editEmail)) {
      alert("E-mail inválido.");
      return;
    }
    if (editPw || editNewPw) {
      if (editPw !== editNewPw) {
        alert("As senhas não coincidem!");
        return;
      }
      if (editPw.length < 6) {
        alert("A nova senha deve ter ao menos 6 caracteres.");
        return;
      }
    }

    const payload = {};
    if (editName !== user.name) payload.username = editName.trim();
    if (editEmail !== user.email) payload.email = editEmail.trim();
    if (photo && photo !== user.avatar) payload.avatar = photo;
    if (editPw) payload.password = editPw;

    if (Object.keys(payload).length === 0) {
      setEditing(false);
      return;
    }

    setIsSaving(true);
    const success = await updateProfile(payload);
    setIsSaving(false);

    if (success) {
      setEditing(false);
      setEditPw('');
      setEditNewPw('');
    }
  };

  const inLib = Object.values(library).filter(g => g && g.status);

  const byStatus = (s) => inLib.filter(g => g.status === s);
  const favorites = inLib.filter(g => g.favorite);
  const totalHours = inLib.reduce((s, g) => s + (parseFloat(g.hoursPlayed) || 0), 0);
  const totalAchs = inLib.reduce((s, g) => {
    const a = g.achievements || {};
    return s + Object.values(a).filter(Boolean).length;
  }, 0);

  const ratedGames = inLib.filter(g => g.rating !== undefined && g.rating !== null && Number(g.rating) > 0);
  const ratedCount = ratedGames.length;
  const libCount = inLib.length;
  const syncingEmpty = !!appState.syncing && libCount === 0;

  const libRank = getRank(LIB_RANKS, libCount);
  const ratingTitle = getRank(RATING_TITLES, ratedCount);
  const libNextRank = getNextRank(LIB_RANKS, libCount);
  const ratingNextTitle = getNextRank(RATING_TITLES, ratedCount);

  const genreCount = {};
  inLib.forEach(g => {
    const gameData = g.game || g.gameInfo || g; 
    const genresArray = gameData.genres || [];
    
    if (Array.isArray(genresArray)) {
      genresArray.forEach(genre => { 
        if (genre && typeof genre === 'string' && genre !== "N/A") {
          genreCount[genre] = (genreCount[genre] || 0) + 1; 
        }
      });
    }
  });

  const sortedGenres = Object.entries(genreCount).sort((a, b) => b[1] - a[1]);
  const favGenre = sortedGenres.length > 0 ? sortedGenres[0][0] : 'Explorando...';
  const worstGenre = sortedGenres.length > 1 ? sortedGenres[sortedGenres.length - 1][0] : '—';

  const sortedByRating = [...ratedGames].sort((a, b) => Number(b.rating) - Number(a.rating));
  const bestGame = sortedByRating.length > 0 ? sortedByRating[0] : null;
  const worstGame = sortedByRating.length > 1 ? sortedByRating[sortedByRating.length - 1] : null;

  const bestGameData = bestGame ? (bestGame.game || bestGame.gameInfo || bestGame) : null;
  const worstGameData = worstGame ? (worstGame.game || worstGame.gameInfo || worstGame) : null;

  const placeholderImage = NO_COVER;

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-5 sm:space-y-8 pb-20 font-main">
      <PageHeader
        icon={User}
        iconClassName="from-fuchsia-500 to-purple-600 shadow-fuchsia-500/20"
        title="Centro de Comando"
        subtitle="Seu perfil de explorador"
      />

      <div className="relative p-5 sm:p-8 rounded-3xl border border-white/10 overflow-hidden" style={{ background: 'rgba(15, 10, 30, 0.4)', backdropFilter: 'blur(20px)' }}>
        <div className="absolute top-0 right-0 w-64 h-64 blur-[100px] opacity-20 pointer-events-none" style={{ background: libRank.color }} />
        
        <div className="relative flex flex-col md:flex-row items-center md:items-start gap-6 sm:gap-8">
          <div className="relative group flex-shrink-0">
            <div 
              className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl overflow-hidden border-2 p-1 transition-transform duration-500 group-hover:scale-105" 
              style={{ borderColor: `${libRank.color}40`, background: `linear-gradient(135deg, ${libRank.color}20, transparent)` }}
            >
              <div className="w-full h-full rounded-2xl overflow-hidden bg-black/40">
                {photo && photo.length > 5 ? (
                  <img src={photo} alt="avatar" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-white text-5xl font-black">{user.name?.[0]?.toUpperCase() || 'U'}</div>
                )}
              </div>
            </div>
            <button 
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Alterar foto"
              className="absolute -bottom-2 -right-2 w-10 h-10 rounded-2xl bg-purple-600 hover:bg-purple-500 border-4 border-[#0a0514] flex items-center justify-center transition-all shadow-xl text-white"
            >
              <Camera className="w-4 h-4" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
          </div>

          <div className="flex-1 w-full min-w-0 flex flex-col items-center md:items-start text-center md:text-left">
            {editing ? (
              <div className="w-full max-w-sm space-y-4 text-left">
                <div className="space-y-3">
                  <div>
                    <label className="text-white/40 text-[10px] uppercase tracking-widest font-bold mb-1 block">Nome</label>
                    <input 
                      value={editName} onChange={e => setEditName(e.target.value)} 
                      maxLength={50}
                      className="w-full bg-white/5 border border-purple-500/30 rounded-xl px-4 py-2 text-white text-sm outline-none focus:border-purple-500" 
                      placeholder="Nome de explorador"
                    />
                  </div>
                  <div>
                    <label className="text-white/40 text-[10px] uppercase tracking-widest font-bold mb-1 block">E-mail</label>
                    <input 
                      type="email"
                      value={editEmail} onChange={e => setEditEmail(e.target.value)} 
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-white text-sm outline-none focus:border-purple-500" 
                      placeholder="seu@email.com"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10 space-y-3">
                  <h4 className="text-white/60 text-xs uppercase tracking-widest font-bold flex items-center gap-2">
                    Segurança
                  </h4>
                  <div>
                    <label className="text-white/40 text-[10px] uppercase tracking-widest font-bold mb-1 block">Nova Senha (opcional)</label>
                    <div className="relative">
                      <input 
                        type={showPw ? "text" : "password"}
                        value={editPw}
                        onChange={e => setEditPw(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 pr-10 text-white text-sm outline-none focus:border-purple-500" 
                        placeholder="Insira a nova senha"
                      />
                      <button 
                        type="button"
                        onClick={() => setShowPw(!showPw)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60"
                      >
                        {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  {editPw && (
                    <div>
                      <label className="text-white/40 text-[10px] uppercase tracking-widest font-bold mb-1 block">Confirmar Nova Senha</label>
                      <input 
                        type="password"
                        value={editNewPw}
                        onChange={e => setEditNewPw(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-white text-sm outline-none focus:border-purple-500" 
                        placeholder="Confirme a nova senha"
                      />
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-2">
                  <button 
                    type="button"
                    onClick={handleSaveProfile} 
                    disabled={isSaving}
                    className="flex-1 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-all shadow-lg shadow-purple-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSaving ? "Salvando..." : "Salvar Dados"}
                  </button>
                  <button 
                    type="button"
                    onClick={() => { setEditing(false); setEditPw(''); setEditNewPw(''); }} 
                    className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/50 text-xs font-bold transition-all"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full flex flex-col items-center md:items-start">
                <div className="relative max-w-[calc(100%-2.5rem)]">
                  <h2 className="text-white font-black text-3xl sm:text-4xl tracking-tighter break-words">{user.name}</h2>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    aria-label="Editar perfil"
                    className="absolute left-full top-1/2 -translate-y-1/2 ml-1 p-2 rounded-xl hover:bg-white/5 text-white/30 hover:text-white/70 transition-all"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-purple-400/60 text-sm font-medium tracking-wide mt-1 break-all">{user.email}</p>
              </div>
            )}

            <div className="mt-5 sm:mt-6 flex flex-wrap justify-center md:justify-start gap-2 sm:gap-3">
              <div className="px-3 sm:px-4 py-1.5 rounded-xl border text-[10px] sm:text-[11px] font-black uppercase tracking-widest flex items-center gap-2"
                style={{ borderColor: `${libRank.color}30`, background: `${libRank.color}10`, color: libRank.color }}>
                <Zap className="w-3 h-3" /> Nível {libRank.name}
              </div>
              <div className="px-3 sm:px-4 py-1.5 rounded-xl border text-[10px] sm:text-[11px] font-black uppercase tracking-widest flex items-center gap-2"
                style={{ borderColor: `${ratingTitle.color}30`, background: `${ratingTitle.color}10`, color: ratingTitle.color }}>
                <Award className="w-3 h-3" /> {ratingTitle.name}
              </div>
            </div>

            <div className="mt-6 sm:mt-8 w-full space-y-5 sm:space-y-6">
              <RankBar rank={libRank} nextRank={libNextRank} count={libCount} label="jogos" />
              <RankBar rank={ratingTitle} nextRank={ratingNextTitle} count={ratedCount} label="críticas" />
            </div>
          </div>
        </div>
      </div>

      {syncingEmpty ? (
        <div className="flex flex-col items-center justify-center py-16 sm:py-32 text-center px-4">
          <Loader2 className="w-10 h-10 sm:w-12 sm:h-12 text-purple-500 animate-spin mb-4" />
          <p className="text-white/40 font-bold uppercase tracking-widest text-[10px] sm:text-xs">Sincronizando suas estatísticas...</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <StatCard icon={GamepadIcon} label="Na Biblioteca" value={libCount} color="text-blue-400" />
            <StatCard icon={Check} label="Concluídos" value={byStatus('Jogado').length} color="text-green-400" />
            <StatCard icon={Award} label="Platinados" value={byStatus('Platinado').length} color="text-purple-400" />
            <StatCard icon={Trophy} label="Conquistas" value={totalAchs} color="text-yellow-400" />
            <StatCard icon={Clock} label="Tempo de Voo" value={`${Math.round(totalHours)}h`} color="text-cyan-400" />
            <StatCard icon={Heart} label="Favoritos" value={favorites.length} color="text-pink-400" />
            <StatCard icon={Star} label="Avaliações" value={ratedCount} color="text-amber-400" />
            <StatCard icon={X} label="Perdidos" value={byStatus('Abandonado').length} color="text-red-400" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            <div className="space-y-3 sm:space-y-4">
              <h3 className="text-white/40 text-[10px] uppercase tracking-[0.2em] font-bold px-2">Registros de Elite</h3>
              {bestGame && (
                <div className="p-3 sm:p-4 rounded-2xl border border-amber-500/20 bg-amber-500/5 flex gap-3 sm:gap-4 items-center group transition-all hover:bg-amber-500/10">
                  <img 
                    src={bestGameData.cover || placeholderImage} 
                    alt={bestGameData.title} 
                    className="w-14 h-[4.5rem] sm:w-16 sm:h-20 flex-shrink-0 object-cover rounded-xl shadow-2xl transition-transform group-hover:scale-105" 
                  />
                  <div className="min-w-0">
                    <p className="text-amber-400/60 text-[10px] font-black uppercase tracking-widest mb-1 flex items-center gap-1.5">
                      <Star className="w-3 h-3 fill-amber-400 flex-shrink-0" /> Preferência Máxima
                    </p>
                    <h4 className="text-white font-bold text-base sm:text-lg leading-tight break-words">{bestGameData.title || "Título Desconhecido"}</h4>
                    <p className="text-amber-200 text-sm font-black mt-1">{bestGame.rating}<span className="text-amber-200/40">/10</span></p>
                  </div>
                </div>
              )}
              {worstGame && (
                <div className="p-3 sm:p-4 rounded-2xl border border-red-500/20 bg-red-500/5 flex gap-3 sm:gap-4 items-center group transition-all hover:bg-red-500/10">
                  <img 
                    src={worstGameData.cover || placeholderImage} 
                    alt={worstGameData.title} 
                    className="w-14 h-[4.5rem] sm:w-16 sm:h-20 flex-shrink-0 object-cover rounded-xl shadow-2xl opacity-60 grayscale group-hover:grayscale-0 transition-all" 
                  />
                  <div className="min-w-0">
                    <p className="text-red-400/60 text-[10px] font-black uppercase tracking-widest mb-1 flex items-center gap-1.5">
                      <TrendingDown className="w-3 h-3 flex-shrink-0" /> Baixa Sincronia
                    </p>
                    <h4 className="text-white/60 font-bold text-base sm:text-lg leading-tight break-words group-hover:text-white transition-colors">{worstGameData.title || "Título Desconhecido"}</h4>
                    <p className="text-red-400/80 text-sm font-black mt-1">{worstGame.rating}<span className="text-red-400/30">/10</span></p>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-3 sm:space-y-4">
              <h3 className="text-white/40 text-[10px] uppercase tracking-[0.2em] font-bold px-2">Análise de Dados</h3>
              <div className="grid grid-cols-1 gap-3 sm:gap-4">
                <div className="p-4 sm:p-6 rounded-3xl border border-white/[0.05] bg-white/[0.02]">
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="p-2.5 sm:p-3 rounded-2xl bg-purple-500/20 text-purple-400 flex-shrink-0"><TrendingUp className="w-5 h-5 sm:w-6 sm:h-6" /></div>
                    <div className="min-w-0">
                      <p className="text-white/30 text-[10px] uppercase font-black tracking-widest">Gênero Predominante</p>
                      <p className="text-white text-xl sm:text-2xl font-black break-words">{favGenre}</p>
                    </div>
                  </div>
                </div>
                <div className="p-4 sm:p-6 rounded-3xl border border-white/[0.05] bg-white/[0.02]">
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="p-2.5 sm:p-3 rounded-2xl bg-blue-500/10 text-blue-400 flex-shrink-0"><TrendingDown className="w-5 h-5 sm:w-6 sm:h-6" /></div>
                    <div className="min-w-0">
                      <p className="text-white/30 text-[10px] uppercase font-black tracking-widest">Menos Explorado</p>
                      <p className="text-white text-xl sm:text-2xl font-black opacity-60 break-words">{worstGenre}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {!syncingEmpty && inLib.length === 0 && (
        <div className="py-12 sm:py-20 px-4 text-center rounded-3xl border border-dashed border-white/10">
          <GamepadIcon className="w-12 h-12 sm:w-16 sm:h-16 text-white/5 mx-auto mb-4" />
          <p className="text-white/40 font-medium">Nenhum dado de missão encontrado.</p>
          <p className="text-white/15 text-xs mt-1">Adicione jogos à sua biblioteca para gerar estatísticas.</p>
        </div>
      )}
    </div>
  );
}