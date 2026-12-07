"use client";

import Button from '@/components/ui/Button';
import Select from '@/components/ui/Select';
import { aNumeroONulo, deNumeroONulo } from '@/utils/seleccion';
import { cn } from '@/utils/cn';
import type { SucursalDeZonas } from '@/utils/sucursalesDeZonas';
import type { RutaItem, ZonaDeRuta } from '@/types';

interface ListaRutasProps {
  rutas: RutaItem[];
  /** Todas las zonas del alcance: de ellas salen el nombre de cada ruta y el aviso de «sin zonas» */
  zonas: ZonaDeRuta[];
  /** Sucursales del alcance; con una sola el selector no se ofrece */
  sucursales: SucursalDeZonas[];
  filtroSucursal: number | null;
  onFiltroSucursal: (id: number | null) => void;
  /** Zonas que ofrece el filtro de zona: las de la sucursal elegida, o todas */
  zonasDelFiltro: ZonaDeRuta[];
  coloresZona: Map<number, string>;
  isLoading: boolean;
  filtroZona: number | null;
  onFiltroZona: (id: number | null) => void;
  busqueda: string;
  onBusqueda: (texto: string) => void;
  seleccionId: number | null;
  onSeleccionar: (id: number | null) => void;
  onNueva: () => void;
  onEditar: (ruta: RutaItem) => void;
  onExportar: (ruta: RutaItem) => void;
  isExportando: boolean;
  onTrasladar?: (ruta: RutaItem) => void;
  onEliminar: (ruta: RutaItem) => void;
}

/** Panel lateral de rutas: búsqueda, filtros de sucursal y zona (encadenados) y lista con el color de su zona */
export function ListaRutas({
  rutas,
  zonas,
  sucursales,
  filtroSucursal,
  onFiltroSucursal,
  zonasDelFiltro,
  coloresZona,
  isLoading,
  filtroZona,
  onFiltroZona,
  busqueda,
  onBusqueda,
  seleccionId,
  onSeleccionar,
  onNueva,
  onEditar,
  onExportar,
  isExportando,
  onTrasladar,
  onEliminar,
}: ListaRutasProps) {
  const sinZonas = !isLoading && zonas.length === 0;
  const nombreZona = (id: number) => zonas.find((z) => z.id === id)?.zona ?? '—';

  return (
    <>
      <div className="shrink-0 space-y-2 border-b border-gray-200 bg-gray-50 px-3 py-3">
        <label className="relative block">
          <span className="sr-only">Buscar ruta</span>
          <svg
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => onBusqueda(e.target.value)}
            placeholder="Buscar ruta por código o nombre"
            className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-8 pr-3 text-sm placeholder-gray-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/30"
          />
        </label>
        {sucursales.length > 1 && (
          <Select
            label="Sucursal"
            compact
            limpiable
            placeholder="Todas las sucursales"
            valor={deNumeroONulo(filtroSucursal)}
            onCambiar={(v) => onFiltroSucursal(aNumeroONulo(v))}
            opciones={sucursales.map((s) => ({ valor: String(s.id), texto: s.nombre }))}
          />
        )}
        {zonas.length > 1 && (
          <Select
            label="Zona"
            compact
            buscable
            limpiable
            placeholder="Todas mis zonas"
            valor={deNumeroONulo(filtroZona)}
            onCambiar={(v) => onFiltroZona(aNumeroONulo(v))}
            opciones={zonasDelFiltro.map((z) => ({ valor: String(z.id), texto: `${z.codigo_zona} — ${z.zona}` }))}
          />
        )}
      </div>

      <ul className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto" aria-label="Rutas">
        {isLoading &&
          Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="px-4 py-3" aria-hidden="true">
              <div className="h-4 w-40 animate-pulse rounded bg-gray-100" />
            </li>
          ))}
        {sinZonas && (
          <li className="px-4 py-8 text-center text-sm text-gray-500">
            No tienes zonas asignadas. Pide a la Gerencia o al Fiscalizador que te asigne una.
          </li>
        )}
        {!isLoading && !sinZonas && rutas.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-gray-500">
            {busqueda ? 'Ninguna ruta coincide con la búsqueda.' : 'Aún no hay rutas en esta zona.'}
          </li>
        )}
        {rutas.map((r) => {
          const elegida = r.id === seleccionId;
          return (
            <li key={r.id} className={cn(elegida && 'bg-primary-50')}>
              <button
                type="button"
                aria-pressed={elegida}
                onClick={() => onSeleccionar(elegida ? null : r.id)}
                className={cn(
                  'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors',
                  !elegida && 'hover:bg-gray-50'
                )}
              >
                <span
                  className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/10"
                  // El color de la zona es un dato, no un estilo fijo: no hay clase de Tailwind para él
                  style={{ backgroundColor: coloresZona.get(r.id_zona) }}
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-gray-900">
                    {r.codigo_ruta} · {r.ruta}
                  </span>
                  <span className="block truncate text-xs text-gray-500">
                    {nombreZona(r.id_zona)}
                    {r.descripcion_ruta ? ` · ${r.descripcion_ruta}` : ''}
                  </span>
                </span>
              </button>
              {/* En escritorio las acciones están en la tarjeta sobre el polígono; en el celular el
                  mapa y la lista no se ven a la vez, así que se mantienen aquí */}
              {elegida && (
                <div className="flex flex-wrap gap-2 px-4 pb-3 pl-9 lg:hidden">
                  <Button variant="secondary" size="sm" onClick={() => onEditar(r)}>
                    Editar
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => onExportar(r)} disabled={isExportando}>
                    Exportar GeoJSON
                  </Button>
                  {onTrasladar && (
                    <Button variant="secondary" size="sm" onClick={() => onTrasladar(r)}>
                      Trasladar
                    </Button>
                  )}
                  <Button variant="danger" size="sm" onClick={() => onEliminar(r)}>
                    Eliminar
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="shrink-0 border-t border-gray-200 p-3">
        <Button onClick={onNueva} disabled={sinZonas} className="w-full">
          Nueva ruta
        </Button>
      </div>
    </>
  );
}
