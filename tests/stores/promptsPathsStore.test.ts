import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Prompt, PromptCategory, PromptPath } from '../../types';

const { writeToFirestoreMock } = vi.hoisted(() => ({
    writeToFirestoreMock: vi.fn(),
}));

vi.mock('../../stores/firestoreSync', () => ({
    writeToFirestore: writeToFirestoreMock,
}));

import { usePromptsStore } from '../../stores/promptsStore';

const categories: PromptCategory[] = [
    { id: 'codigo', name: 'Código', color: 'emerald', icon: 'code', order: 0 },
    { id: 'escrita', name: 'Escrita', color: 'blue', icon: 'writing', order: 1 },
];

const makePrompt = (id: string, category: string, order: number): Prompt => ({
    id,
    title: `Prompt ${id}`,
    content: `Conteúdo ${id}`,
    category,
    images: [],
    copyCount: 0,
    isFavorite: false,
    order,
    createdAt: 1,
    updatedAt: 1,
});

const prompts: Prompt[] = [
    makePrompt('p1', 'codigo', 0),
    makePrompt('p2', 'codigo', 1),
    makePrompt('p3', 'codigo', 2),
    makePrompt('p4', 'escrita', 0),
];

const makePath = (overrides: Partial<PromptPath> = {}): PromptPath => ({
    id: 'path-1',
    name: 'Fluxo',
    categoryId: 'codigo',
    promptIds: ['p1', 'p2'],
    createdAt: 100,
    updatedAt: 100,
    ...overrides,
});

const seed = (paths: PromptPath[] = []) => {
    usePromptsStore.getState()._hydrateFromFirestore({ prompts, categories, paths });
    vi.clearAllMocks();
};

describe('promptsStore paths', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.clearAllMocks();
        usePromptsStore.getState()._reset();
        seed();
    });

    it('adds a normalized path, deduplicates steps and syncs prompts/categories/paths', () => {
        const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(5000);

        usePromptsStore.getState().addPath(makePath({
            name: '  Da ideia ao app  ',
            description: '  Uma intenção  ',
            promptIds: ['p2', 'p1', 'p2'],
            createdAt: 1234,
            updatedAt: 0,
        }));

        const savedPaths = usePromptsStore.getState().paths;
        expect(savedPaths).toEqual([{
            id: 'path-1',
            name: 'Da ideia ao app',
            description: 'Uma intenção',
            categoryId: 'codigo',
            promptIds: ['p2', 'p1'],
            createdAt: 1234,
            updatedAt: 5000,
        }]);
        expect(writeToFirestoreMock).toHaveBeenCalledWith('p67_prompts_store', {
            prompts,
            categories,
            paths: savedPaths,
        }, 15000);
        nowSpy.mockRestore();
    });

    it('rejects paths with an invalid folder, empty name or prompts from another folder', () => {
        usePromptsStore.getState().addPath(makePath({ name: '   ' }));
        usePromptsStore.getState().addPath(makePath({ categoryId: 'sumiu' }));
        usePromptsStore.getState().addPath(makePath({ promptIds: ['p4'] }));
        usePromptsStore.getState().addPath(makePath({ promptIds: ['inexistente'] }));

        expect(usePromptsStore.getState().paths).toEqual([]);
        expect(writeToFirestoreMock).not.toHaveBeenCalled();
    });

    it('updates order, name, description and removes invalid steps from a path', () => {
        seed([makePath()]);
        vi.clearAllMocks();
        const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(7000);

        usePromptsStore.getState().updatePath('path-1', {
            name: '  Nova rota  ',
            description: '  Descrição nova  ',
            promptIds: ['p3', 'p4', 'p1', 'p3'],
        });

        expect(usePromptsStore.getState().paths).toEqual([{
            ...makePath(),
            name: 'Nova rota',
            description: 'Descrição nova',
            promptIds: ['p3', 'p1'],
            updatedAt: 7000,
        }]);
        expect(writeToFirestoreMock).toHaveBeenCalledTimes(1);
        nowSpy.mockRestore();
    });

    it('ignores updates that would leave a path without valid steps', () => {
        seed([makePath()]);
        vi.clearAllMocks();

        usePromptsStore.getState().updatePath('path-1', { promptIds: ['p4'] });

        expect(usePromptsStore.getState().paths).toEqual([makePath()]);
        expect(writeToFirestoreMock).not.toHaveBeenCalled();
    });

    it('deletes a path without touching prompts', () => {
        seed([makePath()]);

        usePromptsStore.getState().deletePath('path-1');

        expect(usePromptsStore.getState().paths).toEqual([]);
        expect(usePromptsStore.getState().prompts).toEqual(prompts);
        expect(writeToFirestoreMock).toHaveBeenCalledTimes(1);
    });

    it('removes deleted prompts from paths and deletes paths that become empty', () => {
        seed([
            makePath({ id: 'flow', promptIds: ['p1', 'p2', 'p3'] }),
            makePath({ id: 'single', promptIds: ['p3'] }),
        ]);

        usePromptsStore.getState().deletePrompt('p3');

        expect(usePromptsStore.getState().paths.map(path => ({ id: path.id, promptIds: path.promptIds }))).toEqual([
            { id: 'flow', promptIds: ['p1', 'p2'] },
        ]);

        usePromptsStore.getState().deletePrompt('p1');
        usePromptsStore.getState().deletePrompt('p2');
        expect(usePromptsStore.getState().paths).toEqual([]);
    });

    it('removes a prompt from paths when the prompt moves to another folder', () => {
        seed([
            makePath({ id: 'mixed', promptIds: ['p1', 'p2'] }),
            makePath({ id: 'only-p1', promptIds: ['p1'] }),
        ]);

        usePromptsStore.getState().updatePrompt('p1', { title: 'Só renomeando' });
        expect(usePromptsStore.getState().paths.map(path => path.promptIds)).toEqual([['p1', 'p2'], ['p1']]);

        usePromptsStore.getState().updatePrompt('p1', { category: 'escrita' });

        expect(usePromptsStore.getState().prompts.find(prompt => prompt.id === 'p1')?.category).toBe('escrita');
        expect(usePromptsStore.getState().paths.map(path => ({ id: path.id, promptIds: path.promptIds }))).toEqual([
            { id: 'mixed', promptIds: ['p2'] },
        ]);
    });

    it('deletes paths from a deleted folder while keeping paths from other folders', () => {
        seed([
            makePath({ id: 'code-path', categoryId: 'codigo', promptIds: ['p1'] }),
            makePath({ id: 'writing-path', categoryId: 'escrita', promptIds: ['p4'] }),
        ]);

        usePromptsStore.getState().deleteCategory('codigo');

        expect(usePromptsStore.getState().paths.map(path => path.id)).toEqual(['writing-path']);
    });

    it('sanitizes hydrated paths, keeping valid steps from partially stale paths', () => {
        usePromptsStore.getState()._hydrateFromFirestore({
            prompts,
            categories,
            paths: [
                makePath({ id: 'valid', promptIds: ['p2', 'p1'] }),
                makePath({ id: 'partially-stale', promptIds: ['p1', 'p4'] }),
                makePath({ id: 'only-foreign', promptIds: ['p4'] }),
            ],
        });
        expect(usePromptsStore.getState().paths.map(path => ({ id: path.id, promptIds: path.promptIds }))).toEqual([
            { id: 'valid', promptIds: ['p2', 'p1'] },
            { id: 'partially-stale', promptIds: ['p1'] },
        ]);

        usePromptsStore.getState()._hydrateFromFirestore({ prompts, categories, paths: [] });
        expect(usePromptsStore.getState().paths).toEqual([]);
    });

    it('hydrates legacy documents without paths as an empty list', () => {
        usePromptsStore.getState()._reset();
        usePromptsStore.getState()._hydrateFromFirestore({ prompts, categories });
        expect(usePromptsStore.getState().paths).toEqual([]);
    });
});
