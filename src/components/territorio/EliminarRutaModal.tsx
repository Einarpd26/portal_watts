"use client";

import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import type { RutaItem } from '@/types';

interface EliminarRutaModalProps {
  ruta: RutaItem | null;
  nombreZona: string;
  isSubmitting: boolean;
  /** Motivo del rechazo del servidor; se muestra dentro del modal porque el aviso flotante queda detrás */
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Diálogo de confirmación para dar de baja una ruta comercial (CU-05). */
export function EliminarRutaModal({
  ruta,
  nombreZona,
  isSubmitting,
  error,
  onConfirm,
  onCancel,
}: EliminarRutaModalProps) {
  // Esc equivale a Cancelar (salvo mientras se envía)
  useEscapeKey(onCancel, ruta !== null && !isSubmitting);

  if (!ruta) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={isSubmitting ? undefined : onCancel}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="eliminar-ruta-title"
        className="relative w-full max-w-md rounded-card bg-white p-6 shadow-[0_24px_64px_rgba(0,0,0,.25)]"
      >
        <h3 id="eliminar-ruta-title" className="mb-2 text-center text-lg font-bold text-gray-900">
          Eliminar ruta
        </h3>
        <p className="mb-5 text-center text-sm text-gray-600">
          Se eliminará <strong className="text-gray-900">{ruta.codigo_ruta} — {ruta.ruta}</strong>
          {nombreZona ? ` (${nombreZona})` : ''}. Si tiene visitas planificadas, también se quitarán. Esta acción no se
          puede deshacer.
        </p>

        {error && (
          <div className="mb-5">
            <Alert state="error">{error}</Alert>
          </div>
        )}

        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={onConfirm} isLoading={isSubmitting} disabled={isSubmitting}>
            Eliminar
          </Button>
        </div>
      </div>
    </div>
  );
}
