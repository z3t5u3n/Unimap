import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import VisorCampus3D from '../components/VisorCampus3D';
import PanelDatos from '../components/PanelDatos';
import BuscadorLugares from '../components/BuscadorLugares';
import SelectorPuntoInicio from '../components/SelectorPuntoInicio';
import MenuEdificiosInferior from '../components/MenuEdificiosInferior';
import ManualUsuario from '../components/ManualUsuario';
import ModalReportarError from '../components/ModalReportarError';
import ModalNotificacionesUsuario from '../components/ModalNotificacionesUsuario';
import ModalEncuestaUsuario from '../components/ModalEncuestaUsuario';
import ModalConfiguracionTemporada from '../components/ModalConfiguracionTemporada';
import ModalSeleccionManual from '../components/ModalSeleccionManual';
import { PUNTOS_INICIO } from '../data/puntosInicioCampus';
import { PASOS_GUIA_MAPA } from '../data/pasosGuiaMapa';
import { EDIFICIOS_PRINCIPALES } from '../data/catalogoCampus';
import {
  Map,
  User,
  BookOpen,
  LogOut,
  ChevronLeft,
  ChevronRight,
  MapPin,
  X,
  Bell,
  AlertTriangle,
  Star,
  Snowflake,
  Footprints,
  Pause,
  Zap,
  Square,
  Search,
  Coffee,
  RotateCcw
} from 'lucide-react';
import { API_BASE_URL } from '../config';
import { fetchConCacheSesion } from '../services/cacheApiFront';

export default function Interfaz() {
  const navigate = useNavigate();

  // Estados principales de usuario y navegación
  const [usuario, setUsuario] = useState(null);
  const [vistaActiva, setVistaActiva] = useState('mapa'); // 'mapa' o 'datos'
  // Menú lateral: cerrado por defecto para que el mapa tome 100% de ancho
  const [menuAbierto, setMenuAbierto] = useState(false);
  // Estado de recorrido cinemático activo para despejar la vista en móviles
  const [enRecorrido, setEnRecorrido] = useState(false);

  // Estados para los modales de usuario y configuración
  const [modalReporteAbierto, setModalReporteAbierto] = useState(false);
  const [modalNotificacionesAbierto, setModalNotificacionesAbierto] = useState(false);
  const [modalEncuestaAbierto, setModalEncuestaAbierto] = useState(false);
  const [modalTemporadaAbierto, setModalTemporadaAbierto] = useState(false);
  const [totalNotificaciones, setTotalNotificaciones] = useState(0);
  const [triggerGuiaEncuesta, setTriggerGuiaEncuesta] = useState(0);
  const [triggerGuiaReporte, setTriggerGuiaReporte] = useState(0);

  // Estado de temporada navideña
  const [temporadaActiva, setTemporadaActiva] = useState(() => {
    const guardado = localStorage.getItem('unimap_temporada_activa');
    return guardado === null ? true : guardado === 'true';
  });

  // Sincronizar eventos globales de temporada y panel de datos
  useEffect(() => {
    const handleAbrirModal = () => setModalTemporadaAbierto(true);
    const handleAbrirDatos = () => setVistaActiva('datos');
    const handleTemporadaChanged = (e) => {
      if (e.detail && typeof e.detail.activa === 'boolean') {
        setTemporadaActiva(e.detail.activa);
      }
    };

    window.addEventListener('unimap_abrir_modal_temporada', handleAbrirModal);
    window.addEventListener('unimap_abrir_panel_datos', handleAbrirDatos);
    window.addEventListener('unimap_temporada_changed', handleTemporadaChanged);
    return () => {
      window.removeEventListener('unimap_abrir_modal_temporada', handleAbrirModal);
      window.removeEventListener('unimap_abrir_panel_datos', handleAbrirDatos);
      window.removeEventListener('unimap_temporada_changed', handleTemporadaChanged);
    };
  }, []);

  // Al seleccionar una opción del menú:
  // - "Mapa": oculta el menú y el mapa toma el 100% de ancho con todos sus controles sobre el mapa
  // - "Datos": oculta el menú, difumina el mapa y muestra los datos centrados por encima
  const handleSeleccionarVista = (vista) => {
    // Si el usuario pasa a datos mientras la guía del mapa está activa, limpiarla de inmediato
    if (vista === 'datos' && guiaMapaActiva) {
      handleLimpiarGuiaYSalir();
    }
    setVistaActiva(vista);
    setMenuAbierto(false);

    // Si el usuario cambia al mapa y aún no ha completado el manual obligatorio del mapa, iniciarlo automáticamente
    if (vista === 'mapa' && usuario) {
      const idUser = usuario.id_usuario || usuario.numero_documento || 'invitado';
      const manualMapaCompletado = localStorage.getItem(`unimap_manual_mapa_visto_${idUser}`);
      if (!manualMapaCompletado && !guiaMapaActiva) {
        setTimeout(() => {
          setPasoGuiaMapa(0);
          setGuiaMapaActiva(true);
        }, 250);
      }
    }
  };

  // Manejador al cerrar el panel de datos (botón X): vuelve al mapa y ejecuta el manual del mapa si aún no se ha visto
  const handleCerrarPanelDatos = () => {
    setVistaActiva('mapa');
    if (usuario) {
      const idUser = usuario.id_usuario || usuario.numero_documento || 'invitado';
      const manualMapaCompletado = localStorage.getItem(`unimap_manual_mapa_visto_${idUser}`);
      if (!manualMapaCompletado && !guiaMapaActiva) {
        setTimeout(() => {
          setPasoGuiaMapa(0);
          setGuiaMapaActiva(true);
        }, 250);
      }
    }
  };

  // Disparador para abrir la Guía Virtual del Manual desde el menú
  const [triggerGuiaManual, setTriggerGuiaManual] = useState(0);

  // Modal para que el usuario elija qué manual desea ver (Mapa o Datos) de forma totalmente separada
  const [modalSeleccionManualAbierto, setModalSeleccionManualAbierto] = useState(false);

  // Estados de la Guía Virtual del Campus 3D (Mapa) con Camelia
  const [guiaMapaActiva, setGuiaMapaActiva] = useState(false);
  const [pasoGuiaMapa, setPasoGuiaMapa] = useState(0);

  // Referencia imperativa a la API del Visor 3D para demostraciones en vivo
  const visorApiRef = useRef(null);

  // Término de búsqueda inyectado en vivo en el buscador para demostración
  const [terminoBusquedaDemo, setTerminoBusquedaDemo] = useState(null);

  // Edificio de Cafetería Nueva para demostración de ruta y controles
  const edificioCafeteria = EDIFICIOS_PRINCIPALES.find(
    (e) => e.id === 'cafeteria' || (e.nombre && e.nombre.toLowerCase().includes('cafetería'))
  ) || EDIFICIOS_PRINCIPALES[0];

  const focusActualGuia = guiaMapaActiva
    ? PASOS_GUIA_MAPA[pasoGuiaMapa]?.elementoFocus
    : null;

  const handleSiguientePasoMapa = () => {
    if (pasoGuiaMapa < PASOS_GUIA_MAPA.length - 1) {
      setPasoGuiaMapa((prev) => prev + 1);
    }
  };

  const handleAnteriorPasoMapa = () => {
    if (pasoGuiaMapa > 0) {
      setPasoGuiaMapa((prev) => prev - 1);
    }
  };

  // Limpiar estados de demo y reubicar la cámara al salir o finalizar la guía del mapa
  const handleLimpiarGuiaYSalir = () => {
    setTerminoBusquedaDemo(null);
    setModalReporteAbierto(false);
    setDestinoActivo(null);
    setEdificioActivoId(null);
    visorApiRef.current?.teletransportarInicio(PUNTOS_INICIO[0]);
    if (usuario) {
      const idUser = usuario.id_usuario || usuario.numero_documento || 'invitado';
      localStorage.setItem(`unimap_manual_mapa_visto_${idUser}`, 'true');
    }
    setGuiaMapaActiva(false);
  };

  // Al finalizar la guía del mapa, registrar como completado y abrir inmediatamente el selector de manuales
  const handleFinalizarGuiaMapa = () => {
    handleLimpiarGuiaYSalir();
    setTimeout(() => {
      setModalSeleccionManualAbierto(true);
    }, 180);
  };

  // Apertura del selector de manuales al hacer clic en el botón "Manual"
  const handleAbrirManualDesdeMenu = () => {
    setMenuAbierto(false);
    setModalSeleccionManualAbierto(true);
  };

  // Ejecución del tipo de manual elegido por el usuario (Separación 100% estricta)
  const handleSeleccionarTipoManual = (tipo) => {
    setModalSeleccionManualAbierto(false);

    if (tipo === 'mapa') {
      // 1. Limpiar cualquier rastro previo de la vista de datos
      setTriggerGuiaManual(0);
      setVistaActiva('mapa');

      // 2. Iniciar el manual del mapa de forma totalmente aislada
      setPasoGuiaMapa(0);
      setGuiaMapaActiva(true);
    } else if (tipo === 'datos') {
      // 1. Detener cualquier recorrido, demostración o estado del mapa
      handleLimpiarGuiaYSalir();

      // 2. Cambiar a la vista de datos exclusivamente
      setVistaActiva('datos');

      // 3. Forzar el inicio del manual de datos en PanelDatos
      setTimeout(() => {
        setTriggerGuiaManual(Date.now());
      }, 120);
    } else if (tipo === 'configuracion') {
      // 1. Limpiar estados de guía y asegurar vista de mapa
      handleLimpiarGuiaYSalir();
      setVistaActiva('mapa');

      // 2. Abrir el modal de configuración gráfica con su guía interactiva
      setTimeout(() => {
        visorApiRef.current?.abrirConfiguracionConGuia();
      }, 150);
    } else if (tipo === 'encuesta') {
      // 1. Limpiar guías activas del mapa
      handleLimpiarGuiaYSalir();

      // 2. Abrir modal de encuesta con la guía de Camelia
      setTriggerGuiaEncuesta(Date.now());
      setModalEncuestaAbierto(true);
    } else if (tipo === 'reporte') {
      // 1. Limpiar guías activas del mapa
      handleLimpiarGuiaYSalir();

      // 2. Abrir modal de reporte de bug con la guía de Camelia
      setTriggerGuiaReporte(Date.now());
      setModalReporteAbierto(true);
    }
  };

  // Destino seleccionado para orientar la cámara y mostrar información
  const [destinoActivo, setDestinoActivo] = useState(null);
  const [edificioActivoId, setEdificioActivoId] = useState(null);

  // Punto de inicio de recorrido activo (teletransporta la cámara y sirve de origen)
  const [puntoInicioActivo, setPuntoInicioActivo] = useState(PUNTOS_INICIO[0]);

  // Manejador centralizado para seleccionar un punto de partida y teletransportar la cámara
  const handleSeleccionarPuntoInicio = (punto) => {
    setPuntoInicioActivo(punto);
    visorApiRef.current?.teletransportarInicio(punto);
  };

  // Orquestador gráfico: ejecuta en tiempo real sobre el mapa 3D cada uno de los 9 pasos
  useEffect(() => {
    if (!guiaMapaActiva) return;

    const timer = setTimeout(() => {
      switch (pasoGuiaMapa) {
        case 0:
          // Paso 1: Flechas y Avance manual
          setDestinoActivo(null);
          setEdificioActivoId(null);
          setTerminoBusquedaDemo(null);
          setModalReporteAbierto(false);
          visorApiRef.current?.teletransportarInicio(PUNTOS_INICIO[0]);
          visorApiRef.current?.darPasoManual('POIs.4476');
          break;

        case 1:
          // Paso 2: Menú Inferior (Cafetería Nueva)
          setTerminoBusquedaDemo(null);
          setModalReporteAbierto(false);
          if (edificioCafeteria) {
            handleSeleccionarEdificio(edificioCafeteria);
          }
          break;

        case 2:
          // Paso 3: Control de Recorrido: Pausar y Reanudar
          setTerminoBusquedaDemo(null);
          setModalReporteAbierto(false);
          if (edificioCafeteria) {
            handleSeleccionarEdificio(edificioCafeteria);
          }
          const tPausa = setTimeout(() => {
            visorApiRef.current?.pausarRecorrido();
          }, 1800);
          return () => clearTimeout(tPausa);

        case 3:
          // Paso 4: Control de Recorrido: Botón Detener
          setTerminoBusquedaDemo(null);
          setModalReporteAbierto(false);
          if (edificioCafeteria) {
            handleSeleccionarEdificio(edificioCafeteria);
            const tDetener = setTimeout(() => {
              visorApiRef.current?.detenerRecorrido();
            }, 1400);
            return () => clearTimeout(tDetener);
          }
          break;

        case 4:
          // Paso 5: Control de Recorrido: Botón Llegar Ya
          setTerminoBusquedaDemo(null);
          setModalReporteAbierto(false);
          if (edificioCafeteria) {
            handleSeleccionarEdificio(edificioCafeteria);
            const tSaltar = setTimeout(() => {
              visorApiRef.current?.saltarDestino(edificioCafeteria);
            }, 800);
            return () => clearTimeout(tSaltar);
          }
          break;

        case 5:
          // Paso 6: Buscador inteligente (-A, p1)
          setModalReporteAbierto(false);
          setTerminoBusquedaDemo('-A');
          break;

        case 6:
          // Paso 7: Puntos de inicio
          setTerminoBusquedaDemo(null);
          setModalReporteAbierto(false);
          break;

        case 7:
          // Paso 8: Finalizar e Ir al Manual
          setTerminoBusquedaDemo(null);
          setModalReporteAbierto(false);
          handleLimpiarDestino();
          visorApiRef.current?.teletransportarInicio(PUNTOS_INICIO[0]);
          break;

        default:
          break;
      }
    }, 380);

    return () => clearTimeout(timer);
  }, [guiaMapaActiva, pasoGuiaMapa]);

  // Generar botones interactivos de demostración rápida para el globo de Camelia en cada uno de los 8 pasos
  const obtenerBotonesDemoPaso = () => {
    if (!guiaMapaActiva) return null;
    switch (pasoGuiaMapa) {
      case 0:
        return [
          {
            label: '🚶 Dar Paso al Frente (POIs.4476)',
            icono: <Footprints size={14} />,
            clase: 'btnDemoPasoFront',
            onClick: () => visorApiRef.current?.darPasoManual('POIs.4476')
          },
          {
            label: '🔄 Reiniciar en Entrada',
            icono: <RotateCcw size={14} />,
            clase: 'btnDemoReiniciar',
            onClick: () => visorApiRef.current?.teletransportarInicio(PUNTOS_INICIO[0])
          }
        ];
      case 1:
        return [
          {
            label: '☕ Trazar Ruta a Cafetería Nueva',
            icono: <Coffee size={14} />,
            clase: 'btnDemoCafeteria',
            onClick: () => handleSeleccionarEdificio(edificioCafeteria)
          }
        ];
      case 2:
        return [
          {
            label: '⏸️ Probar Pausa',
            icono: <Pause size={14} />,
            clase: 'btnDemoPausa',
            onClick: () => visorApiRef.current?.pausarRecorrido()
          },
          {
            label: '▶️ Reanudar Viaje',
            icono: <Footprints size={14} />,
            clase: 'btnDemoPasoFront',
            onClick: () => visorApiRef.current?.pausarRecorrido()
          }
        ];
      case 3:
        return [
          {
            label: '⏹️ Detener Recorrido Aquí',
            icono: <Square size={13} />,
            clase: 'btnDemoDetener',
            onClick: () => visorApiRef.current?.detenerRecorrido()
          },
          {
            label: '☕ Continuar a Cafetería',
            icono: <Coffee size={14} />,
            clase: 'btnDemoCafeteria',
            onClick: () => handleSeleccionarEdificio(edificioCafeteria)
          }
        ];
      case 4:
        return [
          {
            label: '⚡ Llegar Ya a Cafetería',
            icono: <Zap size={14} />,
            clase: 'btnDemoLlegarYa',
            onClick: () => {
              handleSeleccionarEdificio(edificioCafeteria);
              setTimeout(() => visorApiRef.current?.saltarDestino(edificioCafeteria), 150);
            }
          },
          {
            label: '☕ Iniciar Recorrido Normal',
            icono: <Coffee size={14} />,
            clase: 'btnDemoCafeteria',
            onClick: () => handleSeleccionarEdificio(edificioCafeteria)
          }
        ];
      case 5:
        return [
          {
            label: '🔍 Filtrar Bloque -A',
            icono: <Search size={14} />,
            clase: 'btnDemoFiltroA',
            onClick: () => setTerminoBusquedaDemo('-A')
          },
          {
            label: '🏢 Filtrar Piso p1',
            icono: <MapPin size={14} />,
            clase: 'btnDemoFiltroP1',
            onClick: () => setTerminoBusquedaDemo('p1')
          }
        ];
      case 6:
        return [
          {
            label: '🏫 Portería Principal',
            icono: <MapPin size={14} />,
            clase: puntoInicioActivo?.id === PUNTOS_INICIO[0].id ? 'btnDemoPasoFront btnDemoActivo' : 'btnDemoPasoFront',
            onClick: () => handleSeleccionarPuntoInicio(PUNTOS_INICIO[0])
          },
          {
            label: '🏢 Bloque E',
            icono: <MapPin size={14} />,
            clase: puntoInicioActivo?.id === 'bloque_e' ? 'btnDemoCafeteria btnDemoActivo' : 'btnDemoCafeteria',
            onClick: () => {
              const pE = PUNTOS_INICIO.find((p) => p.id === 'bloque_e') || PUNTOS_INICIO[1] || PUNTOS_INICIO[0];
              handleSeleccionarPuntoInicio(pE);
            }
          }
        ];
      case 7:
        return [
          {
            label: '📚 Ir a los Manuales',
            icono: <BookOpen size={14} />,
            clase: 'btnDemoPasoFront',
            onClick: () => handleFinalizarGuiaMapa()
          }
        ];
      default:
        return null;
    }
  };

  // Verificar sesión al montar y consultar notificaciones activas
  useEffect(() => {
    const sesionUsuario = localStorage.getItem('usuario');
    const sesionAdmin = localStorage.getItem('admin_session');

    let usuarioActual = null;
    if (sesionUsuario) {
      usuarioActual = JSON.parse(sesionUsuario);
      setUsuario(usuarioActual);
    } else if (sesionAdmin) {
      usuarioActual = JSON.parse(sesionAdmin);
      setUsuario(usuarioActual);
    } else {
      navigate('/login');
      return;
    }

    // Verificación de onboarding obligatorio en dos fases:
    // 1. Al registrarse/iniciar por primera vez, se abre primero el Manual de Datos (PanelDatos).
    // 2. Al terminar el manual de datos y cerrar esa ventana o presionar Mapa en el menú, se ejecuta el manual del Mapa.
    if (usuarioActual) {
      const idUser = usuarioActual.id_usuario || usuarioActual.numero_documento || 'invitado';
      const manualDatosCompletado = localStorage.getItem(`unimap_manual_datos_visto_${idUser}`);
      const manualMapaCompletado = localStorage.getItem(`unimap_manual_mapa_visto_${idUser}`);

      if (!manualDatosCompletado) {
        setVistaActiva('datos');
      } else if (!manualMapaCompletado) {
        setVistaActiva('mapa');
        setTimeout(() => {
          setPasoGuiaMapa(0);
          setGuiaMapaActiva(true);
        }, 300);
      }
    }

    // Consultar conteo de notificaciones activas (caché de sesión 5 min)
    fetchConCacheSesion('unimap_notificaciones_activas', `${API_BASE_URL}/notificaciones/activas`, 5 * 60 * 1000)
      .then((data) => {
        if (data && typeof data.total === 'number') {
          setTotalNotificaciones(data.total);
        }
      })
      .catch((err) => console.log('Aviso notificaciones:', err.message));
  }, [navigate]);

  // Cerrar sesión
  const handleCerrarSesion = () => {
    localStorage.removeItem('usuario');
    localStorage.removeItem('admin_session');
    navigate('/login');
  };

  // Registrar recorrido en backend de Laravel (tb_lugares_recorridos)
  const registrarRecorridoEnBackend = useCallback(
    (nombreLugar, origen = 'buscador') => {
      if (!usuario || !usuario.id_usuario) return;
      fetch(`${API_BASE_URL}/recorrido`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          id_usuario: usuario.id_usuario,
          lugar_mesh: nombreLugar,
          origen_busqueda: origen
        })
      })
        .then((res) => res.json())
        .then((data) => {
          if (data && data.mensaje) {
            console.log('Registro de recorrido:', data.mensaje);
          }
        })
        .catch((err) => console.warn('Aviso de recorrido backend:', err));
    },
    [usuario]
  );

  // Al seleccionar un lugar desde el buscador (salones, laboratorios, biblioteca, etc.)
  const handleSeleccionarLugar = (lugar) => {
    setDestinoActivo(lugar);
    setEdificioActivoId(null);
    registrarRecorridoEnBackend(lugar.displayName || lugar.meshName, 'buscador');
  };

  // Al seleccionar un edificio desde el menú horizontal inferior
  const handleSeleccionarEdificio = (edificio) => {
    setDestinoActivo(edificio);
    setEdificioActivoId(edificio.id);
    registrarRecorridoEnBackend(edificio.nombre || edificio.meshName, 'boton_edificio');
  };

  // Limpiar destino y volver a la vista general de la entrada
  const handleLimpiarDestino = () => {
    setDestinoActivo(null);
    setEdificioActivoId(null);
  };

  return (
    <div className="Interfaz">
      <Header />

      <div className="ContenedorPrimary">
        {/* Menú Lateral: ÚNICAMENTE DOS BOTONES (MAPA Y DATOS) */}
        <aside className={`ContenedorMenu ${menuAbierto ? '' : 'menuColapsado'}`}>
          <button
            type="button"
            className="btn_close"
            onClick={() => setMenuAbierto((prev) => !prev)}
            title={menuAbierto ? 'Ocultar menú' : 'Mostrar menú'}
            aria-label={menuAbierto ? 'Ocultar menú' : 'Mostrar menú'}
          >
            {menuAbierto ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
          </button>

          <div className="Menu">
            <h2 className="tituloMenuMapa">Menú</h2>

            {/* 1. BOTÓN MAPA */}
            <button
              type="button"
              className={`btnMenuLateral ${vistaActiva === 'mapa' ? 'activo' : ''}`}
              onClick={() => handleSeleccionarVista('mapa')}
            >
              <Map size={18} />
              <b>Mapa</b>
            </button>

            {/* 2. BOTÓN DATOS */}
            <button
              type="button"
              className={`btnMenuLateral ${vistaActiva === 'datos' ? 'activo' : ''}`}
              onClick={() => handleSeleccionarVista('datos')}
            >
              <User size={18} />
              <b>Datos</b>
            </button>

            {/* 3. BOTÓN MANUAL */}
            <button
              type="button"
              className="btnMenuLateral btnManualMenu"
              onClick={handleAbrirManualDesdeMenu}
              title="Abrir la Guía Virtual / Manual de Usuario"
            >
              <BookOpen size={18} />
              <b>Manual</b>
            </button>

            {/* Cerrar Sesión al final */}
            <button
              type="button"
              className="btnMenuLateral btnCerrarSesion"
              onClick={handleCerrarSesion}
            >
              <LogOut size={17} />
              <b>Cerrar Sesión</b>
            </button>
          </div>
        </aside>

        {/* Área del Visor 3D y Contenido */}
        <main className="unityContenedor">
          {/* El Visor 3D siempre está montado de fondo para rendimiento fluido */}
          <VisorCampus3D
            destinoActivo={destinoActivo}
            puntoInicio={puntoInicioActivo}
            onReorientar={handleLimpiarDestino}
            temporadaActiva={temporadaActiva}
            onNavegandoChange={setEnRecorrido}
            claseControl3D=""
            claseBadgePanoramico={guiaMapaActiva && focusActualGuia === 'panoramico' ? 'guiaElementoResaltadoMapa' : ''}
            claseRecorrido={guiaMapaActiva && focusActualGuia === 'recorrido' ? 'guiaElementoResaltadoMapa' : ''}
            visorApiRef={visorApiRef}
            accionesExtra={
              <>
                {/* Botón Guía Virtual / Selector de Manuales (Camelia) */}
                <button
                  type="button"
                  className={`btn3DControl btnManualTop ${modalSeleccionManualAbierto || guiaMapaActiva ? 'activoConfig' : ''}`}
                  onClick={() => setModalSeleccionManualAbierto(true)}
                  title="Seleccionar Manual de Usuario (Mapa o Datos)"
                  aria-label="Manual de Usuario"
                >
                  <BookOpen size={17} />
                </button>

                {/* Botón de Configuración de Temporada Navideña */}
                <button
                  type="button"
                  className={`btn3DControl btnTemporadaTop ${temporadaActiva ? 'temporadaActiva' : ''}`}
                  onClick={() => setModalTemporadaAbierto(true)}
                  title="Configuración de Temporada"
                  aria-label="Configuración de Temporada"
                >
                  <Snowflake size={17} className={temporadaActiva ? 'iconoNieveGirando' : ''} />
                  {temporadaActiva && <span className="puntoNavidadActivo" />}
                </button>

                <button
                  type="button"
                  className="btn3DControl btnNotifTop"
                  onClick={() => setModalNotificacionesAbierto(true)}
                  title="Avisos y Comunicados Oficiales"
                  aria-label="Avisos y Notificaciones"
                >
                  <Bell size={17} />
                  {totalNotificaciones > 0 && (
                    <span className="badgeContadorNotif">{totalNotificaciones}</span>
                  )}
                </button>

                <button
                  type="button"
                  className="btn3DControl btnReporteTop"
                  onClick={() => setModalReporteAbierto(true)}
                  title="Reportar Bug o Error del Mapa"
                  aria-label="Reportar Error"
                >
                  <AlertTriangle size={17} />
                </button>

                <button
                  type="button"
                  className="btn3DControl btnEncuestaTop"
                  onClick={() => setModalEncuestaAbierto(true)}
                  title="Encuesta de Satisfacción"
                  aria-label="Encuesta de Satisfacción"
                >
                  <Star size={17} />
                </button>

                <button
                  type="button"
                  className="btn3DControl btnPerfilTop"
                  onClick={() => {
                    if (guiaMapaActiva) {
                      handleLimpiarGuiaYSalir();
                    }
                    setVistaActiva('datos');
                  }}
                  title="Mi Perfil / Activar Rol de Estudiante"
                  aria-label="Perfil de Usuario"
                >
                  <User size={17} />
                </button>
              </>
            }
          />

          {/* BARRA SUPERIOR DE NAVEGACIÓN: SELECTOR DE INICIO Y BUSCADOR (Oculta durante recorrido cinemático) */}
          <div
            className={`barraNavegacionSuperiorMapa ${enRecorrido ? 'enRecorridoOculto' : ''} ${
              guiaMapaActiva && (focusActualGuia === 'buscador' || focusActualGuia === 'inicio')
                ? 'guiaElementoResaltadoMapa'
                : ''
            }`}
          >
            <SelectorPuntoInicio
              puntoInicioActivo={puntoInicioActivo}
              onSeleccionarPuntoInicio={handleSeleccionarPuntoInicio}
              desplegadoDemo={guiaMapaActiva && focusActualGuia === 'inicio'}
            />
            <BuscadorLugares
              onSeleccionarLugar={handleSeleccionarLugar}
              lugarActivo={destinoActivo}
              onLimpiar={handleLimpiarDestino}
              terminoDemo={guiaMapaActiva && focusActualGuia === 'buscador' ? terminoBusquedaDemo : null}
            />
          </div>

          {/* DEMOSTRACIÓN DE CONTROLES DE RECORRIDO (Paso 3 de la Guía de Camelia) */}
          {guiaMapaActiva && focusActualGuia === 'recorrido' && !enRecorrido && (
            <div className="panelRecorridoCamara hudRecorridoDemoGuia guiaElementoResaltadoMapa">
              <div className="infoRutaHeader">
                <Footprints size={18} color="#38bdf8" />
                <div className="textosRuta">
                  <span className="distanciaRuta">Ruta hacia Cafetería Nueva (Demostración)</span>
                  <span className="detallesRuta">Pausar • Llegar Ya • Detener</span>
                </div>
              </div>
              <div className="accionesRecorrido">
                <button type="button" className="btnAccionRuta btnPausarRuta" style={{ pointerEvents: 'none' }}>
                  <Pause size={15} />
                  <span>Pausar</span>
                </button>
                <button type="button" className="btnAccionRuta btnSaltarRuta" style={{ pointerEvents: 'none' }}>
                  <Zap size={15} />
                  <span>Llegar Ya</span>
                </button>
                <button type="button" className="btnAccionRuta btnDetenerRuta" style={{ pointerEvents: 'none' }}>
                  <Square size={14} />
                  <span>Detener</span>
                </button>
              </div>
            </div>
          )}

          {/* 2. BADGE INFORMATIVO DE DESTINO ACTIVO (Oculto durante recorrido cinemático para no estorbar la vista) */}
          {destinoActivo && !enRecorrido && (
            <div className="badgeDestinoFlotante">
              <div className="infoDestinoContenido">
                <MapPin size={17} color="#38bdf8" />
                <div className="textosDestino">
                  <span className="tituloDestino">
                    {destinoActivo.displayName || destinoActivo.nombre}
                  </span>
                  <span className="subtituloDestino">
                    {destinoActivo.bloque || destinoActivo.descripcion}
                    {destinoActivo.dist ? ` • ${destinoActivo.dist}m de distancia` : ''}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="btnCerrarDestino"
                onClick={handleLimpiarDestino}
                title="Volver a la entrada general"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {/* 3. MENÚ HORIZONTAL INFERIOR DE MESHES / EDIFICIOS PRINCIPALES */}
          <MenuEdificiosInferior
            edificioActivoId={edificioActivoId}
            onSeleccionarEdificio={handleSeleccionarEdificio}
            className={`${guiaMapaActiva ? 'guiaModoActivo' : ''} ${
              guiaMapaActiva && focusActualGuia === 'edificios' ? 'guiaElementoResaltadoMapa' : ''
            }`}
          />

          {/* 4. PANEL DE DATOS (Superpuesto cuando vistaActiva es 'datos') */}
          {vistaActiva === 'datos' && usuario && (
            <PanelDatos
              usuario={usuario}
              onCerrar={handleCerrarPanelDatos}
              onUsuarioActualizado={(u) => setUsuario(u)}
              forzarInicioGuia={triggerGuiaManual}
            />
          )}

          {/* 5. MODALES INTERACTIVOS DE USUARIO (REPORTE DE BUGS, NOTIFICACIONES, ENCUESTA) */}
          <ModalReportarError
            usuario={usuario}
            lugarSugerido={destinoActivo}
            isOpen={modalReporteAbierto}
            onCerrar={() => setModalReporteAbierto(false)}
            forzarInicioGuia={triggerGuiaReporte}
          />

          <ModalNotificacionesUsuario
            isOpen={modalNotificacionesAbierto}
            onCerrar={() => setModalNotificacionesAbierto(false)}
            onActualizarTotal={(t) => setTotalNotificaciones(t)}
          />

          <ModalEncuestaUsuario
            usuario={usuario}
            isOpen={modalEncuestaAbierto}
            onCerrar={() => setModalEncuestaAbierto(false)}
            forzarInicioGuia={triggerGuiaEncuesta}
          />

          {/* 6. MODAL DE CONFIGURACIÓN DE TEMPORADA (NAVIDAD / INVIERNO) */}
          <ModalConfiguracionTemporada
            isOpen={modalTemporadaAbierto}
            onCerrar={() => setModalTemporadaAbierto(false)}
            onCambioTemporada={(detalle) => setTemporadaActiva(detalle.activa)}
          />

          {/* 7. SELECTOR MODAL DE MANUALES (MAPA O DATOS) */}
          <ModalSeleccionManual
            isOpen={modalSeleccionManualAbierto}
            onCerrar={() => setModalSeleccionManualAbierto(false)}
            onElegirManual={handleSeleccionarTipoManual}
          />

          {/* 8. GUÍA VIRTUAL DE CAMELIA PARA EL MAPA (Estilo Novela Visual) */}
          {guiaMapaActiva && (
            <ManualUsuario
              pasos={PASOS_GUIA_MAPA}
              pasoActual={pasoGuiaMapa}
              onSiguiente={handleSiguientePasoMapa}
              onAnterior={handleAnteriorPasoMapa}
              onFinalizar={handleFinalizarGuiaMapa}
              onOmitir={handleFinalizarGuiaMapa}
              esObligatorio={
                usuario
                  ? !localStorage.getItem(`unimap_manual_mapa_visto_${usuario.id_usuario || usuario.numero_documento || 'invitado'}`)
                  : false
              }
              visible={guiaMapaActiva}
              botonesDemo={obtenerBotonesDemoPaso()}
              textoBotonFinalizar="Ir al Manual 📚"
            />
          )}
        </main>
      </div>
    </div>
  );
}
