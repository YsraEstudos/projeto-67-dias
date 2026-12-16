import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../stores/firestoreSync', () => ({
    writeToFirestore: vi.fn(),
    subscribeToDocument: vi.fn(() => vi.fn()),
    getCurrentUserId: vi.fn(() => 'test-user'),
}));

import PromptsTab from '../../../components/prompts/PromptsTab';
import { usePromptsStore } from '../../../stores/promptsStore';
import type { Prompt, PromptCategory, PromptPath } from '../../../types';

const categories: PromptCategory[] = [
    { id: 'codigo', name: 'Código', color: 'emerald', icon: 'code', order: 0 },
    { id: 'escrita', name: 'Escrita', color: 'blue', icon: 'writing', order: 1 },
];

const makePrompt = (id: string, title: string, category: string, order: number): Prompt => ({
    id,
    title,
    content: `Conteúdo de ${title}`,
    category,
    images: [],
    copyCount: 0,
    isFavorite: false,
    order,
    createdAt: 1,
    updatedAt: 1,
});

const prompts: Prompt[] = [
    makePrompt('p1', 'Briefing', 'codigo', 0),
    makePrompt('p2', 'Rascunho', 'codigo', 1),
    makePrompt('p3', 'Revisão', 'codigo', 2),
    makePrompt('p4', 'Publicação', 'escrita', 0),
    makePrompt('p5', 'Aprovação', 'escrita', 1),
];

const codePath: PromptPath = {
    id: 'path-code',
    name: 'Caminho de código',
    description: 'Do problema à revisão',
    categoryId: 'codigo',
    promptIds: ['p1', 'p2'],
    createdAt: 100,
    updatedAt: 200,
};

const writingPath: PromptPath = {
    id: 'path-writing',
    name: 'Caminho de escrita',
    categoryId: 'escrita',
    promptIds: ['p4'],
    createdAt: 150,
    updatedAt: 250,
};

const seed = (paths: PromptPath[] = [codePath, writingPath]) => {
    usePromptsStore.getState()._hydrateFromFirestore({ prompts, categories, paths });
};

describe('PromptsTab prompt paths', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        usePromptsStore.getState()._reset();
        seed();
    });

    it('shows paths across folders and filters them when a folder is selected', () => {
        render(<PromptsTab />);

        expect(screen.getByText('Caminhos')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Caminho de código' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Caminho de escrita' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /^Código$/ }));
        expect(screen.getByRole('heading', { name: 'Caminho de código' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Caminho de escrita' })).not.toBeInTheDocument();
        expect(screen.getByText('Prompts em Código')).toBeInTheDocument();
    }, 15000);

    it('creates a path inside the selected folder and shows it in the path section', () => {
        seed([]);
        render(<PromptsTab />);

        fireEvent.click(screen.getByRole('button', { name: /^Escrita$/ }));
        expect(screen.getByRole('heading', { name: 'Nenhum caminho em Escrita ainda.' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Criar meu primeiro caminho/ }));
        const dialog = screen.getByRole('dialog', { name: 'Criar novo caminho' });
        expect(within(dialog).getByLabelText('Pasta')).toHaveValue('escrita');

        fireEvent.change(within(dialog).getByLabelText('Nome do caminho'), { target: { value: 'Do rascunho à publicação' } });
        fireEvent.click(within(dialog).getByRole('button', { name: 'Adicionar Aprovação ao caminho' }));
        fireEvent.click(within(dialog).getByRole('button', { name: 'Adicionar Publicação ao caminho' }));
        fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar caminho' }));

        expect(screen.queryByRole('dialog', { name: 'Criar novo caminho' })).not.toBeInTheDocument();
        const savedPath = usePromptsStore.getState().paths.find(path => path.name === 'Do rascunho à publicação');
        expect(savedPath).toMatchObject({ categoryId: 'escrita', promptIds: ['p5', 'p4'] });
        expect(screen.getByRole('heading', { name: 'Do rascunho à publicação' })).toBeInTheDocument();
    }, 15000);

    it('edits a saved path and persists the new step order', () => {
        render(<PromptsTab />);

        fireEvent.click(screen.getByRole('button', { name: 'Editar caminho Caminho de código' }));
        const dialog = screen.getByRole('dialog', { name: 'Editar caminho' });

        fireEvent.click(within(dialog).getByRole('button', { name: 'Mover Rascunho para cima' }));
        fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }));

        expect(screen.queryByRole('dialog', { name: 'Editar caminho' })).not.toBeInTheDocument();
        expect(usePromptsStore.getState().paths.find(path => path.id === 'path-code')?.promptIds).toEqual(['p2', 'p1']);
    }, 15000);

    it('opens the path runner, copies the current prompt and tracks progress', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: { writeText },
        });

        render(<PromptsTab />);
        fireEvent.click(screen.getByRole('button', { name: 'Percorrer caminho Caminho de código' }));

        const dialog = screen.getByRole('dialog', { name: 'Caminho de código' });
        expect(within(dialog).getByRole('progressbar', { name: 'Progresso do caminho' })).toHaveAttribute('aria-valuenow', '0');

        fireEvent.click(within(dialog).getByRole('button', { name: /Copiar prompt/ }));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith('Conteúdo de Briefing'));
        await waitFor(() => expect(usePromptsStore.getState().prompts.find(prompt => prompt.id === 'p1')?.copyCount).toBe(1));
        expect(await within(dialog).findByRole('button', { name: /Copiado!/ })).toBeInTheDocument();

        fireEvent.click(within(dialog).getByRole('button', { name: 'Concluir e avançar' }));
        expect(within(dialog).getByRole('progressbar', { name: 'Progresso do caminho' })).toHaveAttribute('aria-valuenow', '50');

        fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar percurso do caminho' }));
        expect(screen.queryByRole('dialog', { name: 'Caminho de código' })).not.toBeInTheDocument();
    }, 15000);

    it('deletes only the path and keeps its prompts in the folder', () => {
        vi.spyOn(window, 'confirm').mockReturnValue(true);
        render(<PromptsTab />);

        fireEvent.click(screen.getByRole('button', { name: /^Código$/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Excluir caminho Caminho de código' }));

        expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('Os prompts da pasta serão mantidos.'));
        expect(usePromptsStore.getState().paths.map(path => path.id)).toEqual(['path-writing']);
        expect(usePromptsStore.getState().prompts).toHaveLength(prompts.length);
        expect(screen.getByRole('heading', { name: 'Nenhum caminho em Código ainda.' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Briefing' })).toBeInTheDocument();
    }, 15000);
});
