import { del, get, set } from 'idb-keyval';

/**
 * Fotos corporais: guardadas só no IndexedDB deste aparelho, reduzidas e regravadas em JPEG
 * (o que remove metadados EXIF/GPS). Nunca entram em relatórios nem são enviadas a terceiros.
 * Na etapa com Supabase, passam a ir para um bucket privado com acesso autenticado.
 */
const key = (id: string) => `calistrack:foto:${id}`;

export async function savePhoto(id: string, file: File): Promise<void> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao processar a foto'))), 'image/jpeg', 0.82));
  await set(key(id), blob);
}

export async function photoUrl(id: string): Promise<string | null> {
  const b = (await get(key(id))) as Blob | undefined;
  return b ? URL.createObjectURL(b) : null;
}

export const deletePhoto = (id: string) => del(key(id));
export const deleteAllPhotos = (ids: string[]) => Promise.all(ids.map(deletePhoto));
