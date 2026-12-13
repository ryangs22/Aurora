/*
 * Cabeçalho padrão de todas as páginas do AURORA.
 * Tamanhos de título, subtítulo, ícone e botão de ação são definidos AQUI,
 * então qualquer ajuste visual é feito em um único lugar.
 *
 * Props:
 * - icon:          componente de ícone do lucide-react (opcional)
 * - iconClassName: classes de gradiente/sombra do quadrado do ícone
 * - title:         texto do título (obrigatório)
 * - subtitle:      texto ou nó React abaixo do título (opcional)
 * - action:        botão exibido à direita no desktop e abaixo, em largura total, no mobile (opcional)
 * - className:     classes extras no <header> (ex.: margem inferior)
 */
export default function PageHeader({
  icon: Icon,
  iconClassName = 'from-purple-500 to-blue-600 shadow-purple-500/20',
  title,
  subtitle,
  action,
  className = '',
}) {
  return (
    <header className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${className}`}>
      <div className="flex items-center gap-3 min-w-0">
        {Icon && (
          <div className={`flex-shrink-0 flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-br shadow-lg ${iconClassName}`}>
            <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </div>
        )}
        <div className="min-w-0">
          <h1 className="text-white text-2xl sm:text-3xl font-black tracking-tight leading-tight break-words">
            {title}
          </h1>
          {subtitle && (
            <p className="text-white/40 text-xs sm:text-sm mt-0.5 sm:mt-1 leading-snug">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {action && <div className="w-full sm:w-auto flex-shrink-0">{action}</div>}
    </header>
  );
}