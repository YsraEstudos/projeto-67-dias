import React, { useId } from 'react';
import { ArrowRight, Pencil, Play, Route, Trash2 } from 'lucide-react';
import { Prompt, PromptCategory, PromptPath } from '../../types';
import { categoryIcons, colorClasses } from './constants';

interface PromptPathCardProps {
    path: PromptPath;
    prompts: Prompt[];
    category?: PromptCategory;
    onOpen: (path: PromptPath) => void;
    onEdit: (path: PromptPath) => void;
    onDelete: (path: PromptPath) => void;
}

const MAX_VISIBLE_STEPS = 5;

const MiniConnector: React.FC<{ gradientId: string; offset: number }> = ({ gradientId, offset }) => (
    <svg viewBox="0 0 40 20" preserveAspectRatio="none" className="h-5 min-w-4 flex-1" aria-hidden="true">
        <path d="M 2 10 C 12 3, 28 17, 38 10" className="path-mini-base" />
        <path
            d="M 2 10 C 12 3, 28 17, 38 10"
            pathLength={100}
            className="path-mini-flow"
            stroke={`url(#${gradientId})`}
            style={{ animationDelay: `-${offset * 0.45}s` }}
        />
    </svg>
);

export const PromptPathCard: React.FC<PromptPathCardProps> = ({
    path,
    prompts,
    category,
    onOpen,
    onEdit,
    onDelete,
}) => {
    const gradientId = `path-card-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const colors = colorClasses[category?.color || 'slate'] || colorClasses.slate;
    const totalSteps = prompts.length;
    const visibleCount = totalSteps > MAX_VISIBLE_STEPS ? MAX_VISIBLE_STEPS - 1 : Math.min(totalSteps, MAX_VISIBLE_STEPS);
    const visiblePrompts = prompts.slice(0, visibleCount);
    const hiddenCount = totalSteps - visibleCount;
    const firstPrompt = prompts[0];
    const lastPrompt = prompts[prompts.length - 1];
    const updatedLabel = path.updatedAt > 0
        ? `Atualizado em ${new Date(path.updatedAt).toLocaleDateString('pt-BR')}`
        : 'Pronto para percorrer';

    return (
        <article className="prompt-path-card flex h-full flex-col rounded-[26px] border border-slate-700/70 p-5 sm:p-6">
            <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
                <defs>
                    <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#c084fc" />
                        <stop offset="55%" stopColor="#818cf8" />
                        <stop offset="100%" stopColor="#22d3ee" />
                    </linearGradient>
                </defs>
            </svg>

            <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                    <div
                        data-force-color="true"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 via-purple-500 to-cyan-400 text-white shadow-lg shadow-purple-950/40"
                    >
                        <Route size={20} />
                    </div>
                    <span className={`inline-flex min-w-0 items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${colors.border} ${colors.bg} ${colors.text}`}>
                        <span className="shrink-0">{categoryIcons[category?.icon || 'default']}</span>
                        <span className="truncate">{category?.name || 'Pasta'}</span>
                    </span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                    <button
                        type="button"
                        onClick={() => onEdit(path)}
                        aria-label={`Editar caminho ${path.name}`}
                        title="Editar caminho"
                        className="rounded-xl border border-transparent p-2 text-slate-500 transition-all hover:border-slate-700 hover:bg-slate-800/80 hover:text-white"
                    >
                        <Pencil size={16} />
                    </button>
                    <button
                        type="button"
                        onClick={() => onDelete(path)}
                        aria-label={`Excluir caminho ${path.name}`}
                        title="Excluir caminho"
                        className="rounded-xl border border-transparent p-2 text-slate-500 transition-all hover:border-red-500/20 hover:bg-red-500/10 hover:text-red-300"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            </div>

            <h4 className="mt-4 text-lg font-bold leading-snug text-white">{path.name}</h4>
            <p className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-sm leading-relaxed text-slate-400">
                {path.description || `${totalSteps} ${totalSteps === 1 ? 'prompt' : 'prompts'} em sequência, prontos para percorrer no seu ritmo.`}
            </p>

            <div className="mt-5 flex items-center gap-1.5" aria-hidden="true">
                {visiblePrompts.map((prompt, index) => (
                    <React.Fragment key={prompt.id}>
                        <span
                            data-force-color="true"
                            className="prompt-path-step-dot flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-purple-400/35 bg-slate-950/80 text-[11px] font-black tabular-nums text-purple-100 shadow-inner"
                        >
                            {String(index + 1).padStart(2, '0')}
                        </span>
                        {(index < visibleCount - 1 || hiddenCount > 0) && (
                            <MiniConnector gradientId={gradientId} offset={index} />
                        )}
                    </React.Fragment>
                ))}
                {hiddenCount > 0 && (
                    <span className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-2 text-[11px] font-bold tabular-nums text-cyan-200">
                        +{hiddenCount}
                    </span>
                )}
            </div>

            <p className="mt-2.5 flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
                <span className="truncate">{firstPrompt?.title || 'Sem etapas'}</span>
                {totalSteps > 1 && (
                    <>
                        <ArrowRight size={12} className="shrink-0 text-slate-600" />
                        <span className="truncate">{lastPrompt?.title}</span>
                    </>
                )}
            </p>

            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
                <span className="text-[11px] font-medium text-slate-500">
                    {totalSteps} {totalSteps === 1 ? 'etapa' : 'etapas'} • {updatedLabel}
                </span>
                <button
                    type="button"
                    onClick={() => onOpen(path)}
                    aria-label={`Percorrer caminho ${path.name}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-purple-950/30 transition-all hover:bg-purple-500 hover:shadow-purple-900/40 active:scale-[0.98]"
                >
                    <Play size={14} fill="currentColor" />
                    Percorrer
                </button>
            </div>
        </article>
    );
};

export default PromptPathCard;
