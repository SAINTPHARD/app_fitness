import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';
import { apiClient } from './api';
import { analisarFotoPrato } from './meal-photo-analysis';

jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: { manipulate: jest.fn() },
  SaveFormat: { JPEG: 'jpeg' },
}));

jest.mock('./api', () => ({ apiClient: { post: jest.fn() } }));

class CapturingFormData {
  static instances: CapturingFormData[] = [];
  append = jest.fn();

  constructor() {
    CapturingFormData.instances.push(this);
  }
}

const originalFormData = globalThis.FormData;
const saveAsync = jest.fn();
const renderAsync = jest.fn();

describe('analisarFotoPrato', () => {
  beforeEach(() => {
    CapturingFormData.instances = [];
    globalThis.FormData = CapturingFormData as unknown as typeof FormData;
    saveAsync.mockResolvedValue({ uri: 'file:///cache/prato-reduzido.jpg' });
    renderAsync.mockResolvedValue({ saveAsync });
    (ImageManipulator.manipulate as jest.Mock).mockReturnValue({ renderAsync });
    (apiClient.post as jest.Mock).mockResolvedValue({ data: [{
      nome: 'Arroz branco',
      quantidade: '150g',
      calorias: 195,
      proteina: 4,
      carboidratos: 42,
      gordura: 0.5,
    }] });
  });

  afterAll(() => {
    globalThis.FormData = originalFormData;
  });

  it('comprime a foto, envia o multipart autenticado e normaliza os macros do backend', async () => {
    const asset = { uri: 'file:///camera/prato.png' } as ImagePickerAsset;

    await expect(analisarFotoPrato(asset)).resolves.toEqual([{
      nome: 'Arroz branco',
      quantidade: '150g',
      calorias: 195,
      proteinas: 4,
      carboidratos: 42,
      gorduras: 0.5,
    }]);

    expect(ImageManipulator.manipulate).toHaveBeenCalledWith(asset.uri, { maxWidth: 1600, maxHeight: 1600 });
    expect(saveAsync).toHaveBeenCalledWith({ format: SaveFormat.JPEG, compress: 0.7 });

    const formData = CapturingFormData.instances[0]!;
    expect(formData.append).toHaveBeenCalledWith('foto', {
      uri: 'file:///cache/prato-reduzido.jpg',
      name: 'foto-prato.jpg',
      type: 'image/jpeg',
    });
    expect(apiClient.post).toHaveBeenCalledWith('/refeicoes/analisar-foto', formData, {
      timeout: 75_000,
    });
  });

  it('rejeita respostas que não sejam uma lista de alimentos válida', async () => {
    (apiClient.post as jest.Mock).mockResolvedValue({ data: [{ nome: '', quantidade: '150g' }] });

    await expect(analisarFotoPrato({ uri: 'file:///camera/prato.png' } as ImagePickerAsset))
      .rejects.toMatchObject({ code: 'INVALID_MEAL_PHOTO_RESPONSE', status: 502 });
  });
});
