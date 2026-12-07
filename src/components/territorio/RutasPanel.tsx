"use client";

import PageLoader from '@/components/ui/PageLoader';
import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useGestionRutas } from '@/hooks/useGestionRutas';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { useAuth } from '@/contexts/AuthContext';
import { ListaRutas } from '@/components/territorio/ListaRutas';
import { FormularioRuta } from '@/components/territorio/FormularioRuta';
import { BarraModoMapa } from '@/components/territorio/BarraModoMapa';
import { LeyendaMapa } from '@/components/territorio/LeyendaMapa';
import { TarjetaRuta } from '@/components/territorio/TarjetaRuta';
import { BotonPlegarPanel, SelectorVistaMovil, type VistaMovil } from '@/components/territorio/ControlesPanelMapa';
import { EliminarRutaModal } from '@/components/territorio/EliminarRutaModal';
import { TrasladarRutaModal } from '@/components/territorio/TrasladarRutaModal';
import Alert from '@/components/ui/Alert';
import { cn } from '@/utils/cn';
import { coloresPorZona } from '@/utils/coloresTerritorio';
import { estadoDelPoligono } from '@/utils/estadoPoligono';
import { alcanceDeRutas } from '@/utils/rutaScope';
import { logger } from '@/lib/logger';
import type { RutaItem } from '@/types';

// MapLibre necesita WebGL y el navegador: solo se carga en el cliente y solo en esta pestaña (ADR-002 §4)
const MapaTerritorial = dynamic(
  () => import('@/components/territorio/MapaTerritorial').then((m) => m.MapaTerritorial),
  { ssr: false, loading: () => <PageLoader className="h-full" /> }
);

// Pasa a pantalla completa todo el contenedor (panel lateral, mapa y avisos), no solo el mapa:
// así la lista y el formulario de la ruta siguen a mano mientras se dibuja
const ID_PANTALLA_COMPLETA = 'mapa-rutas';

const accion = (promesa: Promise<void>, contexto: string) => {
  promesa.catch((err: unknown) => {
    logger.error(`Error no controlado al ${contexto}:`, err);
  });
};

/**
 * Pestaña de rutas (CU-05): panel lateral fijo y mapa a pantalla completa. El panel tiene la lista o los datos de la ruta; el polígono se
 * maneja en el mapa con una barra flotante.
 */
export function RutasPanel() {
  const g = useGestionRutas();
  const { user } = useAuth();
  const [busqueda, setBusqueda] = useState('');
  // En pantallas angostas se ve el panel o el mapa, no ambos
  const [vistaMovil, setVistaMovil] = useState<VistaMovil>('lista');
  // En escritorio el panel se puede plegar para dar todo el ancho al mapa
  const [panelPlegado, setPanelPlegado] = useState(false);
  const [trasladoRuta, setTrasladoRuta] = useState<RutaItem | null>(null);
  const [isTrasladando, setIsTrasladando] = useState(false);
  // El rechazo se muestra dentro del modal: el aviso flotante quedaría detrás de su fondo
  const [errorTraslado, setErrorTraslado] = useState<string | null>(null);
  const [rutaAEliminar, setRutaAEliminar] = useState<RutaItem | null>(null);
  const [isEliminando, setIsEliminando] = useState(false);
  const [errorEliminacion, setErrorEliminacion] = useState<string | null>(null);

  // Supervisors cannot transfer routes (CU-06 actors: Gerencia, Fiscalizador)
  const puedeTraslado = user ? alcanceDeRutas(user).tipo !== 'supervisor' : false;

  useEscapeKey(g.closeEditor, g.editor !== null && !g.isSubmitting);

  const coloresZona = useMemo(() => coloresPorZona(g.zonas), [g.zonas]);

  const rutasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return g.rutasVisibles;
    return g.rutasVisibles.filter((r) => r.codigo_ruta.toLowerCase().includes(q) || r.ruta.toLowerCase().includes(q));
  }, [busqueda, g.rutasVisibles]);

  const estado = estadoDelPoligono({
    editando: g.editor?.ruta != null,
    dibujando: g.dibujo !== null,
    dibujoConPoligono: g.dibujo?.poligonoInicial != null,
    isEvaluando: g.isEvaluando,
    evaluacion: g.evaluacion,
  });

  const abrirTraslado = (ruta: RutaItem) => {
    setErrorTraslado(null);
    setTrasladoRuta(ruta);
  };
  const cerrarTraslado = () => {
    setErrorTraslado(null);
    setTrasladoRuta(null);
  };
  const abrirEliminar = (ruta: RutaItem) => {
    setErrorEliminacion(null);
    setRutaAEliminar(ruta);
  };
  const cerrarEliminar = () => {
    if (isEliminando) return;
    setErrorEliminacion(null);
    setRutaAEliminar(null);
  };

  const guardar = () => accion(g.submit(), 'guardar la ruta');
  const zonaFiltrada = g.zonas.find((z) => z.id === g.filtroZona);
  const exportarRuta = (r: RutaItem) => accion(g.exportar({ tipo: 'ruta', id: r.id }), 'exportar la ruta');

  // Fuera del editor, la ruta elegida (en la lista o en el mapa) muestra sus acciones sobre el polígono
  const rutaElegida = g.editor ? null : (g.rutasVisibles.find((r) => r.id === g.seleccionId) ?? null);
  const tarjeta = rutaElegida && (
    <TarjetaRuta
      ruta={rutaElegida}
      nombreZona={g.zonas.find((z) => z.id === rutaElegida.id_zona)?.zona ?? '—'}
      color={coloresZona.get(rutaElegida.id_zona)}
      isExportando={g.isExportando}
      onEditarPoligono={() => {
        g.openEditar(rutaElegida);
        accion(g.iniciarDibujo(rutaElegida), 'iniciar el dibujo');
      }}
      onEditarDatos={() => {
        g.openEditar(rutaElegida);
        setVistaMovil('lista');
      }}
      onExportar={() => exportarRuta(rutaElegida)}
      onTrasladar={puedeTraslado ? () => abrirTraslado(rutaElegida) : undefined}
      onEliminar={() => abrirEliminar(rutaElegida)}
      onCerrar={() => g.setSeleccionId(null)}
    />
  );

  const handleConfirmarTraslado = async (idZonaDestino: number) => {
    if (!trasladoRuta) return;
    setIsTrasladando(true);
    setErrorTraslado(null);
    try {
      const res = await fetch(`/api/admin/rutas/${trasladoRuta.id}/trasladar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_zona_destino: idZonaDestino }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorTraslado(data.error ?? 'No se pudo trasladar la ruta.');
      } else {
        setTrasladoRuta(null);
        g.showToast('success', 'Ruta trasladada correctamente.');
        accion(g.reload(), 'recargar rutas');
      }
    } catch (err: unknown) {
      logger.error('Error al trasladar ruta:', err);
      setErrorTraslado('Ocurrió un error inesperado.');
    } finally {
      setIsTrasladando(false);
    }
  };

  const handleConfirmarEliminar = async () => {
    if (!rutaAEliminar) return;
    const eliminadaId = rutaAEliminar.id;
    setIsEliminando(true);
    setErrorEliminacion(null);
    try {
      const res = await fetch(`/api/admin/rutas/${eliminadaId}`, { method: 'DELETE' });
      let data: { error?: string } = {};
      try {
        data = (await res.json()) as { error?: string };
      } catch (parseErr: unknown) {
        logger.error('Respuesta de eliminación sin JSON válido:', parseErr);
      }
      if (!res.ok) {
        setErrorEliminacion(data.error ?? 'No se pudo eliminar la ruta.');
      } else {
        setRutaAEliminar(null);
        if (g.seleccionId === eliminadaId) g.setSeleccionId(null);
        g.showToast('success', 'Ruta eliminada correctamente.');
        accion(g.reload(), 'recargar rutas');
      }
    } catch (err: unknown) {
      logger.error('Error al eliminar ruta:', err);
      setErrorEliminacion('Ocurrió un error inesperado.');
    } finally {
      setIsEliminando(false);
    }
  };

  return (
    <div id={ID_PANTALLA_COMPLETA} className="flex min-h-0 flex-1 flex-col bg-white lg:flex-row">
      {/* El aviso flota: si empujara el contenido, el mapa saltaría al ocultarse */}
      {g.toast && (
        <div className="fixed left-1/2 top-24 z-50 w-[min(92vw,28rem)] -translate-x-1/2 shadow-lg">
          <Alert state={g.toast.type} onClose={g.clearToast}>
            {g.toast.message}
          </Alert>
        </div>
      )}

      <SelectorVistaMovil vista={vistaMovil} onCambiar={setVistaMovil} etiquetaLista={g.editor ? 'Datos' : 'Lista'} />

      <aside
        className={cn(
          'min-h-0 w-full shrink-0 flex-col border-gray-200 bg-white lg:w-80 lg:border-r',
          vistaMovil === 'lista' ? 'flex flex-1 lg:flex-none' : 'hidden',
          panelPlegado ? 'lg:hidden' : 'lg:flex'
        )}
      >
        {g.editor ? (
          <FormularioRuta
            editando={g.editor.ruta}
            zonas={g.zonas}
            form={g.form}
            setForm={g.setForm}
            errors={g.formErrors}
            estado={estado}
            isSubmitting={g.isSubmitting}
            puedeGuardar={g.puedeGuardar}
            onGuardar={guardar}
            onCancelar={g.closeEditor}
          />
        ) : (
          <ListaRutas
            rutas={rutasFiltradas}
            zonas={g.zonas}
            sucursales={g.sucursales}
            filtroSucursal={g.filtroSucursal}
            onFiltroSucursal={g.setFiltroSucursal}
            zonasDelFiltro={g.zonasDelFiltro}
            coloresZona={coloresZona}
            isLoading={g.isLoading}
            filtroZona={g.filtroZona}
            onFiltroZona={g.setFiltroZona}
            busqueda={busqueda}
            onBusqueda={setBusqueda}
            seleccionId={g.seleccionId}
            onSeleccionar={g.setSeleccionId}
            onNueva={() => {
              g.openCrear();
              setVistaMovil('mapa');
            }}
            onEditar={g.openEditar}
            onExportar={exportarRuta}
            isExportando={g.isExportando}
            onTrasladar={puedeTraslado ? abrirTraslado : undefined}
            onEliminar={abrirEliminar}
          />
        )}
      </aside>

      <section
        aria-label="Mapa de rutas"
        className={cn('relative min-h-0 flex-1 bg-gray-100 lg:block', vistaMovil === 'mapa' ? 'block' : 'hidden')}
      >
        <MapaTerritorial
          rutas={g.rutasVisibles}
          seleccionId={g.seleccionId}
          onSeleccionar={g.setSeleccionId}
          // Mientras se dibuja, el propio dibujo es la vista previa
          vistaPrevia={g.dibujo ? null : (g.evaluacion?.geojson ?? null)}
          vistaPreviaInvalida={g.evaluacion !== null && !g.evaluacion.valida}
          conflictos={g.evaluacion?.conflictos ?? []}
          contornos={g.contornos}
          coloresZona={coloresZona}
          idPantallaCompleta={ID_PANTALLA_COMPLETA}
          dibujo={g.dibujo ? { ...g.dibujo, verticesVecinos: g.verticesVecinos, onCambio: g.alCambiarDibujo } : null}
          tarjetaSeleccion={tarjeta}
        />

        <LeyendaMapa zonas={g.zonas} coloresZona={coloresZona} />

        <div className="absolute left-2 top-2 z-10 flex items-center gap-2">
          <BotonPlegarPanel plegado={panelPlegado} onAlternar={() => setPanelPlegado((v) => !v)} />

          {!g.editor && g.zonas.length > 0 && (
            <button
              type="button"
              disabled={g.isExportando}
              onClick={() =>
                accion(
                  g.exportar(g.filtroZona === null ? { tipo: 'todo' } : { tipo: 'zona', id: g.filtroZona }),
                  'exportar el territorio'
                )
              }
              className="flex items-center gap-1.5 rounded-full border border-gray-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm backdrop-blur-sm hover:bg-white disabled:opacity-50"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
                <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" />
              </svg>
              {zonaFiltrada ? `Exportar zona ${zonaFiltrada.codigo_zona}` : 'Exportar todo'}
            </button>
          )}
        </div>

        {!g.isLoading && !g.editor && g.zonas.length > 0 && g.rutasVisibles.length === 0 && (
          <p className="pointer-events-none absolute left-1/2 top-2 z-10 -translate-x-1/2 rounded-full border border-amber-200 bg-white/90 px-3 py-1 text-xs text-amber-700 shadow-sm">
            Esta zona todavía no tiene rutas
          </p>
        )}

        {g.editor && (
          <BarraModoMapa
            estado={estado}
            codigoZona={g.zonas.find((z) => z.id === (g.editor?.ruta?.id_zona ?? g.form.id_zona))?.codigo_zona ?? ''}
            isSubmitting={g.isSubmitting}
            puedeGuardar={g.puedeGuardar}
            onDibujar={() => accion(g.iniciarDibujo(), 'iniciar el dibujo')}
            onImportar={(archivo) => accion(g.elegirArchivo(archivo), 'leer el archivo GeoJSON')}
            onDescartar={g.detenerDibujo}
            onGuardar={guardar}
          />
        )}
      </section>

      <TrasladarRutaModal
        ruta={trasladoRuta}
        zonas={g.zonas}
        isSubmitting={isTrasladando}
        error={errorTraslado}
        onConfirm={handleConfirmarTraslado}
        onCancel={cerrarTraslado}
      />

      <EliminarRutaModal
        ruta={rutaAEliminar}
        nombreZona={rutaAEliminar ? (g.zonas.find((z) => z.id === rutaAEliminar.id_zona)?.zona ?? '') : ''}
        isSubmitting={isEliminando}
        error={errorEliminacion}
        onConfirm={() => accion(handleConfirmarEliminar(), 'eliminar la ruta')}
        onCancel={cerrarEliminar}
      />
    </div>
  );
}
