import React, { useId, useMemo } from 'react';
import { FolderPlus, Plus, Route, Sparkles } from 'lucide-react';
import { Prompt, PromptCategory, PromptPath } from '../../types';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { PromptPathCard } from './PromptPathCard';

interface PromptPathsSectionProps {
    paths: PromptPath[];
    prompts: Prompt[];
    categories: PromptCategory[];
    selectedCategory: string;
    onCreatePath: () => void;
    onCreatePrompt: () => void;
    onOpenPath: (path: PromptPath) => void;
    onEditPath: (path: PromptPath) => void;
    onDeletePath: (path: PromptPath) => void;
}

const EmptyRouteIllustration: React.FC = () => {
    const gradientId = `empty-route-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const prefersReducedMotion = usePrefersReducedMotion();
    const routePath = 'M 26 82 C 68 20, 108 106, 166 62 S 248 20, 334 56';

    return (
        <svg viewBox="0 0 360 120" className="h-24 w-full max-w-[280px] shrink-0 sm:h-28" aria-hidden="true" focusable="false">
            <defs>
                <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#c084fc" />
                    <stop offset="55%" stopColor="#818cf8" />
                    <stop offset="100%" stopColor="#22d3ee" />
                </linearGradient>
                <radialGradient id={`${gradientId}-node`}>
                    <stop offset="0%" stopColor="#1e1b4b" />
                    <stop offset="100%" stopColor="#020617" />
                </radialGradient>
            </defs>
            <path d={routePath} pathLength={100} className="prompt-path-track" />
            <path
                d={routePath}
                pathLength={100}
                className="prompt-path-line"
                stroke={`url(#${gradientId})`}
                style={{ animationDelay: '0.15s', strokeWidth: 2.6 }}
            />
            {!prefersReducedMotion && (
                <circle r="3.6" fill="#67e8f9" className="prompt-path-packet">
                    <animateMotion dur="3.4s" begin="0.7s" repeatCount="indefinite" path={routePath} />
                </circle>
            )}
            {[
                { x: 26, y: 82, label: '1' },
                { x: 166, y: 62, label: '2' },
                { x: 334, y: 56, label: '3' },
            ].map(({ x, y, label }) => (
                <g key={label}>
                    <circle cx={x} cy={y} r="18" fill="none" stroke={`url(#${gradientId})`} strokeOpacity="0.28" />
                    <circle cx={x} cy={y} r="13" fill={`url(#${gradientId}-node)`} stroke={`url(#${gradientId})`} strokeWidth="1.6" />
                    <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize="10" fontWeight="800" fill="#e2e8f0">
                        {label}
                    </text>
                </g>
            ))}
        </svg>
    );
};

export const PromptPathsSection: React.FC<PromptPathsSectionProps> = ({
    paths,
    prompts,
    categories,
    selectedCategory,
    onCreatePath,
    onCreatePrompt,
    onOpenPath,
    onEditPath,
    onDeletePath,
}) => {
    const headingId = useId();
    const selectedFolder = selectedCategory !== 'all' && selectedCategory !== 'favorites'
        ? categories.find(category => category.id === selectedCategory)
        : undefined;
    const folderPromptsCount = selectedFolder
        ? prompts.filter(prompt => prompt.category === selectedFolder.id).length
        : prompts.length;
    const hasPromptsInScope = folderPromptsCount > 0;
    const promptsById = useMemo(() => new Map(prompts.map(prompt => [prompt.id, prompt])), [prompts]);
    const categoriesById = useMemo(() => new Map(categories.map(category => [category.id, category])), [categories]);

    return (
        <section aria-labelledby={headingId} className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-purple-400/25 bg-purple-500/10 text-purple-300">
                            <Route size={16} />
                        </span>
                        <h4 id={headingId} className="text-base font-bold text-white">Caminhos</h4>
                        {selectedFolder && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/20 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-bold text-cyan-200">
                                em {selectedFolder.name}
                            </span>
                        )}
                        {paths.length > 0 && (
                            <span className="rounded-full border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-[11px] font-bold tabular-nums text-slate-400">
                                {paths.length}
                            </span>
                        )}
                    </div>
                    <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-500">
                        Transforme prompts soltos em uma rota: defina o primeiro, o segundo, o terceiro... e percorra cada etapa na ordem certa.
                    </p>
                </div>

                {paths.length > 0 && (
                    <button
                        type="button"
                        onClick={onCreatePath}
                        disabled={!hasPromptsInScope || categories.length === 0}
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-purple-400/30 bg-purple-500/15 px-4 py-2.5 text-sm font-bold text-purple-100 transition-all hover:border-purple-300/50 hover:bg-purple-500/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                        <Plus size={16} />
                        Novo caminho
                    </button>
                )}
            </div>

            {paths.length === 0 ? (
                <div className="prompt-path-empty relative overflow-hidden rounded-[28px] border border-dashed border-purple-400/30 p-6 sm:p-8">
                    <div className="prompt-path-dots pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
                    <div className="relative flex flex-col items-center gap-6 sm:flex-row sm:justify-between">
                        <div className="max-w-xl text-center sm:text-left">
                            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-purple-300/80">
                                Sua rota começa aqui
                            </p>
                            <h5 className="mt-2 text-lg font-bold text-white sm:text-xl">
                                {selectedFolder
                                    ? <>Nenhum caminho em <span className="text-cyan-200">{selectedFolder.name}</span> ainda.</>
                                    : 'Nenhum caminho criado ainda.'}
                            </h5>
                            <p className="mt-2 text-sm leading-relaxed text-slate-400">
                                {hasPromptsInScope
                                    ? 'Escolha o primeiro prompt, depois o segundo, o terceiro... e veja as conexões do caminho se desenharem automaticamente.'
                                    : selectedFolder
                                        ? `Esta pasta ainda não tem prompts. Crie o primeiro prompt em ${selectedFolder.name} para montar o caminho.`
                                        : 'Crie seu primeiro prompt e depois monte uma sequência para percorrer na ordem que fizer sentido.'}
                            </p>

                            {hasPromptsInScope ? (
                                <button
                                    type="button"
                                    onClick={onCreatePath}
                                    disabled={categories.length === 0}
                                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-purple-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-purple-950/30 transition-all hover:bg-purple-500 hover:shadow-purple-900/40 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                                >
                                    <Sparkles size={16} />
                                    Criar meu primeiro caminho
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={onCreatePrompt}
                                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-purple-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-purple-950/30 transition-all hover:bg-purple-500 hover:shadow-purple-900/40 active:scale-[0.98]"
                                >
                                    <FolderPlus size={16} />
                                    {selectedFolder ? `Criar prompt em ${selectedFolder.name}` : 'Criar meu primeiro prompt'}
                                </button>
                            )}
                        </div>
                        <EmptyRouteIllustration />
                    </div>
                </div>
            ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                    {paths.map(path => {
                        const resolvedPrompts = path.promptIds
                            .map(promptId => promptsById.get(promptId))
                            .filter((prompt): prompt is Prompt => Boolean(prompt));

                        return (
                            <PromptPathCard
                                key={path.id}
                                path={path}
                                prompts={resolvedPrompts}
                                category={categoriesById.get(path.categoryId)}
                                onOpen={onOpenPath}
                                onEdit={onEditPath}
                                onDelete={onDeletePath}
                            />
                        );
                    })}
                </div>
            )}
        </section>
    );
};

export default PromptPathsSection;
