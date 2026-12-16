import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Prompt, PromptCategory, PromptPath } from '../../../types';
import { PromptPathBuilderModal } from '../../../components/prompts/PromptPathBuilderModal';

const categories: PromptCategory[] = [
    { id: 'codigo', name: 'Código', color: 'emerald', icon: 'code', order: 0 },
    { id: 'escrita', name: 'Escrita', color: 'blue', icon: 'writing', order: 1 },
];

const prompts: Prompt[] = [
    { id: 'p1', title: 'Briefing', content: 'Entender o problema antes de escrever código.', category: 'codigo', images: [], copyCount: 0, isFavorite: false, order: 0, createdAt: 1, updatedAt: 1 },
    { id: 'p2', title: 'Rascunho', content: 'Esboçar uma primeira solução.', category: 'codigo', images: [], copyCount: 0, isFavorite: false, order: 1, createdAt: 1, updatedAt: 1 },
    { id: 'p3', title: 'Revisão', content: 'Revisar a solução com olhar crítico.', category: 'codigo', images: [], copyCount: 0, isFavorite: false, order: 2, createdAt: 1, updatedAt: 1 },
    { id: 'p4', title: 'Publicação', content: 'Preparar o texto final para publicar.', category: 'escrita', images: [], copyCount: 0, isFavorite: false, order: 0, createdAt: 1, updatedAt: 1 },
];

const existingPath: PromptPath = {
    id: 'path-1',
    name: 'Rota existente',
    description: 'Descrição existente',
    categoryId: 'codigo',
    promptIds: ['p2', 'p1'],
    createdAt: 10,
    updatedAt: 20,
};

const stepTitles = () => screen.queryAllByRole('listitem').map(item => (
    within(item).getByRole('heading', { level: 4 }).textContent
));

describe('PromptPathBuilderModal', () => {
    it('creates a path by adding, reordering and removing prompts from the chosen folder', () => {
        const onSave = vi.fn();
        render(
            <PromptPathBuilderModal
                path={null}
                prompts={prompts}
                categories={categories}
                defaultCategoryId="codigo"
                onClose={vi.fn()}
                onSave={onSave}
            />
        );

        expect(screen.getByRole('dialog', { name: 'Criar novo caminho' })).toBeInTheDocument();
        expect(screen.getByLabelText('Pasta')).toHaveValue('codigo');
        expect(screen.getByRole('button', { name: /Salvar caminho/ })).toBeDisabled();
        expect(screen.queryByRole('button', { name: 'Adicionar Publicação ao caminho' })).not.toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Nome do caminho'), { target: { value: '  Da ideia ao app  ' } });
        fireEvent.change(screen.getByLabelText(/Intenção do caminho/), { target: { value: '  Plano completo  ' } });

        fireEvent.click(screen.getByRole('button', { name: 'Adicionar Rascunho ao caminho' }));
        expect(screen.getByRole('button', { name: 'Rascunho já está no caminho' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Adicionar Revisão ao caminho' }));
        fireEvent.click(screen.getByRole('button', { name: 'Adicionar Briefing ao caminho' }));

        expect(stepTitles()).toEqual(['Rascunho', 'Revisão', 'Briefing']);
        expect(document.querySelectorAll('.prompt-path-segment')).toHaveLength(2);

        fireEvent.click(screen.getByRole('button', { name: 'Mover Briefing para cima' }));
        expect(stepTitles()).toEqual(['Rascunho', 'Briefing', 'Revisão']);
        fireEvent.click(screen.getByRole('button', { name: 'Mover Briefing para cima' }));
        expect(stepTitles()).toEqual(['Briefing', 'Rascunho', 'Revisão']);

        fireEvent.click(screen.getByRole('button', { name: 'Remover Rascunho do caminho' }));
        expect(stepTitles()).toEqual(['Briefing', 'Revisão']);
        expect(document.querySelectorAll('.prompt-path-segment')).toHaveLength(1);

        const saveButton = screen.getByRole('button', { name: /Salvar caminho/ });
        expect(saveButton).toBeEnabled();
        fireEvent.click(saveButton);

        expect(onSave).toHaveBeenCalledWith({
            name: 'Da ideia ao app',
            description: 'Plano completo',
            categoryId: 'codigo',
            promptIds: ['p1', 'p3'],
        });
    });

    it('locks the folder after adding steps and lets clearing unlock it', () => {
        const onSave = vi.fn();
        render(
            <PromptPathBuilderModal
                path={null}
                prompts={prompts}
                categories={categories}
                onClose={vi.fn()}
                onSave={onSave}
            />
        );

        const folderSelect = screen.getByLabelText('Pasta') as HTMLSelectElement;
        expect(folderSelect).toHaveValue('codigo');
        fireEvent.click(screen.getByRole('button', { name: 'Adicionar Briefing ao caminho' }));
        expect(folderSelect).toBeDisabled();

        fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
        expect(folderSelect).toBeEnabled();

        fireEvent.change(folderSelect, { target: { value: 'escrita' } });
        expect(screen.queryByRole('button', { name: 'Adicionar Briefing ao caminho' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Adicionar Publicação ao caminho' })).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Nome do caminho'), { target: { value: 'Publicar artigo' } });
        fireEvent.click(screen.getByRole('button', { name: 'Adicionar Publicação ao caminho' }));
        fireEvent.click(screen.getByRole('button', { name: /Salvar caminho/ }));

        expect(onSave).toHaveBeenCalledWith({
            name: 'Publicar artigo',
            categoryId: 'escrita',
            promptIds: ['p4'],
        });
    });

    it('edits an existing path with its ordered steps and locked folder', () => {
        const onSave = vi.fn();
        render(
            <PromptPathBuilderModal
                path={existingPath}
                prompts={prompts}
                categories={categories}
                onClose={vi.fn()}
                onSave={onSave}
            />
        );

        expect(screen.getByRole('dialog', { name: 'Editar caminho' })).toBeInTheDocument();
        expect(screen.getByLabelText('Nome do caminho')).toHaveValue('Rota existente');
        expect(screen.getByLabelText(/Intenção do caminho/)).toHaveValue('Descrição existente');
        expect(screen.getByLabelText('Pasta')).toHaveValue('codigo');
        expect(screen.getByLabelText('Pasta')).toBeDisabled();
        expect(stepTitles()).toEqual(['Rascunho', 'Briefing']);

        fireEvent.click(screen.getByRole('button', { name: 'Mover Briefing para cima' }));
        expect(stepTitles()).toEqual(['Briefing', 'Rascunho']);
        fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

        expect(onSave).toHaveBeenCalledWith({
            name: 'Rota existente',
            description: 'Descrição existente',
            categoryId: 'codigo',
            promptIds: ['p1', 'p2'],
        });
    });

    it('asks before discarding unsaved changes', () => {
        const onClose = vi.fn();
        render(
            <PromptPathBuilderModal
                path={null}
                prompts={prompts}
                categories={categories}
                defaultCategoryId="codigo"
                onClose={onClose}
                onSave={vi.fn()}
            />
        );

        fireEvent.change(screen.getByLabelText('Nome do caminho'), { target: { value: 'Sem salvar' } });
        fireEvent.click(screen.getByRole('button', { name: 'Fechar construtor de caminho' }));
        expect(screen.getByText('Alterações não salvas')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Descartar alterações/ }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
