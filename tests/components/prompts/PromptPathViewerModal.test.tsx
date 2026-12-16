import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Prompt, PromptCategory, PromptPath } from '../../../types';
import { PromptPathViewerModal } from '../../../components/prompts/PromptPathViewerModal';

const category: PromptCategory = { id: 'codigo', name: 'Código', color: 'emerald', icon: 'code', order: 0 };

const prompts: Prompt[] = [
    { id: 'p1', title: 'Briefing', content: 'Entender o problema antes de escrever código.', category: 'codigo', images: [], copyCount: 0, isFavorite: false, order: 0, createdAt: 1, updatedAt: 1 },
    { id: 'p2', title: 'Rascunho', content: 'Esboçar uma primeira solução.', category: 'codigo', images: [], copyCount: 0, isFavorite: false, order: 1, createdAt: 1, updatedAt: 1 },
    { id: 'p3', title: 'Revisão', content: 'Revisar a solução com olhar crítico.', category: 'codigo', images: [], copyCount: 0, isFavorite: false, order: 2, createdAt: 1, updatedAt: 1 },
];

const path: PromptPath = {
    id: 'path-1',
    name: 'Rota de conteúdo',
    description: 'Do briefing à revisão',
    categoryId: 'codigo',
    promptIds: ['p1', 'p2', 'p3'],
    createdAt: 10,
    updatedAt: 20,
};

const getProgress = () => screen.getByRole('progressbar', { name: 'Progresso do caminho' });
const getActiveNode = () => document.querySelector<HTMLElement>('[data-path-node][data-status="active"]');

const renderViewer = (overrides: Partial<React.ComponentProps<typeof PromptPathViewerModal>> = {}) => {
    const props: React.ComponentProps<typeof PromptPathViewerModal> = {
        path,
        prompts,
        category,
        copiedPromptId: null,
        onCopyPrompt: vi.fn(),
        onEdit: vi.fn(),
        onClose: vi.fn(),
        ...overrides,
    };
    return { ...render(<PromptPathViewerModal {...props} />), props };
};

describe('PromptPathViewerModal', () => {
    it('walks through the path, copies the current prompt and finishes at 100%', () => {
        const onCopyPrompt = vi.fn();
        const onEdit = vi.fn();
        const onClose = vi.fn();
        const { rerender, props } = renderViewer({ onCopyPrompt, onEdit, onClose });

        expect(screen.getByRole('dialog', { name: 'Rota de conteúdo' })).toBeInTheDocument();
        expect(getProgress()).toHaveAttribute('aria-valuenow', '0');
        expect(getActiveNode()).toHaveTextContent('Briefing');
        expect(document.querySelectorAll('[data-path-node][data-status="upcoming"]')).toHaveLength(2);
        expect(screen.getByRole('button', { name: 'Etapa anterior' })).toBeDisabled();

        fireEvent.click(screen.getByRole('button', { name: /Copiar prompt/ }));
        expect(onCopyPrompt).toHaveBeenCalledWith(prompts[0]);

        rerender(<PromptPathViewerModal {...props} copiedPromptId="p1" />);
        expect(screen.getByRole('button', { name: /Copiado!/ })).toBeInTheDocument();
        rerender(<PromptPathViewerModal {...props} copiedPromptId={null} />);

        fireEvent.click(screen.getByRole('button', { name: 'Concluir e avançar' }));
        expect(getProgress()).toHaveAttribute('aria-valuenow', '33');
        expect(screen.getByRole('button', { name: 'Etapa 1: Briefing (concluída)' })).toBeInTheDocument();
        expect(getActiveNode()).toHaveTextContent('Rascunho');
        expect(document.querySelectorAll('[data-path-node][data-status="upcoming"]')).toHaveLength(1);

        fireEvent.click(screen.getByRole('button', { name: 'Etapa anterior' }));
        expect(screen.queryByRole('button', { name: 'Concluir e avançar' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /^Avançar$/ })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /^Avançar$/ }));
        expect(getActiveNode()).toHaveTextContent('Rascunho');

        fireEvent.click(screen.getByRole('button', { name: 'Concluir e avançar' }));
        expect(getProgress()).toHaveAttribute('aria-valuenow', '67');
        expect(getActiveNode()).toHaveTextContent('Revisão');
        expect(screen.getByRole('button', { name: /Concluir caminho/ })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Concluir caminho/ }));
        expect(screen.getByText('Caminho concluído!')).toBeInTheDocument();
        expect(getProgress()).toHaveAttribute('aria-valuenow', '100');
        expect(document.querySelectorAll('[data-path-node][data-status="completed"]')).toHaveLength(3);

        fireEvent.click(screen.getByRole('button', { name: /Percorrer novamente/ }));
        expect(screen.queryByText('Caminho concluído!')).not.toBeInTheDocument();
        expect(getProgress()).toHaveAttribute('aria-valuenow', '0');
        expect(getActiveNode()).toHaveTextContent('Briefing');

        fireEvent.click(screen.getByRole('button', { name: 'Editar caminho Rota de conteúdo' }));
        expect(onEdit).toHaveBeenCalledWith(path);

        fireEvent.click(screen.getByRole('button', { name: 'Fechar percurso do caminho' }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('does not report completion early when the user jumps to the last step', () => {
        renderViewer();

        fireEvent.click(screen.getByRole('button', { name: 'Etapa 3: Revisão' }));
        expect(getActiveNode()).toHaveTextContent('Revisão');
        expect(screen.getByRole('button', { name: /Concluir etapa/ })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Concluir etapa/ }));
        expect(screen.queryByText('Caminho concluído!')).not.toBeInTheDocument();
        expect(getProgress()).toHaveAttribute('aria-valuenow', '33');
        expect(getActiveNode()).toHaveTextContent('Briefing');

        fireEvent.click(screen.getByRole('button', { name: 'Concluir e avançar' }));
        expect(getProgress()).toHaveAttribute('aria-valuenow', '67');
        expect(getActiveNode()).toHaveTextContent('Rascunho');

        fireEvent.click(screen.getByRole('button', { name: 'Concluir e avançar' }));
        expect(screen.getByText('Caminho concluído!')).toBeInTheDocument();
        expect(getProgress()).toHaveAttribute('aria-valuenow', '100');
    });

    it('finishes a single-step path with a clear action label', () => {
        renderViewer({ path: { ...path, promptIds: ['p1'] }, prompts: [prompts[0]] });

        const dialog = screen.getByRole('dialog', { name: 'Rota de conteúdo' });
        expect(within(dialog).getByText('Agora')).toBeInTheDocument();
        expect(screen.getAllByRole('listitem')).toHaveLength(1);
        expect(screen.getByRole('button', { name: /Concluir caminho/ })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Concluir caminho/ }));
        expect(screen.getByText('Caminho concluído!')).toBeInTheDocument();
        expect(getProgress()).toHaveAttribute('aria-valuenow', '100');
    });
});
