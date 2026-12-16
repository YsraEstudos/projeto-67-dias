import { Prompt, PromptCategory, PromptPath } from '../types';

export const PROMPT_PATH_NAME_MAX_LENGTH = 80;
export const PROMPT_PATH_DESCRIPTION_MAX_LENGTH = 180;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteTimestamp = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value);

/** Remove ids vazios e repetidos preservando a primeira ocorrência (a ordem importa). */
export const dedupePromptIds = (promptIds: readonly string[]): string[] => {
    const seen = new Set<string>();
    const result: string[] = [];

    for (const id of promptIds) {
        if (typeof id !== 'string' || !id || seen.has(id)) continue;
        seen.add(id);
        result.push(id);
    }

    return result;
};

/** Versão curta e legível do conteúdo markdown para os cartões de etapa. */
export const summarizePromptText = (content: string, maxLength = 140): string => {
    const plain = content
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/[#>*_`~]+/g, ' ')
        .replace(/^\s*[-+]\s+/gm, '')
        .replace(/\s+/g, ' ')
        .trim();

    if (!plain) return 'Sem conteúdo textual.';
    if (plain.length <= maxLength) return plain;
    return `${plain.slice(0, maxLength).trimEnd()}…`;
};

/**
 * Remove referências a prompts excluídos de todos os caminhos.
 * Caminhos que ficam sem etapas são removidos para não deixar rotas vazias.
 */
export const removePromptsFromPaths = (paths: PromptPath[], promptIds: readonly string[]): PromptPath[] => {
    const removedIds = new Set(promptIds);
    let changed = false;

    const nextPaths = paths.flatMap((path) => {
        const nextPromptIds = path.promptIds.filter(id => !removedIds.has(id));
        if (nextPromptIds.length === path.promptIds.length) return [path];

        changed = true;
        if (nextPromptIds.length === 0) return [];
        return [{ ...path, promptIds: nextPromptIds }];
    });

    return changed ? nextPaths : paths;
};

/**
 * Mantém a invariante de que um caminho só contém prompts da própria pasta.
 * Usado quando um prompt muda de pasta.
 */
export const detachPromptFromPathsOutsideCategory = (
    paths: PromptPath[],
    promptId: string,
    targetCategoryId: string,
): PromptPath[] => {
    const affectedPaths = paths.filter(
        path => path.categoryId !== targetCategoryId && path.promptIds.includes(promptId)
    );
    if (affectedPaths.length === 0) return paths;
    return removePromptsFromPaths(paths, [promptId]);
};

/**
 * Valida e normaliza caminhos vindos de hidratação/importação.
 * Garante ids únicos, pasta existente, etapas existentes e pertencentes à pasta.
 */
export const sanitizePromptPaths = (
    rawPaths: unknown,
    prompts: readonly Prompt[],
    categories: readonly PromptCategory[],
): PromptPath[] => {
    if (!Array.isArray(rawPaths)) return [];

    const promptCategoryById = new Map(prompts.map(prompt => [prompt.id, prompt.category]));
    const validCategoryIds = new Set(categories.map(category => category.id));
    const seenPathIds = new Set<string>();
    const paths: PromptPath[] = [];

    for (const rawPath of rawPaths) {
        if (!isRecord(rawPath)) continue;

        const id = typeof rawPath.id === 'string' ? rawPath.id.trim() : '';
        const name = typeof rawPath.name === 'string' ? rawPath.name.trim() : '';
        const categoryId = typeof rawPath.categoryId === 'string' ? rawPath.categoryId : '';
        if (!id || !name || !validCategoryIds.has(categoryId) || seenPathIds.has(id)) continue;

        const rawPromptIds = Array.isArray(rawPath.promptIds)
            ? rawPath.promptIds.filter((value): value is string => typeof value === 'string')
            : [];
        const promptIds = dedupePromptIds(rawPromptIds).filter(
            promptId => promptCategoryById.get(promptId) === categoryId
        );
        if (promptIds.length === 0) continue;

        const createdAt = isFiniteTimestamp(rawPath.createdAt) ? rawPath.createdAt : 0;
        const updatedAt = isFiniteTimestamp(rawPath.updatedAt) ? rawPath.updatedAt : createdAt;
        const description = typeof rawPath.description === 'string' ? rawPath.description.trim() : '';

        seenPathIds.add(id);
        paths.push({
            id,
            name,
            ...(description ? { description } : {}),
            categoryId,
            promptIds,
            createdAt,
            updatedAt,
        });
    }

    return paths;
};
