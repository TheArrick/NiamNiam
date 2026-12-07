import { useEffect, useState } from 'react';
import { art } from '../lib/art';

/**
 * Foto real si existe; si no hay (o no carga), la ilustración del rubro.
 * La foto aparece con un fundido suave cuando termina de cargar.
 */
export function Art({ kind, photo, alt = '', className = '' }: any) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [photo]);

  // Solo fotos guardadas como data URL (las de versiones anteriores muestran la ilustración).
  if (photo?.startsWith('data:') && !failed) {
    return (
      <span className={`art-photo ${loaded ? 'is-loaded' : ''} ${className}`}>
        <img
          src={photo}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      className={`art-svg ${className}`}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      dangerouslySetInnerHTML={{ __html: art(kind) }}
    />
  );
}
