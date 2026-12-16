import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
    ArrowDown,
    ArrowUp,
    Check,
    ChevronDown,
    FolderOpen,
    Plus,
    Route,
    Search,
    Sparkles,
    X,
} from 'lucide-react';
import { Prompt, PromptCategory, PromptPath } from '../../types';
import {
    PROMPT_PATH_DESCRIPTION_MAX_LENGTH,
    PROMPT_PATH_NAME_MAX_LENGTH,
    summarizePromptText,
} from '../../utils/promptPaths';
import { useUnsavedChanges } from '../../hooks/useUnsavedChanges';
import { categoryIcons } from './constants';
import { PromptPathCanvas } from './PromptPathCanvas';
import { UnsavedChangesModal } from '../shared/UnsavedChangesModal';

export interface PromptPathSaveData {
    name: string;
    description?: string;
    categoryId: string;
    promptIds: string[];
}

interface PromptPathBuilderModalProps {
    path: PromptPath | null;
    prompts: Prompt[];
    categories: PromptCategory[];
    defaultCategoryId?: string;
    onClose: () => void;
    onSave: (data: PromptPathSaveData) => void;
}

const resolveInitialCategoryId = (
    path: PromptPath | null,
    categories: PromptCategory[],
    defaultCategoryId?: string,
): string => {
    if (path && categories.some(category => category.id === path.categoryId)) return path.categoryId;
    if (defaultCategoryId && categories.some(category => category.id === defaultCategoryId)) return defaultCategoryId;
    return categories[0]?.id ?? '';
};

export const PromptPathBuilderModal: React.FC<PromptPathBuilderModalProps> = ({
    path,
    prompts,
    categories,
    defaultCategoryId,
    onClose,
    onSave,
}) => {
    const titleId = useId();
    const bodyScrollRef = useRef<HTMLDivElement>(null);
    const [initialCategoryId] = useState(() => resolveInitialCategoryId(path, categories, defaultCategoryId));
    const [name, setName] = useState(path?.name ?? '');
    const [description, setDescription] = useState(path?.description ?? '');
    const [categoryId, setCategoryId] = useState(initialCategoryId);
    const [orderedIds, setOrderedIds] = useState<string[]>(() => {
        if (!path) return [];
        const availableIds = new Set(
            prompts.filter(prompt => prompt.category === initialCategoryId).map(prompt => prompt.id)
        );
        return path.promptIds.filter(promptId => availableIds.has(promptId));
    });
    const [searchQuery, setSearchQuery] = useState('');
    const [showUnsavedModal, setShowUnsavedModal] = useState(false);

    useEffect(() => {
        if (bodyScrollRef.current) bodyScrollRef.current.scrollTop = 0;
    }, []);

    const promptById = useMemo(() => new Map(prompts.map(prompt => [prompt.id, prompt])), [prompts]);
    const categoryById = useMemo(() => new Map(categories.map(category => [category.id, category])), [categories]);
    const currentCategory = categoryById.get(categoryId);
    const isFolderLocked = Boolean(path) || orderedIds.length > 0;

    const selectedPrompts = useMemo(
        () => orderedIds
            .map(promptId => promptById.get(promptId))
            .filter((prompt): prompt is Prompt => Boolean(prompt)),
        [orderedIds, promptById]
    );

    const folderPrompts = useMemo(
        () => prompts
            .filter(prompt => prompt.category === categoryId)
            .sort((first, second) => (first.order ?? 0) - (second.order ?? 0)),
        [prompts, categoryId]
    );

    const filteredFolderPrompts = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return folderPrompts;
        return folderPrompts.filter(prompt => (
            prompt.title.toLowerCase().includes(query) || prompt.content.toLowerCase().includes(query)
        ));
    }, [folderPrompts, searchQuery]);

    const { hasChanges } = useUnsavedChanges({
        initialValue: {
            name: path?.name ?? '',
            description: path?.description ?? '',
            categoryId: initialCategoryId,
            promptIds: path?.promptIds ?? [],
        },
        currentValue: { name, description, categoryId, promptIds: orderedIds },
    });

    const isReadyToSave = Boolean(name.trim()) && orderedIds.length > 0 && selectedPrompts.length === orderedIds.length;

    const handleClose = () => {
        if (hasChanges) {
            setShowUnsavedModal(true);
            return;
        }
        onClose();
    };

    const addPromptToPath = (promptId: string) => {
        setOrderedIds(previous => (previous.includes(promptId) ? previous : [...previous, promptId]));
    };

    const removePromptFromPath = (promptId: string) => {
        setOrderedIds(previous => previous.filter(id => id !== promptId));
    };

    const movePrompt = (promptId: string, offset: -1 | 1) => {
        setOrderedIds((previous) => {
            const currentIndex = previous.indexOf(promptId);
            const targetIndex = currentIndex + offset;
            if (currentIndex < 0 || targetIndex < 0 || targetIndex >= previous.length) return previous;

            const reordered = [...previous];
            [reordered[currentIndex], reordered[targetIndex]] = [reordered[targetIndex], reordered[currentIndex]];
            return reordered;
        });
    };

    const submit = () => {
        if (!isReadyToSave) return;
        const trimmedName = name.trim();
        const trimmedDescription = description.trim();
        setShowUnsavedModal(false);
        onSave({
            name: trimmedName,
            ...(trimmedDescription ? { description: trimmedDescription } : {}),
            categoryId,
            promptIds: orderedIds,
        });
    };

    return (
        <>
            <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.2 }}
                    className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
                    onClick={handleClose}
                    aria-hidden="true"
                />

                <motion.div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={titleId}
                    initial={{ opacity: 0, y: 28, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 330, damping: 30, mass: 0.85 }}
                    className="relative z-10 flex max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-t-[28px] border border-slate-700/80 bg-slate-900 shadow-2xl shadow-black/60 sm:max-h-[92vh] sm:rounded-[28px]"
                >
                    <div
                        data-force-color="true"
                        className="h-1 w-full shrink-0 bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-400"
                        aria-hidden="true"
                    />

                    <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-700/70 bg-slate-900/80 px-5 py-4 sm:px-6">
                        <div className="flex min-w-0 items-start gap-3">
                            <div
                                data-force-color="true"
                                className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 via-purple-500 to-cyan-400 text-white shadow-lg shadow-purple-950/35"
                            >
                                <Route size={21} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-300/80">
                                    Construtor de caminhos
                                </p>
                                <h3 id={titleId} className="mt-0.5 text-lg font-bold text-white sm:text-xl">
                                    {path ? 'Editar caminho' : 'Criar novo caminho'}
                                </h3>
                                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                                    {path
                                        ? 'Ajuste as etapas e a ordem da sua rota.'
                                        : 'Adicione prompts da pasta na ordem em que devem ser executados.'}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handleClose}
                            aria-label="Fechar construtor de caminho"
                            className="rounded-xl p-2 text-slate-500 transition-colors hover:bg-slate-800 hover:text-white"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <div ref={bodyScrollRef} className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
                        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_260px]">
                            <div>
                                <label htmlFor="prompt-path-name" className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                                    Nome do caminho
                                </label>
                                <input
                                    id="prompt-path-name"
                                    autoFocus
                                    value={name}
                                    maxLength={PROMPT_PATH_NAME_MAX_LENGTH}
                                    onChange={event => setName(event.target.value)}
                                    placeholder="Ex: Do briefing à entrega final"
                                    className="w-full rounded-xl border border-slate-700/80 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition-all placeholder:text-slate-600 focus:border-purple-400/70 focus:ring-2 focus:ring-purple-500/15"
                                />
                            </div>

                            <div>
                                <label htmlFor="prompt-path-folder" className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                                    Pasta
                                </label>
                                <div className="relative">
                                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-purple-300">
                                        {currentCategory ? (categoryIcons[currentCategory.icon] || categoryIcons.default) : <FolderOpen size={14} />}
                                    </span>
                                    <select
                                        id="prompt-path-folder"
                                        value={categoryId}
                                        disabled={isFolderLocked || categories.length === 0}
                                        onChange={event => {
                                            setCategoryId(event.target.value);
                                            setOrderedIds([]);
                                            setSearchQuery('');
                                        }}
                                        className="w-full appearance-none rounded-xl border border-slate-700/80 bg-slate-950/60 py-3 pl-10 pr-10 text-sm font-medium text-white outline-none transition-all focus:border-purple-400/70 focus:ring-2 focus:ring-purple-500/15 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {categories.length === 0 && <option value="">Nenhuma pasta criada</option>}
                                        {categories.map(category => (
                                            <option key={category.id} value={category.id} className="bg-slate-900 text-white">
                                                {category.name}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown size={15} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                                </div>
                                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                                    {path
                                        ? 'O caminho pertence a esta pasta.'
                                        : orderedIds.length > 0
                                            ? 'Limpe as etapas para trocar de pasta.'
                                            : 'Só entram no caminho prompts desta pasta.'}
                                </p>
                            </div>
                        </div>

                        <div>
                            <label htmlFor="prompt-path-description" className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                                Intenção do caminho <span className="font-medium normal-case tracking-normal text-slate-600">(opcional)</span>
                            </label>
                            <input
                                id="prompt-path-description"
                                value={description}
                                maxLength={PROMPT_PATH_DESCRIPTION_MAX_LENGTH}
                                onChange={event => setDescription(event.target.value)}
                                placeholder="Ex: Transformar uma ideia bruta em um plano de conteúdo pronto para publicar."
                                className="w-full rounded-xl border border-slate-700/80 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition-all placeholder:text-slate-600 focus:border-purple-400/70 focus:ring-2 focus:ring-purple-500/15"
                            />
                        </div>

                        <div className="grid gap-4 lg:grid-cols-[minmax(260px,0.78fr)_minmax(0,1.22fr)]">
                            <div className="flex min-h-[320px] flex-col rounded-2xl border border-slate-700/70 bg-slate-950/35">
                                <div className="space-y-3 border-b border-slate-800/80 p-4">
                                    <div className="flex items-center gap-2">
                                        <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-500/10 text-cyan-300">
                                            <FolderOpen size={14} />
                                        </span>
                                        <h4 className="text-sm font-bold text-white">Prompts da pasta</h4>
                                        <span className="rounded-full border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-[10px] font-bold tabular-nums text-slate-400">
                                            {folderPrompts.length}
                                        </span>
                                    </div>
                                    <div className="relative">
                                        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                                        <input
                                            aria-label="Buscar prompts da pasta"
                                            value={searchQuery}
                                            onChange={event => setSearchQuery(event.target.value)}
                                            placeholder={`Buscar em ${currentCategory?.name || 'pasta'}...`}
                                            className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-2.5 pl-9 pr-8 text-xs text-white outline-none transition-colors placeholder:text-slate-600 focus:border-purple-400/60"
                                        />
                                        {searchQuery && (
                                            <button
                                                type="button"
                                                onClick={() => setSearchQuery('')}
                                                aria-label="Limpar busca de prompts"
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                                            >
                                                <X size={13} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="max-h-[280px] flex-1 space-y-2 overflow-y-auto p-3 lg:max-h-[390px]">
                                    {folderPrompts.length === 0 ? (
                                        <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/70 px-4 text-center">
                                            <FolderOpen size={24} className="text-slate-600" />
                                            <p className="mt-2 text-xs font-bold text-slate-300">Esta pasta ainda não tem prompts.</p>
                                            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                                                Crie um prompt nesta pasta e volte para montar o caminho.
                                            </p>
                                        </div>
                                    ) : filteredFolderPrompts.length === 0 ? (
                                        <div className="flex h-full min-h-[160px] items-center justify-center px-4 text-center text-xs text-slate-500">
                                            Nenhum prompt encontrado para “{searchQuery.trim()}”.
                                        </div>
                                    ) : (
                                        filteredFolderPrompts.map((prompt) => {
                                            const isAdded = orderedIds.includes(prompt.id);
                                            return (
                                                <button
                                                    key={prompt.id}
                                                    type="button"
                                                    disabled={isAdded}
                                                    onClick={() => addPromptToPath(prompt.id)}
                                                    aria-label={isAdded
                                                        ? `${prompt.title} já está no caminho`
                                                        : `Adicionar ${prompt.title} ao caminho`}
                                                    className={`group flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                                                        isAdded
                                                            ? 'cursor-default border-emerald-400/25 bg-emerald-500/[0.07]'
                                                            : 'border-slate-800/80 bg-slate-900/50 hover:border-purple-400/45 hover:bg-slate-900'
                                                    }`}
                                                >
                                                    <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                                                        isAdded
                                                            ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                                                            : 'border-slate-700 bg-slate-950/60 text-slate-400 group-hover:border-purple-400/50 group-hover:text-purple-200'
                                                    }`}>
                                                        {isAdded ? <Check size={14} strokeWidth={3} /> : <Plus size={14} />}
                                                    </span>
                                                    <span className="min-w-0 flex-1">
                                                        <span className={`block truncate text-sm font-bold ${isAdded ? 'text-emerald-100/75' : 'text-slate-200 group-hover:text-white'}`}>
                                                            {prompt.title}
                                                        </span>
                                                        <span className="mt-0.5 line-clamp-2 block text-[11px] leading-relaxed text-slate-500">
                                                            {summarizePromptText(prompt.content, 96)}
                                                        </span>
                                                    </span>
                                                </button>
                                            );
                                        })
                                    )}
                                </div>
                            </div>

                            <div className="prompt-path-stage flex min-h-[320px] flex-col rounded-2xl border border-purple-500/20">
                                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/70 px-4 py-3.5">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-purple-400/25 bg-purple-500/10 text-purple-300">
                                                <Route size={14} />
                                            </span>
                                            <h4 className="text-sm font-bold text-white">Rota do caminho</h4>
                                            <span className="rounded-full border border-purple-400/20 bg-purple-500/10 px-2 py-0.5 text-[10px] font-bold tabular-nums text-purple-200">
                                                {orderedIds.length}
                                            </span>
                                        </div>
                                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                                            A ordem numerada é a ordem de execução. Use as setas para reorganizar.
                                        </p>
                                    </div>
                                    {orderedIds.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setOrderedIds([])}
                                            className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-500 transition-colors hover:bg-slate-800/80 hover:text-white"
                                        >
                                            Limpar
                                        </button>
                                    )}
                                </div>

                                <div className="flex-1 p-4 sm:p-5">
                                    {selectedPrompts.length === 0 ? (
                                        <div className="flex h-full min-h-[230px] flex-col items-center justify-center rounded-2xl border border-dashed border-purple-400/25 bg-slate-950/20 px-6 text-center">
                                            <div className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-purple-400/25 bg-purple-500/10 text-purple-300">
                                                <Route size={24} />
                                            </div>
                                            <p className="text-sm font-bold text-slate-200">O caminho ainda está em branco</p>
                                            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500">
                                                Adicione o primeiro prompt da pasta ao lado. Depois escolha o segundo, o terceiro... e a rota será traçada aqui.
                                            </p>
                                        </div>
                                    ) : (
                                        <PromptPathCanvas
                                            key={orderedIds.join('|')}
                                            prompts={selectedPrompts}
                                            variant="compact"
                                            renderActions={(prompt, index) => (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => movePrompt(prompt.id, -1)}
                                                        disabled={index === 0}
                                                        aria-label={`Mover ${prompt.title} para cima`}
                                                        title="Mover para cima"
                                                        className="rounded-lg border border-slate-700/70 bg-slate-950/40 p-1.5 text-slate-400 transition-colors hover:border-purple-400/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
                                                    >
                                                        <ArrowUp size={13} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => movePrompt(prompt.id, 1)}
                                                        disabled={index === selectedPrompts.length - 1}
                                                        aria-label={`Mover ${prompt.title} para baixo`}
                                                        title="Mover para baixo"
                                                        className="rounded-lg border border-slate-700/70 bg-slate-950/40 p-1.5 text-slate-400 transition-colors hover:border-purple-400/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
                                                    >
                                                        <ArrowDown size={13} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => removePromptFromPath(prompt.id)}
                                                        aria-label={`Remover ${prompt.title} do caminho`}
                                                        title="Remover etapa"
                                                        className="rounded-lg border border-slate-700/70 bg-slate-950/40 p-1.5 text-slate-400 transition-colors hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-300"
                                                    >
                                                        <X size={13} />
                                                    </button>
                                                </>
                                            )}
                                        />
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex shrink-0 flex-col gap-3 border-t border-slate-700/70 bg-slate-900/85 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <p className="text-xs text-slate-500" aria-live="polite">
                            {isReadyToSave ? (
                                <>
                                    <span className="font-bold text-slate-300">{orderedIds.length}</span>{' '}
                                    {orderedIds.length === 1 ? 'etapa pronta' : 'etapas prontas'} para salvar
                                </>
                            ) : (
                                'Dê um nome ao caminho e adicione pelo menos 1 prompt para salvar.'
                            )}
                        </p>
                        <div className="flex items-center gap-2.5 sm:justify-end">
                            <button
                                type="button"
                                onClick={handleClose}
                                className="flex-1 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-400 transition-colors hover:bg-slate-800 hover:text-white sm:flex-none"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={submit}
                                disabled={!isReadyToSave}
                                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-purple-950/30 transition-all hover:bg-purple-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none sm:flex-none"
                            >
                                <Sparkles size={16} />
                                {path ? 'Salvar alterações' : 'Salvar caminho'}
                            </button>
                        </div>
                    </div>
                </motion.div>
            </div>

            <UnsavedChangesModal
                isOpen={showUnsavedModal}
                onSave={submit}
                onDiscard={() => {
                    setShowUnsavedModal(false);
                    onClose();
                }}
                onCancel={() => setShowUnsavedModal(false)}
            />
        </>
    );
};

export default PromptPathBuilderModal;
