import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, ChevronLeft, Sparkles, Check, X } from 'lucide-react';

/**
 * Componente interactivo de Guía Virtual (Camelia)
 * Proporciona un recorrido paso a paso con diálogo, avatar de Camelia y navegación.
 * Se monta mediante Portal en document.body para desacoplarlo de cualquier contenedor o modal.
 */
export default function ManualUsuario({
  pasos = [],
  pasoActual = 0,
  onSiguiente,
  onAnterior,
  onFinalizar,
  onOmitir,
  esObligatorio = false,
  visible = true,
  botonesDemo = null,
  textoBotonFinalizar = null
}) {
  // Referencia persistente para mantener las imágenes decodificadas vivas en la memoria RAM/GPU
  const imagenesPrecargadasRef = useRef([]);

  // Precarga y decodificación forzada en memoria para evitar cualquier latencia de decodificación
  useEffect(() => {
    if (pasos && pasos.length > 0) {
      imagenesPrecargadasRef.current = pasos.map((p) => {
        if (!p.imagen) return null;
        const img = new Image();
        img.src = p.imagen;
        if (img.decode) {
          img.decode().catch(() => {});
        }
        return img;
      });
    }
  }, [pasos]);

  if (!visible || !pasos || pasos.length === 0) return null;

  const paso = pasos[pasoActual] || pasos[0];
  const esUltimo = pasoActual === pasos.length - 1;
  const esPrimero = pasoActual === 0;

  const contenidoGuia = (
    <div
      className="guiaVirtualWrapper"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Tarjeta Flotante estilo Novela Visual: Camelia detrás, diálogo en capa frontal */}
      <div
        className="guiaVirtualCard"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Avatar Ilustrado de Camelia (Grande, de pie detrás del diálogo) */}
        <div className="avatarCameliaContenedor">
          {pasos.map((p, idx) => {
            const esActivo = idx === pasoActual;
            return (
              <img
                key={p.id || p.imagen || idx}
                src={p.imagen}
                alt={`Camelia - ${p.titulo}`}
                className={`avatarCameliaImg ${esActivo ? 'avatarActivo' : 'avatarInactivo'}`}
                loading="eager"
                decoding="sync"
                aria-hidden={!esActivo}
              />
            );
          })}
          <div className="badgeCameliaOnline">
            <span className="puntoVerdeOnline" />
            <span>Guía Activa</span>
          </div>
        </div>

        {/* 2. Cuadro de Diálogo (Superpuesto POR ENCIMA en capa frontal z-index: 10) */}
        <div className="globoDialogoCamelia">
          {/* Cabecera del diálogo */}
          <div className="cabeceraGloboCamelia">
            <div className="identidadGuia">
              <Sparkles size={16} className="iconoChispasGuia" />
              <span className="nombreGuia">Camelia • Asistente UniMap</span>
            </div>

            <div className="indicadorPillPaso">
              Paso {pasoActual + 1} de {pasos.length}
            </div>

            {!esObligatorio && onOmitir && (
              <button
                type="button"
                className="btnCerrarGuia"
                onClick={(e) => {
                  e.stopPropagation();
                  onOmitir();
                }}
                title="Cerrar Guía"
                aria-label="Cerrar Guía"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Barra de progreso interactiva */}
          <div className="barraProgresoGuiaTrack">
            <div
              className="barraProgresoGuiaFill"
              style={{ width: `${((pasoActual + 1) / pasos.length) * 100}%` }}
            />
          </div>

          {/* Título y Mensaje explicativo */}
          <div className="cuerpoGloboCamelia">
            <h4 className="tituloPasoGuia">{paso.titulo}</h4>
            <p className="textoPasoGuia">{paso.texto}</p>
          </div>

          {/* Botones de acción demostrativa interactiva para probar la acción en tiempo real */}
          {((botonesDemo && botonesDemo.length > 0) || (paso.botonesDemo && paso.botonesDemo.length > 0)) && (
            <div className="grupoBotonesDemoGuia">
              {(botonesDemo || paso.botonesDemo).map((btn, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`btnAccionDemoGuia ${btn.clase || ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (btn.onClick) btn.onClick(e);
                  }}
                  title={btn.tooltip || btn.label}
                >
                  {btn.icono}
                  <span>{btn.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Controles de Navegación de la Guía */}
          <div className="accionesGuiaBotones">
            <button
              type="button"
              className="btnGuiaNav btnGuiaAnterior"
              onClick={(e) => {
                e.stopPropagation();
                onAnterior();
              }}
              disabled={esPrimero}
              style={{ opacity: esPrimero ? 0.35 : 1, pointerEvents: esPrimero ? 'none' : 'auto' }}
            >
              <ChevronLeft size={16} />
              <span>Anterior</span>
            </button>

            {esUltimo ? (
              <button
                type="button"
                className="btnGuiaNav btnGuiaFinalizar"
                onClick={(e) => {
                  e.stopPropagation();
                  onFinalizar();
                }}
              >
                <Check size={16} />
                <span>{paso.textoBotonFinalizar || textoBotonFinalizar || '¡Entendido, Explorar!'}</span>
              </button>
            ) : (
              <button
                type="button"
                className="btnGuiaNav btnGuiaSiguiente"
                onClick={(e) => {
                  e.stopPropagation();
                  onSiguiente();
                }}
              >
                <span>Siguiente</span>
                <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(contenidoGuia, document.body) : null;
}
