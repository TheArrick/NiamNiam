import { useRef } from 'react';
import type { PointerEvent } from 'react';
import { Icon } from './Icon';
import { MAP, addrFromPin } from '../lib/map';

export function MapPicker({ pin, onChange }: any) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  // Tocar mueve el pin a ese punto; arrastrar lo lleva con el dedo.
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const next = [
      Math.round(((event.clientX - rect.left) / rect.width) * 100),
      Math.round(((event.clientY - rect.top) / rect.height) * 100),
    ].map((value) => Math.min(98, Math.max(2, value)));
    onChange(next, addrFromPin(next));
  };

  return (
    <div
      className="map"
      ref={ref}
      style={{ touchAction: 'none', cursor: 'crosshair' }}
      onPointerDown={(event) => {
        dragging.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={(event) => dragging.current && move(event)}
      onPointerUp={() => {
        dragging.current = false;
      }}
      onPointerCancel={() => {
        dragging.current = false;
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onChange(pin, addrFromPin(pin));
        }
      }}
      aria-label="Toca el mapa en tu puerta o arrastra el pin"
      dangerouslySetInnerHTML={{
        __html: `${MAP}<span class="pin" style="left:${pin[0]}%;top:${pin[1]}%"><svg viewBox="0 0 24 24" width="34" height="34" fill="currentColor" stroke="#fff" stroke-width="1.5"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3" fill="#fff"/></svg></span>`,
      }}
    />
  );
}

export function PinIcon() {
  return <Icon name="pin" />;
}
