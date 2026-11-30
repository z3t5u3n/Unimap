import React from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Map,
  User,
  Sparkles,
  ArrowRight,
  SlidersHorizontal,
  Star,
  AlertTriangle
} from 'lucide-react';
import { CAMELIA_POSES } from '../data/imagenesCamelia';

/**
 * Modal interactivo para que el usuario elija libremente qué manual desea consultar:
 * 1. Manual del Campus 3D (Mapa, flechas, recorrido, controles y buscador)
 * 2. Manual de Perfil y Datos (Datos personales, estadísticas y rol estudiantil)
 */
export default function ModalSeleccionManual({
  isOpen,
  onCerrar,
  onElegirManual
}) {
  if (!isOpen) return null;

  const modalContenido = (
    <div className="modalSeleccionBackdrop" onClick={onCerrar}>
      <div
        className="modalSeleccionCard"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tituloModalSeleccion"
      >
        {/* Cabecera del modal */}
        <div className="modalSeleccionHeader">
          <div className="avatarMiniCamelia">
            <img src={CAMELIA_POSES.BIENVENIDA} alt="Camelia Asistente" />
          </div>
          <div className="textosHeaderSeleccion">
            <div className="pillHeaderGuia">
              <Sparkles size={13} className="iconoChispasGuia" />
              <span>Centro de Manuales • Camelia</span>
            </div>
            <h3 id="tituloModalSeleccion" className="tituloModalSeleccion">
              ¿Qué manual deseas consultar?
            </h3>
            <p className="subtituloModalSeleccion">
              Selecciona el apartado del sistema sobre el cual necesitas orientación interactiva
            </p>
          </div>
          <button
            type="button"
            className="btnCerrarModalSeleccion"
            onClick={onCerrar}
            title="Cerrar ventana"
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Opciones de Manuales Separados */}
        <div className="gridOpcionesManual">
          {/* Opción 1: Manual del Campus 3D */}
          <div
            className="tarjetaOpcionManual tarjetaManualMapa"
            onClick={() => onElegirManual('mapa')}
          >
            <div className="cabeceraTarjetaManual">
              <div className="iconoManualBadge iconoMapaBadge">
                <Map size={24} color="#38bdf8" />
              </div>
              <span className="pillTipoManual pillMapa">3D Interactivo</span>
            </div>
            <h4 className="tituloTarjetaManual">Manual del Campus 3D</h4>
            <p className="descTarjetaManual">
              Aprende a rotar en 360°, avanzar por senderos con flechas 3D, seleccionar edificios en el menú inferior, controlar recorridos cinemáticos y usar el buscador con filtros (-A, p1).
            </p>
            <div className="detallesOpcionManual">
              <span>• Flechas manuales en senderos</span>
              <span>• Recorridos: Pausar, Detener y Llegar Ya</span>
              <span>• Buscador de aulas y bloques</span>
            </div>
            <button
              type="button"
              className="btnElegirManual btnElegirMapa"
              onClick={(e) => {
                e.stopPropagation();
                onElegirManual('mapa');
              }}
            >
              <span>Abrir Manual del Mapa</span>
              <ArrowRight size={16} />
            </button>
          </div>

          {/* Opción 2: Manual de Perfil y Datos */}
          <div
            className="tarjetaOpcionManual tarjetaManualDatos"
            onClick={() => onElegirManual('datos')}
          >
            <div className="cabeceraTarjetaManual">
              <div className="iconoManualBadge iconoDatosBadge">
                <User size={24} color="#a78bfa" />
              </div>
              <span className="pillTipoManual pillDatos">Perfil & Estudiante</span>
            </div>
            <h4 className="tituloTarjetaManual">Manual de Perfil y Datos</h4>
            <p className="descTarjetaManual">
              Aprende a consultar y editar tu información personal, revisar tus estadísticas de visita y lugares recorridos, y solicitar la activación de tu rol oficial de estudiante.
            </p>
            <div className="detallesOpcionManual">
              <span>• Edición de datos y credencial</span>
              <span>• Historial y métricas de visita</span>
              <span>• Solicitud de rol estudiantil</span>
            </div>
            <button
              type="button"
              className="btnElegirManual btnElegirDatos"
              onClick={(e) => {
                e.stopPropagation();
                onElegirManual('datos');
              }}
            >
              <span>Abrir Manual de Datos</span>
              <ArrowRight size={16} />
            </button>
          </div>

          {/* Opción 3: Manual de Configuración del Campus 3D */}
          <div
            className="tarjetaOpcionManual tarjetaManualConfig"
            onClick={() => onElegirManual('configuracion')}
          >
            <div className="cabeceraTarjetaManual">
              <div className="iconoManualBadge iconoConfigBadge">
                <SlidersHorizontal size={24} color="#fbbf24" />
              </div>
              <span className="pillTipoManual pillConfig">Gráficos & Control</span>
            </div>
            <h4 className="tituloTarjetaManual">Manual de Configuración 3D</h4>
            <p className="descTarjetaManual">
              Aprende a calibrar presets rápidos (60 FPS, Ultra, Noche), iluminación solar, sombras en tiempo real, cielo y niebla, efectos PBR (GTAO/Bloom) y controles orbitales de cámara.
            </p>
            <div className="detallesOpcionManual">
              <span>• Presets de fluidez (60 FPS / Ultra)</span>
              <span>• Iluminación, sombras, cielo y niebla</span>
              <span>• Modos de control orbital de cámara</span>
            </div>
            <button
              type="button"
              className="btnElegirManual btnElegirConfig"
              onClick={(e) => {
                e.stopPropagation();
                onElegirManual('configuracion');
              }}
            >
              <span>Abrir Manual de Ajustes</span>
              <ArrowRight size={16} />
            </button>
          </div>

          {/* Opción 4: Manual de la Encuesta de Satisfacción */}
          <div
            className="tarjetaOpcionManual tarjetaManualEncuesta"
            onClick={() => onElegirManual('encuesta')}
          >
            <div className="cabeceraTarjetaManual">
              <div className="iconoManualBadge iconoEncuestaBadge">
                <Star size={24} color="#f59e0b" />
              </div>
              <span className="pillTipoManual pillEncuesta">Feedback & Opinión</span>
            </div>
            <h4 className="tituloTarjetaManual">Manual de Encuesta</h4>
            <p className="descTarjetaManual">
              Aprende a calificar la plataforma con estrellas (1 a 5 ★), evaluar la usabilidad y los gráficos, y enviar tus sugerencias para las próximas actualizaciones.
            </p>
            <div className="detallesOpcionManual">
              <span>• Calificación de estrellas (1 a 5 ★)</span>
              <span>• Preguntas de usabilidad y gráficos</span>
              <span>• Ideas y comentarios sugeridos</span>
            </div>
            <button
              type="button"
              className="btnElegirManual btnElegirEncuesta"
              onClick={(e) => {
                e.stopPropagation();
                onElegirManual('encuesta');
              }}
            >
              <span>Abrir Manual de Encuesta</span>
              <ArrowRight size={16} />
            </button>
          </div>

          {/* Opción 5: Manual de Reporte de Bug / Error */}
          <div
            className="tarjetaOpcionManual tarjetaManualReporte"
            onClick={() => onElegirManual('reporte')}
          >
            <div className="cabeceraTarjetaManual">
              <div className="iconoManualBadge iconoReporteBadge">
                <AlertTriangle size={24} color="#ef4444" />
              </div>
              <span className="pillTipoManual pillReporte">Soporte Técnico</span>
            </div>
            <h4 className="tituloTarjetaManual">Manual de Reportar Bug</h4>
            <p className="descTarjetaManual">
              Aprende a reportar rutas bloqueadas, aulas mal nombradas o errores gráficos del visor 3D para que el equipo técnico los resuelva en tiempo récord.
            </p>
            <div className="detallesOpcionManual">
              <span>• Clasificación del tipo de incidencia</span>
              <span>• Detección automática del aula o sitio</span>
              <span>• Notificación directa a soporte técnico</span>
            </div>
            <button
              type="button"
              className="btnElegirManual btnElegirReporte"
              onClick={(e) => {
                e.stopPropagation();
                onElegirManual('reporte');
              }}
            >
              <span>Abrir Manual de Reportes</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

        {/* Pie con recordatorio pedagógico */}
        <div className="modalSeleccionFooter">
          <span className="recordatorioModalSeleccion">
            💡 Puedes alternar o consultar cualquiera de los manuales cuando desees desde el botón <b>Manual</b>.
          </span>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContenido, document.body)
    : null;
}
