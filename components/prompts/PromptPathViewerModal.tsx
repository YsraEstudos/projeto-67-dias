import React, { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
    ArrowLeft,
    ArrowRight,
    Check,
    CheckCircle2,
    Copy,
    Pencil,
    RotateCcw,
    Route,
    Sparkles,
    X,
} from 'lucide-react';
import { Prompt, PromptCategory, PromptPath } from '../../types';
import { categoryIcons, colorClasses } from './constants';
import { PromptPathCanvas } from './PromptPathCanvas';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

interface PromptPathViewerModalProps {
    path: PromptPath;
    prompts: Prompt[];
    category?: PromptCategory;
    copiedPromptId: string | null;
    onCopyPrompt: (prompt: Prompt) => void;
    onEdit?: (path: PromptPath) => void;
    onClose: () => void;
}

export const PromptPathViewerModal: React.FC<PromptPathViewerModalProps> = ({
    path,
    prompts,
    category,
    copiedPromptId,
    onCopyPrompt,
    onEdit,
    onClose,
}) => {
    const titleId = useId();
    const bodyScrollRef = useRef<HTMLDivElement>(null);
    const hasMountedRef = useRef(false);
    const prefersReducedMotion = usePrefersReducedMotion();
    const [currentIndex, setCurrentIndex] = useState(0);
    const [completedIds, setCompletedIds] = useState<Set<string>>(() => new Set());
    const [isFinished, setIsFinished] = useState(false);

    if (prompts.length === 0) return null;

    const safeIndex = Math.min(currentIndex, prompts.length - 1);
    const currentPrompt = prompts[safeIndex];
    const lastIndex = prompts.length - 1;
    const isCurrentCompleted = completedIds.has(currentPrompt.id);
    const isCopied = copiedPromptId === currentPrompt.id;
    const completedCount = prompts.reduce(
        (total, prompt) => total + (completedIds.has(prompt.id) ? 1 : 0),
        0
    );
    const progress = prompts.length > 0 ? Math.round((completedCount / prompts.length) * 100) : 0;
    const colors = colorClasses[category?.color || 'slate'] || colorClasses.slate;
    const hasPendingBeforeCurrent = prompts
        .slice(0, safeIndex)
        .some(prompt => !completedIds.has(prompt.id));

    const primaryLabel = isCurrentCompleted
        ? safeIndex === lastIndex ? 'Finalizar caminho' : 'Avançar'
        : safeIndex === lastIndex
            ? hasPendingBeforeCurrent ? 'Concluir etapa' : 'Concluir caminho'
            : 'Concluir e avançar';
    const primaryCompactLabel = isCurrentCompleted
        ? safeIndex === lastIndex ? 'Finalizar' : 'Avançar'
        : 'Concluir';

    const handleSelectStep = (index: number) => {
        if (index < 0 || index >= prompts.length) return;
        setCurrentIndex(index);
    };

    const handleCompleteAndAdvance = () => {
        if (isCurrentCompleted) {
            const nextPendingAfterCurrent = prompts.findIndex(
                (prompt, index) => index > safeIndex && !completedIds.has(prompt.id)
            );
            if (nextPendingAfterCurrent !== -1) {
                setCurrentIndex(nextPendingAfterCurrent);
                return;
            }
            const firstPending = prompts.findIndex(prompt => !completedIds.has(prompt.id));
            if (firstPending !== -1) {
                setCurrentIndex(firstPending);
                return;
            }
            setIsFinished(true);
            return;
        }

        const nextCompleted = new Set(completedIds);
        nextCompleted.add(currentPrompt.id);
        setCompletedIds(nextCompleted);

        const firstPending = prompts.findIndex(prompt => !nextCompleted.has(prompt.id));
        if (firstPending === -1) {
            setIsFinished(true);
            return;
        }
        const nextPendingAfterCurrent = prompts.findIndex(
            (prompt, index) => index > safeIndex && !nextCompleted.has(prompt.id)
        );
        setCurrentIndex(nextPendingAfterCurrent !== -1 ? nextPendingAfterCurrent : firstPending);
    };

    const handlePrevious = () => {
        setCurrentIndex(Math.max(0, safeIndex - 1));
    };

    const handleReset = () => {
        setCurrentIndex(0);
        setCompletedIds(new Set());
        setIsFinished(false);
    };

    useEffect(() => {
        if (!hasMountedRef.current) {
            hasMountedRef.current = true;
            return;
        }
        const body = bodyScrollRef.current;
        if (!body) return;

        const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';
        if (isFinished) {
            if (typeof body.scrollTo === 'function') body.scrollTo({ top: 0, behavior });
            else body.scrollTop = 0;
            return;
        }
        const currentNode = body.querySelector<HTMLElement>('[data-current="true"]');
        currentNode?.scrollIntoView({ behavior, block: 'center' });
    }, [safeIndex, isFinished, prefersReducedMotion]);

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0 bg-slate-950/85 backdrop-blur-md"
                onClick={onClose}
                aria-hidden="true"
            />

            <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                initial={{ opacity: 0, y: 28, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 330, damping: 30, mass: 0.85 }}
                className="prompt-path-surface relative z-10 flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[28px] border border-slate-700/80 shadow-2xl shadow-black/60 sm:max-h-[92vh] sm:rounded-[28px]"
            >
                <div
                    data-force-color="true"
                    className="h-1 w-full shrink-0 bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-400"
                    aria-hidden="true"
                />

                <div className="flex shrink-0 flex-col gap-3 border-b border-slate-800/75 bg-slate-950/50 px-5 py-4 sm:px-6">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex min-w-0 items-start gap-3">
                            <div
                                data-force-color="true"
                                className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 via-purple-500 to-cyan-400 text-white shadow-lg shadow-purple-950/35"
                            >
                                <Route size={21} />
                            </div>
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${colors.border} ${colors.bg} ${colors.text}`}>
                                        {categoryIcons[category?.icon || 'default']}
                                        {category?.name || 'Pasta'}
                                    </span>
                                    <span className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
                                        Modo percurso
                                    </span>
                                </div>
                                <h3 id={titleId} className="mt-1 truncate text-lg font-bold text-white sm:text-xl">
                                    {path.name}
                                </h3>
                                {path.description && (
                                    <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{path.description}</p>
                                )}
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                            {onEdit && (
                                <button
                                    type="button"
                                    onClick={() => onEdit(path)}
                                    aria-label={`Editar caminho ${path.name}`}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/70 bg-slate-900/50 px-2.5 py-2 text-xs font-bold text-slate-300 transition-colors hover:border-purple-400/40 hover:text-white"
                                >
                                    <Pencil size={14} />
                                    <span className="hidden sm:inline">Editar</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={onClose}
                                aria-label="Fechar percurso do caminho"
                                className="rounded-xl p-2 text-slate-500 transition-colors hover:bg-slate-800 hover:text-white"
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div
                            role="progressbar"
                            aria-label="Progresso do caminho"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={progress}
                            className="h-2 flex-1 overflow-hidden rounded-full border border-slate-800 bg-slate-900/80"
                        >
                            <div
                                data-force-color="true"
                                className={`prompt-path-progress h-full rounded-full bg-gradient-to-r ${isFinished ? 'from-emerald-400 to-cyan-400' : 'from-fuchsia-500 via-purple-400 to-cyan-400'}`}
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                        <span className="shrink-0 text-[11px] font-bold tabular-nums text-slate-400">
                            {completedCount}/{prompts.length} concluídas
                        </span>
                    </div>
                </div>

                <div ref={bodyScrollRef} className="relative flex-1 overflow-y-auto">
                    <div className="prompt-path-dots pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />

                    <div className="relative mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-7">
                        {isFinished ? (
                            <motion.div
                                key="path-finished"
                                initial={{ opacity: 0, y: 14 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.35, ease: 'easeOut' }}
                            >
                                <div className="rounded-[26px] border border-emerald-400/25 bg-emerald-500/[0.06] px-5 py-7 text-center sm:px-8">
                                    <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                                        <CheckCircle2 size={34} />
                                        <span className="prompt-path-pulse absolute inset-0 rounded-full border border-emerald-400/30" aria-hidden="true" />
                                    </div>
                                    <p className="mt-4 text-[10px] font-black uppercase tracking-[0.22em] text-emerald-300/80">
                                        Percurso concluído
                                    </p>
                                    <h4 className="mt-1 text-2xl font-bold text-white">Caminho concluído!</h4>
                                    <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">
                                        Você percorreu {prompts.length === 1 ? 'a etapa' : `as ${prompts.length} etapas`} de{' '}
                                        <span className="font-semibold text-slate-200">{path.name}</span>. A rota completa está logo abaixo.
                                    </p>
                                </div>

                                <div className="mt-6">
                                    <PromptPathCanvas
                                        prompts={prompts}
                                        variant="full"
                                        completedPromptIds={completedIds}
                                        activePromptId={null}
                                    />
                                </div>
                            </motion.div>
                        ) : (
                            <motion.div
                                key="path-route"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: 0.3 }}
                            >
                                <div className="mb-4 flex items-center justify-between gap-3 text-xs text-slate-500">
                                    <span className="inline-flex items-center gap-2 font-medium">
                                        <Sparkles size={13} className="text-purple-300" />
                                        Siga a rota na ordem numerada
                                    </span>
                                    <span className="hidden sm:inline">Clique em uma etapa para focar</span>
                                </div>

                                <PromptPathCanvas
                                    prompts={prompts}
                                    variant="full"
                                    activePromptId={currentPrompt.id}
                                    completedPromptIds={completedIds}
                                    dimAfterActive
                                    onPromptClick={(_, index) => handleSelectStep(index)}
                                />
                            </motion.div>
                        )}
                    </div>
                </div>

                {isFinished ? (
                    <div className="flex shrink-0 flex-col-reverse gap-2.5 border-t border-slate-800/80 bg-slate-950/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <p className="text-center text-xs text-slate-500 sm:text-left">
                            Todos os prompts do caminho foram concluídos.
                        </p>
                        <div className="flex gap-2.5">
                            <button
                                type="button"
                                onClick={handleReset}
                                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-3 text-sm font-bold text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 sm:flex-none"
                            >
                                <RotateCcw size={15} />
                                Percorrer novamente
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className="inline-flex flex-1 items-center justify-center rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white transition-all hover:bg-purple-500 active:scale-[0.98] sm:flex-none"
                            >
                                Fechar
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="flex shrink-0 flex-col gap-3 border-t border-slate-800/80 bg-slate-950/85 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <div className="flex items-center justify-center gap-2 text-xs text-slate-400 sm:justify-start">
                            <span className="rounded-lg border border-purple-400/25 bg-purple-500/10 px-2.5 py-1 text-[10px] font-black tabular-nums tracking-[0.14em] text-purple-200">
                                ETAPA {String(safeIndex + 1).padStart(2, '0')}
                            </span>
                            <span className="tabular-nums text-slate-500">de {prompts.length}</span>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-2">
                            <button
                                type="button"
                                onClick={handlePrevious}
                                disabled={safeIndex === 0}
                                aria-label="Etapa anterior"
                                className="inline-flex min-w-[110px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/50 px-3.5 py-3 text-sm font-bold text-slate-300 transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-35 sm:flex-none"
                            >
                                <ArrowLeft size={15} />
                                Anterior
                            </button>
                            <button
                                type="button"
                                onClick={() => onCopyPrompt(currentPrompt)}
                                className={`inline-flex min-w-[130px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition-all sm:flex-none ${
                                    isCopied
                                        ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                                        : 'border-purple-400/30 bg-purple-500/10 text-purple-100 hover:border-purple-300/50 hover:bg-purple-500/20'
                                }`}
                            >
                                {isCopied ? <Check size={16} /> : <Copy size={15} />}
                                {isCopied ? 'Copiado!' : 'Copiar prompt'}
                            </button>
                            <button
                                type="button"
                                onClick={handleCompleteAndAdvance}
                                aria-label={primaryLabel}
                                className="inline-flex min-w-[130px] flex-1 items-center justify-center gap-2 rounded-xl bg-purple-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-purple-950/30 transition-all hover:bg-purple-500 active:scale-[0.98] sm:flex-none"
                            >
                                <span className="sm:hidden">{primaryCompactLabel}</span>
                                <span className="hidden sm:inline">{primaryLabel}</span>
                                <ArrowRight size={15} />
                            </button>
                        </div>
                    </div>
                )}
            </motion.div>
        </div>
    );
};

export default PromptPathViewerModal;
