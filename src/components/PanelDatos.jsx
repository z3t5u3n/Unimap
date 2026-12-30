import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import { fetchConCacheSesion } from '../services/cacheApiFront';
import ManualUsuario from './ManualUsuario';
import { CAMELIA_POSES } from '../data/imagenesCamelia';
import {
  User,
  GraduationCap,
  IdCard,
  Mail,
  Calendar,
  Compass,
  X,
  Check,
  Edit2,
  AlertCircle,
  Clock,
  Send,
  Sparkles,
  CheckCircle2,
  Briefcase,
  Building2
} from 'lucide-react';

export const PASOS_GUIA_DATOS = [
  {
    id: 'bienvenida',
    titulo: '¡Hola! Te doy la bienvenida a tu Perfil',
    texto: 'Soy Camelia, tu guía virtual en UniMap 3D. Te mostraré cómo gestionar tus datos personales, actualizar tus nombres, consultar estadísticas de tus visitas y activar tu rol de estudiante.',
    imagen: CAMELIA_POSES.BIENVENIDA,
    elementoFocus: 'card',
  },
  {
    id: 'documento',
    titulo: 'Tu Documento y Código de Usuario',
    texto: 'Aquí puedes consultar tu Documento de Identidad y tu Código único de Usuario asignado en el sistema. Con estos identificadores accedes de forma segura a la plataforma.',
    imagen: CAMELIA_POSES.DOCUMENTO,
    elementoFocus: 'documento',
  },
  {
    id: 'edicion',
    titulo: 'Editar Nombres y Apellidos',
    texto: 'Si necesitas corregir tu nombre o apellidos, puedes hacerlo fácilmente. Al ingresar aquí, estos campos te permiten escribir tus datos y presionar "Guardar Cambios" para actualizar tu información en tiempo real.',
    imagen: CAMELIA_POSES.EDICION,
    elementoFocus: 'edicion',
  },
  {
    id: 'estadisticas',
    titulo: 'Estadísticas de Uso en el Campus',
    texto: 'Aquí podrás ver tus métricas en la universidad: número de sesiones iniciadas, recorridos 3D completados y el bloque o edificio que más frecuentas.',
    imagen: CAMELIA_POSES.ESTADISTICAS,
    elementoFocus: 'estadisticas',
  },
  {
    id: 'estudiante',
    titulo: 'Activar Rol de Estudiante ITFIP',
    texto: 'En la pestaña "Activar como Estudiante" puedes vincular tu programa académico, semestre y correo institucional (@itfip.edu.co o @uniespinal.edu.co) para desbloquear acceso a aulas, laboratorios y salones en el mapa 3D.',
    imagen: CAMELIA_POSES.ESTUDIANTE,
    elementoFocus: 'estudiante',
  },
  {
    id: 'finalizar',
    titulo: '¡Todo Listo para Comenzar!',
    texto: '¡Excelente! Ya conoces todas las funciones de tu apartado de datos. Puedes volver a consultar este manual cuando desees usando el botón "Manual" del menú lateral o el botón "Guía Virtual". ¡Ahora vamos a explorar el campus 3D!',
    imagen: CAMELIA_POSES.FINALIZAR,
    elementoFocus: 'finalizar',
  }
];

export default function PanelDatos({
  usuario,
  onCerrar,
  onUsuarioActualizado,
  forzarInicioGuia
}) {
  const [tabActiva, setTabActiva] = useState('perfil'); // 'perfil' | 'estudiante'
  const [perfil, setPerfil] = useState(usuario || {});
  const [stats, setStats] = useState(null);
  const [editando, setEditando] = useState(false);

  // Control de la Guía Virtual de Camelia
  const idUserKey = usuario?.id_usuario || usuario?.numero_documento || 'invitado';
  const storageKey = `unimap_manual_datos_visto_${idUserKey}`;

  const [guiaActiva, setGuiaActiva] = useState(false);
  const [esObligatorio, setEsObligatorio] = useState(false);
  const [pasoActual, setPasoActual] = useState(0);

  const aplicarEfectoPaso = (indice) => {
    if (indice === 2) {
      setTabActiva('perfil');
      setEditando(true);
    } else if (indice === 4) {
      setEditando(false);
      setTabActiva('estudiante');
    } else {
      setTabActiva('perfil');
      setEditando(false);
    }
  };

  const handleSiguientePaso = () => {
    if (pasoActual < PASOS_GUIA_DATOS.length - 1) {
      const siguiente = pasoActual + 1;
      setPasoActual(siguiente);
      aplicarEfectoPaso(siguiente);
    }
  };

  const handleAnteriorPaso = () => {
    if (pasoActual > 0) {
      const anterior = pasoActual - 1;
      setPasoActual(anterior);
      aplicarEfectoPaso(anterior);
    }
  };

  const handleFinalizarGuia = () => {
    localStorage.setItem(storageKey, 'true');
    setGuiaActiva(false);
    setEsObligatorio(false);
    setEditando(false);
    setTabActiva('perfil');
  };

  const handleReabrirGuia = () => {
    setPasoActual(0);
    setGuiaActiva(true);
    setEsObligatorio(false);
    setEditando(false);
    setTabActiva('perfil');
  };

  // Auto-iniciar la guía de datos si es la primera vez que ingresa (onboarding obligatorio)
  useEffect(() => {
    const yaVisto = localStorage.getItem(storageKey);
    if (!yaVisto) {
      setPasoActual(0);
      setGuiaActiva(true);
      setEsObligatorio(true);
    }
  }, [storageKey]);

  // Escuchar cuando el usuario presiona "Manual" en el menú principal lateral
  useEffect(() => {
    if (forzarInicioGuia) {
      handleReabrirGuia();
    }
  }, [forzarInicioGuia]);

  // Formulario editar nombres
  const [nombres, setNombres] = useState(usuario?.nombres || '');
  const [apellidos, setApellidos] = useState(usuario?.apellidos || '');
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  // Formulario solicitar rol de estudiante
  const [carreras, setCarreras] = useState([]);
  const [semestres, setSemestres] = useState([]);
  const [carreraSeleccionada, setCarreraSeleccionada] = useState('');
  const [semestreSeleccionado, setSemestreSeleccionado] = useState('');
  const [correoInst, setCorreoInst] = useState('');
  const [solicitandoRol, setSolicitandoRol] = useState(false);
  const [mensajeExitoRol, setMensajeExitoRol] = useState('');
  const [errorRol, setErrorRol] = useState('');

  // Formulario solicitar rol administrativo
  const [solicitudAdmin, setSolicitudAdmin] = useState(null);
  const [correoAdmin, setCorreoAdmin] = useState('');
  const [enviandoAdmin, setEnviandoAdmin] = useState(false);
  const [mensajeAdmin, setMensajeAdmin] = useState('');
  const [errorAdmin, setErrorAdmin] = useState('');

  // 1. Cargar perfil actualizado desde Laravel
  useEffect(() => {
    if (!usuario?.id_usuario) return;

    axios
      .get(`${API_BASE_URL}/usuario/${usuario.id_usuario}/perfil`)
      .then((res) => {
        if (res.data && res.data.usuario) {
          setPerfil(res.data.usuario);
          setNombres(res.data.usuario.nombres || '');
          setApellidos(res.data.usuario.apellidos || '');
          localStorage.setItem('usuario', JSON.stringify(res.data.usuario));
          if (onUsuarioActualizado) onUsuarioActualizado(res.data.usuario);
        }
      })
      .catch((err) => console.log('Aviso perfil:', err.message));

    // Cargar estadísticas
    axios
      .get(`${API_BASE_URL}/usuario/${usuario.id_usuario}/estadisticas`)
      .then((res) => setStats(res.data))
      .catch((err) => console.log('Aviso stats:', err.message));

    // Cargar catálogo de datos académicos (carreras y semestres, caché de sesión 30 min)
    fetchConCacheSesion('unimap_cat_academicos', `${API_BASE_URL}/datos-academicos`, 30 * 60 * 1000)
      .then((data) => {
        if (data) {
          setCarreras(data.carreras || []);
          setSemestres(data.semestres || []);
        }
      })
      .catch((err) => console.log('Aviso carreras:', err.message));

    // Cargar estado de solicitud de rol administrativo
    axios
      .get(`${API_BASE_URL}/usuario/${usuario.id_usuario}/estado-solicitud-administrativo`)
      .then((res) => {
        if (res.data) {
          setSolicitudAdmin(res.data.solicitud);
          if (res.data.datos_administrativo) {
            setPerfil((prev) => ({
              ...prev,
              cargo: res.data.datos_administrativo.cargo,
              dependencia: res.data.datos_administrativo.dependencia,
              telefono_extension: res.data.datos_administrativo.telefono_extension,
              correo_institucional: res.data.datos_administrativo.correo_institucional || prev.correo_institucional,
            }));
          }
        }
      })
      .catch((err) => console.log('Aviso estado admin:', err.message));
  }, [usuario?.id_usuario, onUsuarioActualizado]);

  // Sugerencia de correo institucional según formato ITFIP:
  // 1ª letra del primer nombre + primer apellido + 2 últimos dígitos de la CC + @itfip.edu.co
  const correoSugerido = (() => {
    const normalizar = (str) =>
      (str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

    // 1. Primera letra del primer nombre (ej: "Juan Carlos" -> "j")
    const nombreCompleto = (nombres || perfil.nombres || usuario?.nombres || '').trim();
    const primerNombre = nombreCompleto.split(/\s+/)[0] || '';
    const inicialNombre = normalizar(primerNombre).replace(/[^a-z0-9]/g, '').charAt(0) || 'e';

    // 2. Primer apellido (ej: "Hernández Pérez" -> "hernandez")
    const apellidoCompleto = (apellidos || perfil.apellidos || usuario?.apellidos || '').trim();
    const primerApellido = apellidoCompleto.split(/\s+/)[0] || '';
    const apellidoLimpio = normalizar(primerApellido).replace(/[^a-z0-9]/g, '') || 'estudiante';

    // 3. Dos últimos dígitos del número de documento / CC (ej: "1110594371" -> "71")
    const numDoc = String(perfil.numero_documento || usuario?.numero_documento || '').replace(/\D/g, '');
    const ultimosDosCC = numDoc.length >= 2 ? numDoc.slice(-2) : (numDoc || '00');

    return `${inicialNombre}${apellidoLimpio}${ultimosDosCC}@itfip.edu.co`;
  })();

  // 2. Guardar edición de nombres / apellidos
  const handleGuardarCambios = async (e) => {
    e.preventDefault();
    setMensaje('');
    setError('');

    if (!nombres.trim() || !apellidos.trim()) {
      setError('Nombres y apellidos son requeridos.');
      return;
    }

    setGuardando(true);
    try {
      const response = await axios.put(`${API_BASE_URL}/usuario/${usuario.id_usuario}`, {
        nombres: nombres.trim(),
        apellidos: apellidos.trim(),
      });

      if (response.data && response.data.usuario) {
        setPerfil(response.data.usuario);
        localStorage.setItem('usuario', JSON.stringify(response.data.usuario));
        if (onUsuarioActualizado) onUsuarioActualizado(response.data.usuario);
        setMensaje('Datos actualizados con éxito.');
        setEditando(false);
      }
    } catch (err) {
      console.error('Error al actualizar:', err);
      setError('No se pudo guardar la información.');
    } finally {
      setGuardando(false);
    }
  };

  // 3. Solicitar cambio de rol a Estudiante
  const handleSolicitarRolEstudiante = async (e) => {
    e.preventDefault();
    setMensajeExitoRol('');
    setErrorRol('');

    const correoLimpio = correoInst.trim().toLowerCase();

    if (!correoLimpio) {
      setErrorRol('Por favor ingresa tu correo institucional.');
      return;
    }

    if (!/^[a-zA-Z0-9._%+-]+@(itfip|uniespinal)\.edu\.co$/i.test(correoLimpio)) {
      setErrorRol('El correo debe pertenecer al dominio institucional @itfip.edu.co o @uniespinal.edu.co');
      return;
    }

    if (!carreraSeleccionada) {
      setErrorRol('Por favor selecciona tu carrera o programa académico.');
      return;
    }

    if (!semestreSeleccionado) {
      setErrorRol('Por favor selecciona tu semestre actual.');
      return;
    }

    setSolicitandoRol(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/usuario/solicitar-cambio-rol`, {
        id_usuario: perfil.id_usuario,
        correo_institucional: correoLimpio,
        id_carrera: parseInt(carreraSeleccionada, 10),
        id_semestre: parseInt(semestreSeleccionado, 10),
      });

      if (res.data) {
        setMensajeExitoRol(res.data.mensaje || 'Enlace de verificación enviado a tu correo institucional.');
        if (res.data.usuario) {
          setPerfil(res.data.usuario);
          localStorage.setItem('usuario', JSON.stringify(res.data.usuario));
          if (onUsuarioActualizado) onUsuarioActualizado(res.data.usuario);
        }
      }
    } catch (err) {
      console.error('Error al solicitar rol:', err);
      setErrorRol(err.response?.data?.mensaje || 'No fue posible enviar la solicitud de cambio de rol.');
    } finally {
      setSolicitandoRol(false);
    }
  };

  const handleSolicitarRolAdministrativo = async (e) => {
    e.preventDefault();
    setMensajeAdmin('');
    setErrorAdmin('');

    const correoLimpio = correoAdmin.trim().toLowerCase();
    if (correoLimpio && !/^[a-zA-Z0-9._%+-]+@(itfip|uniespinal)\.edu\.co$/i.test(correoLimpio)) {
      setErrorAdmin('Si ingresas un correo institucional, debe pertenecer al dominio @itfip.edu.co o @uniespinal.edu.co');
      return;
    }

    setEnviandoAdmin(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/usuario/solicitar-cambio-administrativo`, {
        id_usuario: perfil.id_usuario,
        correo_institucional: correoLimpio || undefined,
      });

      if (res.data) {
        setMensajeAdmin(res.data.mensaje || 'Solicitud enviada con éxito.');
        if (res.data.solicitud) {
          setSolicitudAdmin(res.data.solicitud);
        }
      }
    } catch (err) {
      console.error('Error al solicitar rol administrativo:', err);
      setErrorAdmin(err.response?.data?.mensaje || 'No fue posible enviar la solicitud.');
    } finally {
      setEnviandoAdmin(false);
    }
  };

  const esEstudiante = perfil.nombre_tipo === 'Estudiante' || perfil.tipo_usuario === 2;
  const esAdministrativo = perfil.nombre_tipo === 'Administrativo' || perfil.tipo_usuario === 3;

  return (
    <div
      className={`panelDatosOverlay ${guiaActiva ? 'guiaBackdropActivo' : ''}`}
      onClick={(e) => {
        if (guiaActiva && esObligatorio) return;
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <div
        className={`panelDatosCard ${guiaActiva ? 'guiaModoActivo' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera del Panel */}
        <div className="panelDatosHeader">
          <div className="avatarGroup">
            <div className={`avatarCircle ${esEstudiante ? 'estudiante' : (esAdministrativo ? 'administrativo' : '')}`}>
              {esEstudiante ? <GraduationCap size={26} /> : (esAdministrativo ? <Briefcase size={26} /> : <User size={26} />)}
            </div>
            <div>
              <h3>{perfil.nombres} {perfil.apellidos}</h3>
              <span className={`badgeRol ${esEstudiante ? 'estudiante' : (esAdministrativo ? 'administrativo' : 'general')}`}>
                {esEstudiante 
                  ? (perfil.es_provisional_primer_semestre ? '🎓 Estudiante Provisional (1er Sem.)' : '🎓 Estudiante ITFIP') 
                  : (esAdministrativo ? '💼 Administrativo ITFIP' : '👤 Usuario General / Visitante')}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className={`btnReabrirGuia ${guiaActiva ? 'activa' : ''}`}
              onClick={handleReabrirGuia}
              title="Consultar la Guía Virtual de Camelia"
            >
              <Sparkles size={14} className={guiaActiva ? 'iconoChispasGirando' : ''} />
              <span>Guía Virtual</span>
            </button>

            <button
              type="button"
              className={`btnClosePanel ${guiaActiva && esObligatorio ? 'disabled' : ''}`}
              onClick={() => {
                if (guiaActiva && esObligatorio) return;
                onCerrar();
              }}
              title={guiaActiva && esObligatorio ? 'Completa el recorrido guiado para continuar' : 'Volver al Mapa'}
              disabled={guiaActiva && esObligatorio}
            >
              {guiaActiva && esObligatorio ? <Sparkles size={16} /> : <X size={18} />}
            </button>
          </div>
        </div>

        {/* Pestañas de Navegación del Panel */}
        <div style={{
          display: 'flex',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          backgroundColor: 'rgba(15, 23, 42, 0.6)',
          padding: '4px 16px 0 16px',
          gap: '8px'
        }}>
          <button
            type="button"
            onClick={() => setTabActiva('perfil')}
            style={{
              flex: 1,
              padding: '10px 10px',
              backgroundColor: 'transparent',
              color: tabActiva === 'perfil' ? '#38bdf8' : '#94a3b8',
              border: 'none',
              borderBottom: tabActiva === 'perfil' ? '2px solid #38bdf8' : '2px solid transparent',
              fontWeight: 600,
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <User size={15} />
            <span>Mi Perfil</span>
          </button>

          <button
            type="button"
            onClick={() => setTabActiva('estudiante')}
            className={guiaActiva && pasoActual === 4 ? 'guiaTabResaltada' : ''}
            style={{
              flex: 1,
              padding: '10px 10px',
              backgroundColor: 'transparent',
              color: tabActiva === 'estudiante' ? '#10b981' : '#94a3b8',
              border: 'none',
              borderBottom: tabActiva === 'estudiante' ? '2px solid #10b981' : '2px solid transparent',
              fontWeight: 600,
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <GraduationCap size={16} />
            <span>{esEstudiante ? 'Estudiante' : 'Como Estudiante'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTabActiva('administrativo')}
            style={{
              flex: 1,
              padding: '10px 10px',
              backgroundColor: 'transparent',
              color: tabActiva === 'administrativo' ? '#f59e0b' : '#94a3b8',
              border: 'none',
              borderBottom: tabActiva === 'administrativo' ? '2px solid #f59e0b' : '2px solid transparent',
              fontWeight: 600,
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <Briefcase size={15} />
            <span>{esAdministrativo ? 'Administrativo' : 'Como Administrativo'}</span>
          </button>
        </div>

        {/* PESTAÑA 1: MI PERFIL */}
        <div style={{ padding: '20px', display: tabActiva === 'perfil' ? 'block' : 'none' }}>
            {mensaje && (
              <div className="alertSuccess" style={{ margin: '0 0 16px 0' }}>
                <Check size={16} />
                <span>{mensaje}</span>
              </div>
            )}

            {error && (
              <div className="alertError" style={{ margin: '0 0 16px 0' }}>
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            {editando ? (
              <form onSubmit={handleGuardarCambios} className={`formEdicionDatos ${guiaActiva && pasoActual === 2 ? 'guiaFormEdicionActivo' : ''}`}>
                <div className="inputGroup">
                  <label>Nombres</label>
                  <input
                    type="text"
                    value={nombres}
                    onChange={(e) => setNombres(e.target.value)}
                    disabled={guardando}
                    className={guiaActiva && pasoActual === 2 ? 'guiaInputResaltado' : ''}
                    required
                  />
                </div>

                <div className="inputGroup">
                  <label>Apellidos</label>
                  <input
                    type="text"
                    value={apellidos}
                    onChange={(e) => setApellidos(e.target.value)}
                    disabled={guardando}
                    className={guiaActiva && pasoActual === 2 ? 'guiaInputResaltado' : ''}
                    required
                  />
                </div>

                <div className="btnGroupEdicion">
                  <button
                    type="submit"
                    className={`btnGuardarDatos ${guiaActiva && pasoActual === 2 ? 'guiaBotonResaltado' : ''}`}
                    disabled={guardando}
                  >
                    <Check size={16} />
                    <span>{guardando ? 'Guardando...' : 'Guardar Cambios'}</span>
                  </button>
                  <button
                    type="button"
                    className="btnCancelarEdicion"
                    onClick={() => setEditando(false)}
                    disabled={guardando}
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            ) : (
              <div className="datosGridInfo">
                <div className={`seccionDatosItem ${guiaActiva && pasoActual === 1 ? 'guiaElementoResaltado' : (guiaActiva && pasoActual !== 0 && pasoActual !== 1 ? 'guiaElementoAtenuado' : '')}`}>
                  <div className="itemRow">
                    <IdCard size={18} color="var(--primary-map)" />
                    <div>
                      <small>Documento de Identidad</small>
                      <b>{perfil.numero_documento || 'No registrado'}</b>
                    </div>
                  </div>

                  <div className="itemRow">
                    <User size={18} color="var(--primary-uni)" />
                    <div>
                      <small>Código / ID de Usuario</small>
                      <code>{perfil.id_usuario || 'unimap...'}</code>
                    </div>
                  </div>
                </div>

                {/* Estadísticas personales */}
                {stats && (
                  <div className={`seccionStatsUser ${guiaActiva && pasoActual === 3 ? 'guiaElementoResaltado' : (guiaActiva && pasoActual !== 0 && pasoActual !== 3 ? 'guiaElementoAtenuado' : '')}`}>
                    <div className="statMiniCard">
                      <span>Sesiones</span>
                      <b>{stats.total_sesiones || 1}</b>
                    </div>
                    <div className="statMiniCard">
                      <span>Recorridos</span>
                      <b>{stats.total_recorridos || 0}</b>
                    </div>
                    {stats.bloque_top && (
                      <div className="statMiniCard">
                        <span>Bloque Frecuente</span>
                        <b>{stats.bloque_top.bloque}</b>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  className={`btnEditarPerfil ${guiaActiva && pasoActual === 2 ? 'guiaBotonResaltado' : (guiaActiva && pasoActual !== 0 && pasoActual !== 2 ? 'guiaElementoAtenuado' : '')}`}
                  onClick={() => setEditando(true)}
                >
                  <Edit2 size={15} />
                  <span>Editar Nombres y Apellidos</span>
                </button>
              </div>
            )}
          </div>

        {/* PESTAÑA 2: ACTIVACIÓN Y GESTIÓN DE ROL ESTUDIANTE */}
        <div style={{ padding: '20px', display: tabActiva === 'estudiante' ? 'block' : 'none' }}>
            {esEstudiante ? (
              <div style={{
                backgroundColor: '#1e293b',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                borderRadius: '12px',
                padding: '18px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#10b981', marginBottom: '14px' }}>
                  <CheckCircle2 size={20} />
                  <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Estudiante ITFIP Verificado</h4>
                </div>

                <div className="seccionDatosItem academico" style={{ margin: 0, border: 'none', background: 'transparent', padding: 0 }}>
                  <div className="itemRow" style={{ marginBottom: '10px' }}>
                    <GraduationCap size={18} color="#10b981" />
                    <div>
                      <small>Programa Académico</small>
                      <b>{perfil.nombre_carrera || 'Ingeniería de Sistemas'}</b>
                    </div>
                  </div>

                  <div className="itemRow" style={{ marginBottom: '10px' }}>
                    <Calendar size={18} color="#10b981" />
                    <div>
                      <small>Semestre Activo</small>
                      <b>{perfil.nombre_semestre || 'Semestre Actual'}</b>
                    </div>
                  </div>

                  {perfil.correo_institucional && (
                    <div className="itemRow">
                      <Mail size={18} color="#10b981" />
                      <div>
                        <small>Correo Institucional</small>
                        <b style={{ color: '#38bdf8' }}>{perfil.correo_institucional}</b>
                      </div>
                    </div>
                  )}
                </div>

                <div style={{
                  marginTop: '16px',
                  padding: '12px',
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  borderRadius: '8px',
                  fontSize: '0.84rem',
                  color: '#a7f3d0',
                  lineHeight: '1.5'
                }}>
                  ✅ Tienes acceso total a todos los <strong>salones, aulas de clase, laboratorios y bloques</strong> del campus 3D.
                </div>

                {perfil.es_provisional_primer_semestre && (
                  <div style={{
                    marginTop: '12px',
                    padding: '12px',
                    backgroundColor: 'rgba(245, 158, 11, 0.15)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    borderRadius: '8px',
                    fontSize: '0.84rem',
                    color: '#fde68a',
                    lineHeight: '1.5'
                  }}>
                    ⏳ <strong>Acceso Provisional de 1er Semestre (1 Semana):</strong> Recuerda que debes ingresar a tu correo institucional y activar tu cuenta antes del <strong>{perfil.fecha_limite_primer_semestre ? new Date(perfil.fecha_limite_primer_semestre).toLocaleString() : 'fin del plazo'}</strong>. Si no lo activas, tu rol volverá automáticamente a General y no podrás volver a solicitar este plazo especial.
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div style={{
                  backgroundColor: 'rgba(37, 99, 235, 0.12)',
                  border: '1px solid rgba(37, 99, 235, 0.25)',
                  borderRadius: '10px',
                  padding: '14px',
                  marginBottom: '16px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#60a5fa', marginBottom: '6px' }}>
                    <Sparkles size={16} />
                    <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700 }}>Activar Rol de Estudiante</h4>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: '#cbd5e1', lineHeight: '1.45' }}>
                    Vincula tu correo institucional de estudiante (<strong>@itfip.edu.co</strong> o <strong>@uniespinal.edu.co</strong>) para desbloquear el acceso a salones de clase y laboratorios en el mapa 3D.
                  </p>
                </div>

                {mensajeExitoRol && (
                  <div className="alertSuccess" style={{ margin: '0 0 16px 0' }}>
                    <Check size={16} />
                    <span>{mensajeExitoRol}</span>
                  </div>
                )}

                {errorRol && (
                  <div className="alertError" style={{ margin: '0 0 16px 0' }}>
                    <AlertCircle size={16} />
                    <span>{errorRol}</span>
                  </div>
                )}

                <form onSubmit={handleSolicitarRolEstudiante} className={guiaActiva && pasoActual === 4 ? 'guiaFormEstudianteResaltado' : ''}>
                  <div className="inputGroup" style={{ marginBottom: '14px' }}>
                    <label style={{ fontSize: '0.84rem', color: '#cbd5e1', marginBottom: '4px', display: 'block' }}>
                      Carrera o Programa Académico *
                    </label>
                    <select
                      value={carreraSeleccionada}
                      onChange={(e) => setCarreraSeleccionada(e.target.value)}
                      required
                      className={guiaActiva && pasoActual === 4 ? 'guiaInputResaltado' : ''}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        backgroundColor: '#1e293b',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        borderRadius: '8px',
                        color: '#f8fafc',
                        fontSize: '0.88rem'
                      }}
                    >
                      <option value="">-- Selecciona tu carrera --</option>
                      {carreras.map((c) => (
                        <option key={c.id_carrera} value={c.id_carrera}>
                          {c.carrera}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="inputGroup" style={{ marginBottom: '14px' }}>
                    <label style={{ fontSize: '0.84rem', color: '#cbd5e1', marginBottom: '4px', display: 'block' }}>
                      Semestre Actual *
                    </label>
                    <select
                      value={semestreSeleccionado}
                      onChange={(e) => setSemestreSeleccionado(e.target.value)}
                      required
                      className={guiaActiva && pasoActual === 4 ? 'guiaInputResaltado' : ''}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        backgroundColor: '#1e293b',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        borderRadius: '8px',
                        color: '#f8fafc',
                        fontSize: '0.88rem'
                      }}
                    >
                      <option value="">-- Selecciona tu semestre --</option>
                      {semestres.map((s) => (
                        <option key={s.id_semestres} value={s.id_semestres}>
                          {s.semestre}
                        </option>
                      ))}
                    </select>

                    {parseInt(semestreSeleccionado, 10) === 1 && (
                      <div style={{
                        marginTop: '8px',
                        padding: '10px 12px',
                        backgroundColor: perfil.primer_semestre_usado ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                        border: `1px solid ${perfil.primer_semestre_usado ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`,
                        borderRadius: '6px',
                        fontSize: '0.8rem',
                        color: perfil.primer_semestre_usado ? '#fca5a5' : '#6ee7b7',
                        lineHeight: '1.4'
                      }}>
                        {perfil.primer_semestre_usado ? (
                          <span>⚠️ <strong>Aviso:</strong> Ya has utilizado tu oportunidad única de plazo especial de 1 semana para 1er semestre. Deberás verificar con tu correo institucional en el tiempo regular.</span>
                        ) : (
                          <span>🎉 <strong>Beneficio de 1er Semestre:</strong> Dispondrás de un plazo especial de <strong>1 semana (7 días)</strong> para activar tu correo institucional y verificar tu cuenta, con <strong>acceso provisional inmediato a salones</strong>. Oportunidad válida por <strong>única vez</strong>.</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="inputGroup" style={{ marginBottom: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <label style={{ fontSize: '0.84rem', color: '#cbd5e1' }}>
                        Correo Institucional *
                      </label>
                      <button
                        type="button"
                        onClick={() => setCorreoInst(correoSugerido)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#38bdf8',
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                          padding: 0,
                          textDecoration: 'underline'
                        }}
                      >
                        Sugerir: {correoSugerido}
                      </button>
                    </div>
                    <input
                      type="email"
                      placeholder={`Ej: ${correoSugerido}`}
                      value={correoInst}
                      onChange={(e) => setCorreoInst(e.target.value)}
                      required
                      className={guiaActiva && pasoActual === 4 ? 'guiaInputResaltado' : ''}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        backgroundColor: '#1e293b',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        borderRadius: '8px',
                        color: '#f8fafc',
                        fontSize: '0.88rem'
                      }}
                    />
                    <small style={{ display: 'block', marginTop: '6px', fontSize: '0.74rem', color: '#94a3b8' }}>
                      Estructura institucional: 1ª letra de tu nombre + 1er apellido + 2 últimos dígitos de tu documento + @itfip.edu.co
                    </small>
                  </div>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.78rem',
                    color: '#94a3b8',
                    marginBottom: '18px'
                  }}>
                    <Clock size={13} color="#f59e0b" />
                    <span>
                      {parseInt(semestreSeleccionado, 10) === 1 && !perfil.primer_semestre_usado ? (
                        <>Plazo especial de 1er semestre: <strong>1 semana (7 días)</strong> para activar y verificar tu correo.</>
                      ) : (
                        <>El enlace enviado a tu correo caducará en <strong>5 minutos</strong>.</>
                      )}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={solicitandoRol}
                    className={`btnSolicitarRolSubmit ${guiaActiva && pasoActual === 4 ? 'guiaBotonResaltado' : ''}`}
                    style={{
                      width: '100%',
                      padding: '12px',
                      backgroundColor: '#10b981',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 600,
                      fontSize: '0.92rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)'
                    }}
                  >
                    <Send size={16} />
                    <span>{solicitandoRol ? 'Enviando enlace...' : 'Enviar Enlace de Verificación'}</span>
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* PESTAÑA 3: ACTIVACIÓN Y GESTIÓN DE ROL ADMINISTRATIVO */}
          <div style={{ padding: '20px', display: tabActiva === 'administrativo' ? 'block' : 'none' }}>
            {esAdministrativo ? (
              <div style={{
                backgroundColor: '#1e293b',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                borderRadius: '12px',
                padding: '18px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#f59e0b', marginBottom: '14px' }}>
                  <CheckCircle2 size={20} />
                  <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Personal Administrativo ITFIP</h4>
                </div>

                <p style={{ color: '#94a3b8', fontSize: '0.85rem', margin: '0 0 16px 0', lineHeight: '1.4' }}>
                  Tu rol de funcionario administrativo se encuentra activo y autorizado por la institución.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
                  <div style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)', padding: '12px 14px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                    <small style={{ color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Cargo Institucional</small>
                    <div style={{ color: '#f8fafc', fontSize: '0.95rem', fontWeight: 600, marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Briefcase size={15} color="#f59e0b" />
                      <span>{perfil.cargo || 'Funcionario Administrativo'}</span>
                    </div>
                  </div>

                  <div style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)', padding: '12px 14px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                    <small style={{ color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Dependencia / Oficina</small>
                    <div style={{ color: '#f8fafc', fontSize: '0.95rem', fontWeight: 600, marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Building2 size={15} color="#38bdf8" />
                      <span>{perfil.dependencia || 'Administración Central'}</span>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)', padding: '12px 14px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                      <small style={{ color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase' }}>Correo Institucional</small>
                      <div style={{ color: '#38bdf8', fontSize: '0.85rem', fontWeight: 500, marginTop: '2px', wordBreak: 'break-all' }}>
                        {perfil.correo_institucional || 'No asignado'}
                      </div>
                    </div>

                    <div style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)', padding: '12px 14px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                      <small style={{ color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase' }}>Extensión Telefónica</small>
                      <div style={{ color: '#f8fafc', fontSize: '0.9rem', fontWeight: 600, marginTop: '2px' }}>
                        {perfil.telefono_extension ? `Ext. ${perfil.telefono_extension}` : 'N/A'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <div style={{ marginBottom: '16px' }}>
                  <h4 style={{ margin: '0 0 6px 0', fontSize: '1rem', fontWeight: 700, color: '#f8fafc' }}>
                    Activar Rol de Administrativo
                  </h4>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: '#94a3b8', lineHeight: '1.4' }}>
                    Si eres funcionario o personal administrativo del ITFIP, solicita aquí tu vinculación. El Administrador verificará tu cédula y nombres contra la nómina oficial para autorizar tu rol.
                  </p>
                </div>

                {mensajeAdmin && (
                  <div className="alertSuccess" style={{ margin: '0 0 16px 0' }}>
                    <Check size={16} />
                    <span>{mensajeAdmin}</span>
                  </div>
                )}

                {errorAdmin && (
                  <div className="alertError" style={{ margin: '0 0 16px 0' }}>
                    <AlertCircle size={16} />
                    <span>{errorAdmin}</span>
                  </div>
                )}

                {solicitudAdmin?.estado === 'pendiente' ? (
                  <div style={{
                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                    borderRadius: '10px',
                    padding: '16px',
                    color: '#fef3c7'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#f59e0b', fontWeight: 700, marginBottom: '6px' }}>
                      <Clock size={18} />
                      <span>Solicitud en Proceso de Verificación</span>
                    </div>
                    <p style={{ margin: '0 0 10px 0', fontSize: '0.85rem', color: '#fde68a', lineHeight: '1.4' }}>
                      Tu solicitud de cambio a rol <strong>Administrativo</strong> ya fue enviada. El administrador revisará tu número de documento ({perfil.numero_documento}) y nombre en la nómina oficial para autorizar tu cuenta.
                    </p>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                      Fecha de solicitud: {new Date(solicitudAdmin.fecha_solicitud).toLocaleString('es-CO')}
                    </div>
                  </div>
                ) : (
                  <div>
                    {solicitudAdmin?.estado === 'rechazada' && (
                      <div style={{
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        borderRadius: '8px',
                        padding: '12px',
                        marginBottom: '16px',
                        color: '#fca5a5',
                        fontSize: '0.85rem'
                      }}>
                        <strong>⚠️ Solicitud rechazada anteriormente:</strong> {solicitudAdmin.motivo_rechazo || 'No se encontró en la nómina oficial.'} Puedes verificar tus datos y reenviar la solicitud.
                      </div>
                    )}

                    <form onSubmit={handleSolicitarRolAdministrativo}>
                      <div className="inputGroup" style={{ marginBottom: '14px' }}>
                        <label style={{ fontSize: '0.84rem', color: '#cbd5e1', marginBottom: '4px', display: 'block' }}>
                          Documento de Identidad (Registrado)
                        </label>
                        <input
                          type="text"
                          value={perfil.numero_documento || ''}
                          disabled
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            backgroundColor: 'rgba(15, 23, 42, 0.7)',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
                            borderRadius: '8px',
                            color: '#94a3b8',
                            fontSize: '0.88rem'
                          }}
                        />
                      </div>

                      <div className="inputGroup" style={{ marginBottom: '14px' }}>
                        <label style={{ fontSize: '0.84rem', color: '#cbd5e1', marginBottom: '4px', display: 'block' }}>
                          Funcionario Solicitante
                        </label>
                        <input
                          type="text"
                          value={`${perfil.nombres || ''} ${perfil.apellidos || ''}`.trim()}
                          disabled
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            backgroundColor: 'rgba(15, 23, 42, 0.7)',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
                            borderRadius: '8px',
                            color: '#94a3b8',
                            fontSize: '0.88rem'
                          }}
                        />
                      </div>

                      <div className="inputGroup" style={{ marginBottom: '18px' }}>
                        <label style={{ fontSize: '0.84rem', color: '#cbd5e1', marginBottom: '4px', display: 'block' }}>
                          Correo Institucional (Opcional)
                        </label>
                        <input
                          type="email"
                          placeholder="ejemplo@itfip.edu.co"
                          value={correoAdmin}
                          onChange={(e) => setCorreoAdmin(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            backgroundColor: '#1e293b',
                            border: '1px solid rgba(255, 255, 255, 0.15)',
                            borderRadius: '8px',
                            color: '#f8fafc',
                            fontSize: '0.88rem'
                          }}
                        />
                        <span style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px', display: 'block' }}>
                          Si dejas este campo vacío, se usará el correo asociado a tu cuenta general.
                        </span>
                      </div>

                      <button
                        type="submit"
                        disabled={enviandoAdmin}
                        style={{
                          width: '100%',
                          padding: '12px',
                          backgroundColor: '#f59e0b',
                          color: '#0f172a',
                          border: 'none',
                          borderRadius: '8px',
                          fontWeight: 700,
                          fontSize: '0.92rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)'
                        }}
                      >
                        <Briefcase size={16} />
                        <span>{enviandoAdmin ? 'Enviando Solicitud...' : 'Enviar Solicitud de Cambio de Rol'}</span>
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Componente Modular de Guía Virtual (Camelia) FUERA de panelDatosCard */}
        <ManualUsuario
          pasos={PASOS_GUIA_DATOS}
          pasoActual={pasoActual}
          onSiguiente={handleSiguientePaso}
          onAnterior={handleAnteriorPaso}
          onFinalizar={handleFinalizarGuia}
          onOmitir={() => {
            if (!esObligatorio) {
              setGuiaActiva(false);
              setEditando(false);
              setTabActiva('perfil');
            }
          }}
          esObligatorio={esObligatorio}
          visible={guiaActiva}
        />
      </div>
  );
}
