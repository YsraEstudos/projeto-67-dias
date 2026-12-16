import { describe, expect, it } from 'vitest';
import { Prompt, PromptCategory, PromptPath } from '../../types';
import {
    dedupePromptIds,
    detachPromptFromPathsOutsideCategory,
    removePromptsFromPaths,
    sanitizePromptPaths,
    summarizePromptText,
} from '../../utils/promptPaths';

const categories: PromptCategory[] = [
    { id: 'codigo', name: 'Código', color: 'emerald', icon: 'code', order: 0 },
    { id: 'escrita', name: 'Escrita', color: 'blue', icon: 'writing', order: 1 },
];

const prompts: Prompt[] = [
    { id: 'p1', title: 'Briefing', content: 'Conteúdo', category: 'codigo', images: [], copyCount: 0, isFavorite: false, order: 0, createdAt: 1, updatedAt: 1 },
    { id: 'p2', title: 'Rascunho', content: 'Conteúdo', category: 'codigo', images: [], copyCount: 0, isFavorite: false, order: 1, createdAt: 1, updatedAt: 1 },
    { id: 'p3', title: 'Revisão', content: 'Conteúdo', category: 'codigo', images: [], copyCount: 0, isFavorite: false, order: 2, createdAt: 1, updatedAt: 1 },
    { id: 'p4', title: 'Publicação', content: 'Conteúdo', category: 'escrita', images: [], copyCount: 0, isFavorite: false, order: 0, createdAt: 1, updatedAt: 1 },
];

const makePath = (overrides: Partial<PromptPath> = {}): PromptPath => ({
    id: 'path-1',
    name: 'Fluxo de conteúdo',
    categoryId: 'codigo',
    promptIds: ['p1', 'p2'],
    createdAt: 100,
    updatedAt: 100,
    ...overrides,
});

describe('promptPaths helpers', () => {
    it('deduplicates prompt ids while preserving the first occurrence order', () => {
        expect(dedupePromptIds(['p2', 'p1', 'p2', '', 'p3', 'p1'])).toEqual(['p2', 'p1', 'p3']);
    });

    it('summarizes markdown content into a compact preview', () => {
        const content = '# Título\n\n```ts\nconst segredo = 1;\n```\n\n**Resumo** com [link](https://example.com) e detalhes suficientes.';
        expect(summarizePromptText(content)).toBe('Título Resumo com link e detalhes suficientes.');
    });

    it('truncates long summaries and handles content without text', () => {
        const longSummary = summarizePromptText('a'.repeat(20), 10);
        expect(longSummary).toBe(`${'a'.repeat(10)}…`);
        expect(summarizePromptText('```\ncode only\n```')).toBe('Sem conteúdo textual.');
    });

    it('removes deleted prompts from paths and drops paths left without steps', () => {
        const flow = makePath({ id: 'flow', promptIds: ['p1', 'p2', 'p3'] });
        const single = makePath({ id: 'single', promptIds: ['p3'] });

        expect(removePromptsFromPaths([flow, single], ['p2', 'p3'])).toEqual([
            { ...flow, promptIds: ['p1'] },
        ]);
    });

    it('returns the same reference when no path references the removed prompts', () => {
        const paths = [makePath()];
        expect(removePromptsFromPaths(paths, ['p3'])).toBe(paths);
    });

    it('detaches a moved prompt only from paths outside its new folder', () => {
        const codePath = makePath({ id: 'code', categoryId: 'codigo', promptIds: ['p1', 'p2'] });
        const writingPath = makePath({ id: 'writing', categoryId: 'escrita', promptIds: ['p4'] });

        const next = detachPromptFromPathsOutsideCategory([codePath, writingPath], 'p1', 'escrita');
        expect(next).toEqual([{ ...codePath, promptIds: ['p2'] }, writingPath]);
    });

    it('sanitizes hydrated paths against existing folders and prompts', () => {
        const rawPaths = [
            {
                id: 'valid',
                name: '  Caminho válido  ',
                description: '  Intenção  ',
                categoryId: 'codigo',
                promptIds: ['p2', 'p4', 'p1', 'p2', 'inexistente'],
                createdAt: 10,
                updatedAt: 20,
            },
            { id: 'valid', name: 'Primeiro com este id', categoryId: 'codigo', promptIds: ['p3'] },
            { id: 'valid', name: 'Duplicado', categoryId: 'codigo', promptIds: ['p3'] },
            { id: 'no-valid-steps', name: 'Só de outra pasta', categoryId: 'codigo', promptIds: ['p4'] },
            { id: 'missing-folder', name: 'Sem pasta', categoryId: 'sumiu', promptIds: ['p1'] },
            { id: 'missing-name', name: '   ', categoryId: 'codigo', promptIds: ['p1'] },
            null,
            { id: 'legacy-timestamps', name: 'Sem datas', categoryId: 'escrita', promptIds: ['p4'] },
        ];

        expect(sanitizePromptPaths(rawPaths, prompts, categories)).toEqual([
            {
                id: 'valid',
                name: 'Caminho válido',
                description: 'Intenção',
                categoryId: 'codigo',
                promptIds: ['p2', 'p1'],
                createdAt: 10,
                updatedAt: 20,
            },
            {
                id: 'legacy-timestamps',
                name: 'Sem datas',
                categoryId: 'escrita',
                promptIds: ['p4'],
                createdAt: 0,
                updatedAt: 0,
            },
        ]);
    });

    it('returns an empty list for missing or malformed persisted paths', () => {
        expect(sanitizePromptPaths(undefined, prompts, categories)).toEqual([]);
        expect(sanitizePromptPaths({ paths: [] }, prompts, categories)).toEqual([]);
    });
});
