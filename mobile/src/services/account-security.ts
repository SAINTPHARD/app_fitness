import { apiClient } from './api';

export async function alterarSenha(senhaAtual: string, novaSenha: string): Promise<void> {
  await apiClient.put('/usuarios/me/senha', { senhaAtual, novaSenha });
}

export async function excluirConta(senhaAtual: string): Promise<void> {
  await apiClient.delete('/usuarios/me', {
    data: { senhaAtual, confirmacao: 'EXCLUIR MINHA CONTA' },
  });
}
