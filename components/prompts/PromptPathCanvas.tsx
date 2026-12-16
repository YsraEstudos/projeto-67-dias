import React, { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import { Check, Route } from 'lucide-react';
import { Prompt } from '../../types';
import { summarizePromptText } from '../../utils/promptPaths';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

export type PromptPathNodeStatus = 'planned' | 'active' | 'completed' | 'upcoming';
type PromptPathSegmentTone = 'planned' | 'active' | 'completed' | 'upcoming';

interface PromptPathCanvasProps {
    prompts: Prompt[];
    variant?: 'compact' | 'full';
    activePromptId?: string | null;
    completedPromptIds?: ReadonlySet<string>;
    dimAfterActive?: boolean;
    onPromptClick?: (prompt: Prompt, index: number) => void;
    renderActions?: (prompt: Prompt, index: number) => React.ReactNode;
    className?: string;
}

interface LayoutBox {
    left: number;
    top: number;
    width: number;
    height: number;
}

const FALLBACK_CONTAINER_WIDTH = 760;
const FALLBACK_CARD_WIDTH = 360;
const FALLBACK_STEP_HEIGHT = 128;

const roundCoordinate = (value: number): number => Math.round(value * 10) / 10;

const createConnectorPath = (from: LayoutBox, to: LayoutBox, index: number): string => {
    const startX = roundCoordinate(from.left + from.width / 2);
    const startY = roundCoordinate(from.top + from.height);
    const endX = roundCoordinate(to.left + to.width / 2);
    const endY = roundCoordinate(to.top);
    const verticalGap = Math.max(36, endY - startY);
    const isVertical = Math.abs(endX - startX) < 36;

    if (isVertical) {
        const sway = index % 2 === 0 ? 16 : -16;
        return `M ${startX} ${startY} C ${roundCoordinate(startX + sway)} ${roundCoordinate(startY + verticalGap * 0.38)}, ${roundCoordinate(endX - sway)} ${roundCoordinate(endY - verticalGap * 0.38)}, ${endX} ${endY}`;
    }

    return `M ${startX} ${startY} C ${startX} ${roundCoordinate(startY + verticalGap * 0.5)}, ${endX} ${roundCoordinate(endY - verticalGap * 0.5)}, ${endX} ${endY}`;
};

const buildFallbackBoxes = (count: number, containerWidth: number): LayoutBox[] => {
    const width = containerWidth || FALLBACK_CONTAINER_WIDTH;
    const cardWidth = Math.min(FALLBACK_CARD_WIDTH, width * 0.58);

    return Array.from({ length: count }, (_, index) => {
        const left = index % 2 === 0 ? 0 : Math.max(0, width - cardWidth);
        return {
            left,
            top: index * FALLBACK_STEP_HEIGHT,
            width: cardWidth,
            height: 92,
        };
    });
};

const nodeShellClasses: Record<PromptPathNodeStatus, string> = {
    planned: 'border-purple-400/30 bg-slate-900/90 hover:border-purple-400/55 shadow-[0_18px_40px_-28px_rgba(88,28,135,0.9)]',
    active: 'border-cyan-300/70 bg-slate-900/95 prompt-path-node--active',
    completed: 'border-emerald-400/45 bg-emerald-950/30 hover:border-emerald-300/65',
    upcoming: 'border-slate-700/65 bg-slate-900/55 opacity-65 hover:opacity-90',
};

const stepBadgeClasses: Record<PromptPathNodeStatus, string> = {
    planned: 'bg-gradient-to-br from-fuchsia-500 to-cyan-400 text-slate-950 shadow-lg shadow-fuchsia-950/30',
    active: 'bg-gradient-to-br from-fuchsia-400 to-cyan-300 text-slate-950 shadow-lg shadow-cyan-950/40',
    completed: 'bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-950/30',
    upcoming: 'border border-slate-700 bg-slate-800 text-slate-400',
};

const getPlannedLabel = (index: number, total: number): string => {
    if (total === 1) return 'Etapa única';
    if (index === 0) return 'Início';
    if (index === total - 1) return 'Destino';
    return 'Etapa';
};

export const PromptPathCanvas: React.FC<PromptPathCanvasProps> = ({
    prompts,
    variant = 'compact',
    activePromptId = null,
    completedPromptIds,
    dimAfterActive = false,
    onPromptClick,
    renderActions,
    className = '',
}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [segmentPaths, setSegmentPaths] = useState<string[]>([]);
    const prefersReducedMotion = usePrefersReducedMotion();
    const gradientPrefix = `prompt-path-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const routeGradientId = `${gradientPrefix}-route`;
    const completeGradientId = `${gradientPrefix}-complete`;
    const packetGradientId = `${gradientPrefix}-packet`;
    const promptOrderSignature = prompts.map(prompt => prompt.id).join('|');

    const measureSegments = useCallback(() => {
        const container = containerRef.current;
        const count = promptOrderSignature ? promptOrderSignature.split('|').length : 0;
        if (!container || count < 2) {
            setSegmentPaths(previous => (previous.length === 0 ? previous : []));
            return;
        }

        const containerRect = container.getBoundingClientRect();
        const nodeElements = Array.from(container.querySelectorAll<HTMLElement>('[data-path-node]')).slice(0, count);
        const measuredBoxes = nodeElements.map((element) => {
            const rect = element.getBoundingClientRect();
            if (containerRect.width <= 0 || rect.width <= 0 || rect.height <= 0) return null;
            return {
                left: rect.left - containerRect.left,
                top: rect.top - containerRect.top,
                width: rect.width,
                height: rect.height,
            };
        });

        const boxes = measuredBoxes.every((box): box is LayoutBox => box !== null)
            ? measuredBoxes
            : buildFallbackBoxes(count, containerRect.width);

        const nextPaths = boxes.slice(1).map((box, index) => createConnectorPath(boxes[index], box, index));
        setSegmentPaths(previous => (
            previous.length === nextPaths.length && previous.every((path, index) => path === nextPaths[index])
                ? previous
                : nextPaths
        ));
    }, [promptOrderSignature]);

    useLayoutEffect(() => {
        measureSegments();
        const container = containerRef.current;
        if (!container) return;

        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measureSegments()) : null;
        if (observer) {
            observer.observe(container);
            container.querySelectorAll<HTMLElement>('[data-path-node]').forEach(node => observer.observe(node));
        }
        window.addEventListener('resize', measureSegments);
        const frame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(measureSegments) : null;
        const lateMeasureTimeout = window.setTimeout(measureSegments, 160);

        return () => {
            observer?.disconnect();
            window.removeEventListener('resize', measureSegments);
            if (frame !== null) cancelAnimationFrame(frame);
            window.clearTimeout(lateMeasureTimeout);
        };
    }, [measureSegments, variant]);

    const activeIndex = activePromptId
        ? prompts.findIndex(prompt => prompt.id === activePromptId)
        : -1;

    const getNodeStatus = (prompt: Prompt, index: number): PromptPathNodeStatus => {
        if (completedPromptIds?.has(prompt.id)) return 'completed';
        if (prompt.id === activePromptId) return 'active';
        if (dimAfterActive && activeIndex >= 0 && index > activeIndex) return 'upcoming';
        return 'planned';
    };

    const getSegmentTone = (destinationIndex: number): PromptPathSegmentTone => {
        const destination = prompts[destinationIndex];
        if (!destination) return 'planned';
        if (completedPromptIds?.has(destination.id)) return 'completed';
        if (dimAfterActive && activeIndex >= 0) {
            if (destinationIndex > activeIndex) return 'upcoming';
            if (destinationIndex === activeIndex) return 'active';
        }
        return 'planned';
    };

    if (prompts.length === 0) {
        return (
            <div className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-700/70 bg-slate-950/30 px-6 py-10 text-center text-slate-500 ${className}`}>
                <Route size={28} className="text-purple-400/70" />
                <p className="text-sm">Adicione prompts para começar a desenhar o caminho.</p>
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            role="list"
            aria-label={`Mapa do caminho com ${prompts.length} ${prompts.length === 1 ? 'etapa' : 'etapas'}`}
            className={`relative ${className}`}
        >
            <svg
                aria-hidden="true"
                focusable="false"
                className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible"
            >
                <defs>
                    <linearGradient id={routeGradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#c084fc" />
                        <stop offset="48%" stopColor="#818cf8" />
                        <stop offset="100%" stopColor="#22d3ee" />
                    </linearGradient>
                    <linearGradient id={completeGradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#34d399" />
                        <stop offset="100%" stopColor="#22d3ee" />
                    </linearGradient>
                    <radialGradient id={packetGradientId}>
                        <stop offset="0%" stopColor="#ffffff" />
                        <stop offset="55%" stopColor="#67e8f9" />
                        <stop offset="100%" stopColor="#818cf8" stopOpacity="0.2" />
                    </radialGradient>
                </defs>

                {segmentPaths.map((path, index) => {
                    const destinationIndex = index + 1;
                    const tone = getSegmentTone(destinationIndex);
                    if (tone === 'upcoming') {
                        return (
                            <path
                                key={`${tone}-${prompts[index]?.id}-${prompts[destinationIndex]?.id}-${destinationIndex}`}
                                d={path}
                                pathLength={100}
                                className="prompt-path-track"
                            />
                        );
                    }

                    const stroke = `url(#${tone === 'completed' ? completeGradientId : routeGradientId})`;
                    const segmentDelay = `${Math.min(index * 0.14, 0.85)}s`;
                    return (
                        <g
                            key={`${tone}-${prompts[index]?.id}-${prompts[destinationIndex]?.id}-${destinationIndex}`}
                            className={`prompt-path-segment prompt-path-segment--${tone}`}
                        >
                            <path d={path} pathLength={100} className="prompt-path-track" />
                            <path
                                d={path}
                                pathLength={100}
                                className="prompt-path-line"
                                stroke={stroke}
                                style={{ animationDelay: segmentDelay }}
                            />
                            {!prefersReducedMotion && (
                                <>
                                    <path
                                        d={path}
                                        pathLength={100}
                                        className="prompt-path-flow"
                                        stroke={stroke}
                                        style={{ animationDelay: `${0.55 + index * 0.12}s` }}
                                    />
                                    <circle r={tone === 'active' ? 4.2 : 3.2} fill={`url(#${packetGradientId})`} className="prompt-path-packet">
                                        <animateMotion
                                            dur={tone === 'active' ? '2.1s' : '3.1s'}
                                            begin={`${0.55 + index * 0.16}s`}
                                            repeatCount="indefinite"
                                            path={path}
                                        />
                                    </circle>
                                </>
                            )}
                        </g>
                    );
                })}
            </svg>

            <div className="relative z-10 flex flex-col gap-12 md:gap-14">
                {prompts.map((prompt, index) => {
                    const status = getNodeStatus(prompt, index);
                    const isLast = index === prompts.length - 1;
                    const statusLabel = status === 'completed'
                        ? 'Concluído'
                        : status === 'active'
                            ? 'Agora'
                            : status === 'upcoming'
                                ? 'Pendente'
                                : getPlannedLabel(index, prompts.length);
                    const statusPillClasses = status === 'completed'
                        ? 'border-emerald-400/25 bg-emerald-500/15 text-emerald-300'
                        : status === 'active'
                            ? 'border-cyan-400/30 bg-cyan-500/15 text-cyan-200'
                            : status === 'upcoming'
                                ? 'border-slate-700/70 bg-slate-800/70 text-slate-400'
                                : index === 0 || isLast
                                    ? 'border-purple-400/25 bg-purple-500/12 text-purple-200'
                                    : 'border-slate-700/70 bg-slate-800/70 text-slate-400';
                    const isClickable = Boolean(onPromptClick) && !renderActions;
                    const nodeClasses = `prompt-path-node ${nodeShellClasses[status]} ${isClickable ? 'prompt-path-node--interactive w-full cursor-pointer text-left' : ''} rounded-[22px] border backdrop-blur-xl`;
                    const nodeContent = (
                        <>
                            <div className="flex items-center justify-between gap-3">
                                <span
                                    data-force-color="true"
                                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xs font-black tabular-nums ${stepBadgeClasses[status]}`}
                                >
                                    {String(index + 1).padStart(2, '0')}
                                </span>
                                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${statusPillClasses}`}>
                                    {status === 'completed' && <Check size={11} strokeWidth={3} />}
                                    {status === 'active' && (
                                        <span data-force-color="true" className="prompt-path-pulse h-1.5 w-1.5 rounded-full bg-cyan-300" />
                                    )}
                                    {statusLabel}
                                </span>
                            </div>

                            <h4 className={`mt-4 font-bold leading-snug text-white ${variant === 'full' ? 'text-base sm:text-lg' : 'text-sm sm:text-[15px]'}`}>
                                {prompt.title}
                            </h4>

                            {variant === 'full' && (
                                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                                    {summarizePromptText(prompt.content, 170)}
                                </p>
                            )}

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/40 pt-3 text-[11px] font-medium text-slate-500">
                                <span className="tabular-nums">
                                    Etapa {index + 1} de {prompts.length}
                                </span>
                                {renderActions ? (
                                    <div className="flex flex-wrap items-center gap-1.5" onClick={event => event.stopPropagation()}>
                                        {renderActions(prompt, index)}
                                    </div>
                                ) : isClickable ? (
                                    <span className="text-[10px] uppercase tracking-[0.12em] text-slate-500">
                                        Focar etapa
                                    </span>
                                ) : null}
                            </div>
                        </>
                    );

                    return (
                        <div
                            key={prompt.id}
                            role="listitem"
                            className={`prompt-path-step w-full md:w-[58%] ${index % 2 === 0 ? 'md:self-start' : 'md:self-end'}`}
                            style={{ animationDelay: `${Math.min(index * 0.07, 0.4)}s` }}
                        >
                            {isClickable ? (
                                <button
                                    type="button"
                                    data-path-node
                                    data-status={status}
                                    data-current={prompt.id === activePromptId ? 'true' : undefined}
                                    aria-label={`Etapa ${index + 1}: ${prompt.title}${status === 'completed' ? ' (concluída)' : ''}`}
                                    onClick={() => onPromptClick?.(prompt, index)}
                                    className={`${nodeClasses} ${variant === 'full' ? 'p-4 sm:p-5' : 'p-4'}`}
                                >
                                    {nodeContent}
                                </button>
                            ) : (
                                <div
                                    data-path-node
                                    data-status={status}
                                    data-current={prompt.id === activePromptId ? 'true' : undefined}
                                    className={`${nodeClasses} ${variant === 'full' ? 'p-4 sm:p-5' : 'p-4'}`}
                                >
                                    {nodeContent}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default PromptPathCanvas;
