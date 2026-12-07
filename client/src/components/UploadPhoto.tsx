import { useRef, useState } from 'react';
import { Icon } from './Icon';
import { useToast } from '../context/ToastContext';
import { compressImage } from '../lib/images';

/**
 * Abre la galería o la cámara del celular, achica la foto en el teléfono y la
 * entrega como data URL. `input` va en la pantalla; `open()` lo dispara.
 */
export function usePhotoPicker(onPhoto: (data: string) => void) {
  const { toast } = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      onPhoto(await compressImage(file));
    } catch (err: any) {
      toast(err.message || 'No pudimos usar esa foto. Prueba con otra.', { kind: 'error' });
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = '';
    }
  };

  const input = <input ref={ref} type="file" accept="image/*" hidden onChange={(event) => pick(event.target.files?.[0])} />;
  return { open: () => ref.current?.click(), busy, input };
}

/** Botón "Subir foto de tu galería". */
export function UploadPhoto({ onPhoto, label = 'Subir foto de tu galería' }: { onPhoto: (data: string) => void; label?: string }) {
  const { open, busy, input } = usePhotoPicker(onPhoto);
  return (
    <>
      <button type="button" className="btn btn-s" onClick={open} disabled={busy} aria-busy={busy}>
        <Icon name="camera" />
        {busy ? 'Preparando foto…' : label}
      </button>
      {input}
    </>
  );
}
