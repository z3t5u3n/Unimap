import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  Compass,
  Loader2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Eye,
  Pause,
  Play,
  Square,
  Network,
  Footprints,
  CheckCircle2,
  FastForward,
  Zap,
  Sparkles,
  Navigation,
  SlidersHorizontal,
  ChevronUp,
  ChevronDown
} from 'lucide-react';
import PanelConfiguracionMapa, {
  AJUSTES_PREDETERMINADOS,
  PRESETS_CONFIG
} from './PanelConfiguracionMapa';
import { poiGraphService } from '../services/POIGraphService';
import { poiLibraryService } from '../services/POILibraryService';
import { prepararCacheThreeJS } from '../services/cacheCampus3D';

// Coordenadas fijas de la Portería Principal (nodo POIs a la altura del centro de los POIs)
const POI_ENTRADA_COORDS = {
  x: 176.023,
  y: 1.15,
  z: 245.385,
  initialYaw: -142.1, // Ángulo en grados hacia el interior de la avenida del campus
  initialPitch: 1.5   // Inclinación visual natural
};

const SETTINGS_VERSION = 'unimap_v18_gltf_completo_particionado_texturas_optimizadas';

// Calcula dinámicamente la distancia máxima de corte de la cámara (Far Plane)
// A niebla máxima (50.0 / 0.0050), camera.far se recorta a 180m (140m en móvil) descartando la geometría oculta.
// A medida que el usuario reduce la niebla (75%, 50%, etc.), la distancia de dibujo se expande hasta 650m (260m en móvil).
const calcularFarPlanePorNiebla = (densidad, nieblaHabilitada, esMovil) => {
  const maxFar = esMovil ? 260 : 650;
  if (!nieblaHabilitada) return maxFar;
  const minFar = esMovil ? 140 : 180;
  const d = Math.max(0.0004, Math.min(0.0050, densidad ?? 0.0050));
  const t = (d - 0.0004) / (0.0050 - 0.0004);
  const farCalculado = maxFar - t * (maxFar - minFar);
  return Math.round(farCalculado);
};

const detectarDispositivoMovil = () => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const esMovilPorUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const tieneTouch = typeof window !== 'undefined' && ('ontouchstart' in window || (navigator.maxTouchPoints && navigator.maxTouchPoints > 0));
  const esPantallaPequena = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) <= 850;
  return esMovilPorUA || (tieneTouch && esPantallaPequena) || (tieneTouch && /Macintosh/i.test(ua));
};

const obtenerAjustesIniciales = () => {
  try {
    const versionGuardada = localStorage.getItem('unimap_settings_version');
    if (versionGuardada !== SETTINGS_VERSION) {
      localStorage.setItem('unimap_settings_version', SETTINGS_VERSION);
      const defaults = { ...AJUSTES_PREDETERMINADOS };
      localStorage.setItem('unimap_graphics_settings', JSON.stringify(defaults));
      return defaults;
    }
    const guardados = localStorage.getItem('unimap_graphics_settings');
    if (guardados) {
      const parsed = JSON.parse(guardados);
      return { ...AJUSTES_PREDETERMINADOS, ...parsed };
    }
  } catch (e) {
    console.warn('Error leyendo unimap_graphics_settings:', e);
  }
  return { ...AJUSTES_PREDETERMINADOS };
};

export default function VisorCampus3D({
  onCargaCompleta,
  destinoActivo,
  puntoInicio,
  onReorientar,
  temporadaActiva,
  onNavegandoChange,
  accionesExtra,
  claseControl3D = '',
  claseBadgePanoramico = '',
  claseRecorrido = '',
  visorApiRef = null
}) {
  const mountRef = useRef(null);
  const snowPointsRef = useRef(null);
  const progressBarRef = useRef(null);
  const badgeTextRef = useRef(null);
  const [temporadaNavidena, setTemporadaNavidena] = useState(() => {
    const guardado = localStorage.getItem('unimap_temporada_activa');
    return guardado === null ? true : guardado === 'true';
  });
  const temporadaRef = useRef(temporadaNavidena);

  useEffect(() => {
    temporadaRef.current = temporadaNavidena;
  }, [temporadaNavidena]);

  useEffect(() => {
    if (typeof temporadaActiva === 'boolean') {
      setTemporadaNavidena(temporadaActiva);
      temporadaRef.current = temporadaActiva;
      if (snowPointsRef.current) {
        snowPointsRef.current.visible = temporadaActiva;
      }
    }
  }, [temporadaActiva]);
  const [progresoCarga, setProgresoCarga] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(null);
  const [desdeCache, setDesdeCache] = useState(false);
  const [subtituloCarga, setSubtituloCarga] = useState('Inicializando red de 3.025 POIs y muros de colisión');

  // Estados de navegación cinemática y recorrido de grafos
  const [rutaCalculada, setRutaCalculada] = useState(null);
  const [navegando, setNavegando] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [progresoRecorrido, setProgresoRecorrido] = useState(0);
  const [haLlegado, setHaLlegado] = useState(false);
  // Estado para colapsar el letrero de ruta en móviles a solo los botones
  const [panelMinimizado, setPanelMinimizado] = useState(() => detectarDispositivoMovil());

  // Notificar al componente padre cuando cambie el estado de navegación
  useEffect(() => {
    if (onNavegandoChange) {
      onNavegandoChange(navegando);
    }
  }, [navegando, onNavegandoChange]);

  // En móviles, colapsar automáticamente el letrero al iniciar el recorrido para despejar la vista
  useEffect(() => {
    if (navegando && detectarDispositivoMovil()) {
      setPanelMinimizado(true);
    }
  }, [navegando]);

  // Al llegar al destino, expandir para mostrar el aviso de éxito en 360°
  useEffect(() => {
    if (haLlegado) {
      setPanelMinimizado(false);
    }
  }, [haLlegado]);

  const [mostrarRedGrafos, setMostrarRedGrafos] = useState(false);
  const [ajustesGraficos, setAjustesGraficos] = useState(obtenerAjustesIniciales);
  const [mostrarConfiguracion, setMostrarConfiguracion] = useState(false);
  const [triggerGuiaConfig, setTriggerGuiaConfig] = useState(0);
  const [calidadUltra, setCalidadUltra] = useState(() => {
    const init = obtenerAjustesIniciales();
    return init.modoUltra !== undefined ? init.modoUltra : false;
  }); // Modo Ultra Fotorrealista (Cycles / EEVEE Look)
  const [nodoActualCamara, setNodoActualCamara] = useState('POIs'); // Nodo activo en marcha manual
  const [dandoPaso, setDandoPaso] = useState(false);

  const aplicarAjusteEnEscenaRef = useRef(null);
  const aplicarAjustesMasivosRef = useRef(null);
  const ajustesGraficosRef = useRef(ajustesGraficos);

  useEffect(() => {
    ajustesGraficosRef.current = ajustesGraficos;
  }, [ajustesGraficos]);

  // Referencias para invocar acciones desde la UI
  const recentrarRef = useRef(null);
  const zoomInRef = useRef(null);
  const zoomOutRef = useRef(null);
  const orientarDestinoRef = useRef(null);
  const pausarRecorridoRef = useRef(null);
  const detenerRecorridoRef = useRef(null);
  const saltarDestinoRef = useRef(null);
  const toggleRedGrafosRef = useRef(null);
  const toggleCalidadRef = useRef(null);
  const teletransportarPuntoInicioRef = useRef(null);
  const darPasoManualRef = useRef(null);

  // Exponer API del Visor hacia el componente padre para demostraciones y automatización
  useEffect(() => {
    if (visorApiRef) {
      visorApiRef.current = {
        darPasoManual: (target) => darPasoManualRef.current && darPasoManualRef.current(target),
        pausarRecorrido: () => pausarRecorridoRef.current && pausarRecorridoRef.current(),
        detenerRecorrido: () => detenerRecorridoRef.current && detenerRecorridoRef.current(),
        saltarDestino: (dest) => saltarDestinoRef.current && saltarDestinoRef.current(dest),
        recentrar: () => recentrarRef.current && recentrarRef.current(),
        teletransportarInicio: (punto) => teletransportarPuntoInicioRef.current && teletransportarPuntoInicioRef.current(punto),
        abrirConfiguracionConGuia: () => {
          setMostrarConfiguracion(true);
          setTriggerGuiaConfig(Date.now());
        }
      };
    }
  }, [visorApiRef]);

  // Referencias para callbacks, destino y punto de inicio sin reiniciar WebGL
  const onCargaCompletaRef = useRef(onCargaCompleta);
  const onReorientarRef = useRef(onReorientar);
  const destinoActivoRef = useRef(destinoActivo);
  const puntoInicioRef = useRef(puntoInicio);

  useEffect(() => {
    onCargaCompletaRef.current = onCargaCompleta;
  }, [onCargaCompleta]);

  useEffect(() => {
    onReorientarRef.current = onReorientar;
  }, [onReorientar]);

  useEffect(() => {
    destinoActivoRef.current = destinoActivo;
  }, [destinoActivo]);

  useEffect(() => {
    puntoInicioRef.current = puntoInicio;
    if (teletransportarPuntoInicioRef.current && !cargando && puntoInicio) {
      teletransportarPuntoInicioRef.current(puntoInicio);
    }
  }, [puntoInicio, cargando]);

  // Funciones de gestión de configuración gráfica
  const cambiarAjuste = (clave, valor) => {
    if (clave === 'modoUltra') {
      setCalidadUltra(valor);
    }
    if (clave === 'mostrarGizmosGrafos') {
      setMostrarRedGrafos(valor);
    }
    setAjustesGraficos((prev) => {
      const actualizados = { ...prev, [clave]: valor };
      try {
        localStorage.setItem('unimap_graphics_settings', JSON.stringify(actualizados));
      } catch (e) {}
      if (aplicarAjusteEnEscenaRef.current) {
        aplicarAjusteEnEscenaRef.current(clave, valor, actualizados);
      }
      return actualizados;
    });
  };

  const aplicarPreset = (preset) => {
    const nuevosAjustes = { ...ajustesGraficos, ...preset.ajustes };
    if (nuevosAjustes.modoUltra !== undefined) {
      setCalidadUltra(nuevosAjustes.modoUltra);
    }
    if (nuevosAjustes.mostrarGizmosGrafos !== undefined) {
      setMostrarRedGrafos(nuevosAjustes.mostrarGizmosGrafos);
    }
    setAjustesGraficos(nuevosAjustes);
    try {
      localStorage.setItem('unimap_graphics_settings', JSON.stringify(nuevosAjustes));
    } catch (e) {}
    if (aplicarAjustesMasivosRef.current) {
      aplicarAjustesMasivosRef.current(nuevosAjustes);
    }
  };

  const restablecerAjustes = () => {
    setCalidadUltra(AJUSTES_PREDETERMINADOS.modoUltra);
    setMostrarRedGrafos(AJUSTES_PREDETERMINADOS.mostrarGizmosGrafos);
    setAjustesGraficos(AJUSTES_PREDETERMINADOS);
    try {
      localStorage.setItem('unimap_graphics_settings', JSON.stringify(AJUSTES_PREDETERMINADOS));
    } catch (e) {}
    if (aplicarAjustesMasivosRef.current) {
      aplicarAjustesMasivosRef.current(AJUSTES_PREDETERMINADOS);
    }
  };

  // Escuchar cambios en el destino activo e iniciar viaje cuando el modelo esté listo
  useEffect(() => {
    if (orientarDestinoRef.current && !cargando) {
      orientarDestinoRef.current(destinoActivo);
    }
  }, [destinoActivo, cargando]);

  useEffect(() => {
    const currentMount = mountRef.current;
    if (!currentMount) return;

    const width = currentMount.clientWidth || window.innerWidth;
    const height = currentMount.clientHeight || window.innerHeight;

    const cfg = ajustesGraficos;
    const esMovil = detectarDispositivoMovil();

    // Distancia máxima de visión calculada dinámicamente según la niebla:
    // A niebla máxima (50.0 / 0.0050), camera.far se recorta a 180m (140m en móvil) descartando la geometría oculta.
    // Conforme el usuario reduce la niebla (75%, 50%, etc.), camera.far se expande gradualmente hasta 650m (260m en móvil).
    const distanciaVision = calcularFarPlanePorNiebla(cfg.densidadNiebla, cfg.nieblaHabilitada !== false, esMovil);
    const fogFar = distanciaVision;
    const fogNear = Math.max(30, Math.round(fogFar * 0.35));

    // 1. ESCENA Y CONFIGURACIÓN ATMOSFÉRICA
    const scene = new THREE.Scene();
    const esClaroInicial = document.documentElement.getAttribute('data-theme') !== 'dark';
    const fogColorInicial = esClaroInicial ? '#dbeafe' : '#0b1329';

    if (cfg.nieblaHabilitada !== false) {
      scene.fog = new THREE.Fog(fogColorInicial, fogNear, fogFar);
    } else {
      scene.fog = null;
    }
    scene.background = new THREE.Color(fogColorInicial);

    // 2. CÁMARA INICIAL (Punto de inicio seleccionado o Portería Principal)
    const puntoInicial = puntoInicioRef.current || POI_ENTRADA_COORDS;
    const camera = new THREE.PerspectiveCamera(cfg.fovBase || 60, width / height, 0.2, distanciaVision);
    camera.position.set(puntoInicial.x, puntoInicial.y, puntoInicial.z);

    // 3. RENDERIZADOR WebGL CON CONFIGURACIÓN DE ALTA NITIDEZ Y PBR (ACES FILMIC)
    const renderer = new THREE.WebGLRenderer({
      antialias: true, // Hardware MSAA activado universalmente (suaviza bordes en palmeras, árboles y edificios)
      powerPreference: 'high-performance',
      precision: 'highp', // 32 bits de alta precisión en todas las plataformas (elimina cuadros negros en Android)
      stencil: false,
      depth: true
    });
    renderer.setSize(width, height);
    // Calibración de DPR optimizada para 60 FPS fluidos: 1.15x en móvil, 1.75x en PC
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const maxDPR = esMovil ? Math.min(dpr, 1.15) : Math.min(dpr, 1.75);
    renderer.setPixelRatio(maxDPR);
    // Sombras dinámicas congeladas (Paso 1 alternativo: se calculan una sola vez al cargar o al mover el sol)
    renderer.shadowMap.enabled = cfg.sombrasHabilitadas !== false;
    renderer.shadowMap.type = (cfg.sombrasSuaves && !esMovil) ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; // Algoritmo ACES de Hollywood y Blender
    renderer.toneMappingExposure = cfg.exposicion ?? 0.40;
    currentMount.appendChild(renderer.domElement);

    // IBL: Entorno de reflexiones físicas PBR con PMREM (Image-Based Lighting)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnvTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = roomEnvTexture;

    // Cielo Atmosférico Físico (Sky Shader con dispersión Rayleigh / Mie estilo Videojuego fluido)
    const sky = new Sky();
    sky.scale.setScalar(450000);
    scene.add(sky);

    let sunPos = new THREE.Vector3(160, 260, 120);
    if (cfg.horaDelDia === 'mediodia') sunPos.set(60, 340, 40);
    else if (cfg.horaDelDia === 'atardecer') sunPos.set(220, 50, -180);
    else if (cfg.horaDelDia === 'noche') sunPos.set(-80, -60, 100);
    const sunDirection = sunPos.clone().normalize();

    const skyUniforms = sky.material.uniforms;
    skyUniforms['turbidity'].value = cfg.turbidezCielo ?? 20;
    skyUniforms['rayleigh'].value = cfg.rayleighCielo ?? 4.0;
    skyUniforms['mieCoefficient'].value = 0.005;
    skyUniforms['mieDirectionalG'].value = 0.8;
    skyUniforms['sunPosition'].value.copy(sunDirection);

    const esClaro = document.documentElement.getAttribute('data-theme') !== 'dark';
    const col = esClaro ? '#dbeafe' : '#0b1329';
    scene.background = new THREE.Color(col);
    sky.visible = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = cfg.exposicion ?? 0.40;

    // Carga de cielo de alta definición Kloppenheim PureSky 4K (.hdr, optimizado para WebGL y Cloudflare <25MiB)
    let hdrCieloTexture = null;
    const aplicarTexturaCielo = (texture) => {
      if (!texture) return;
      texture.mapping = THREE.EquirectangularReflectionMapping;
      hdrCieloTexture = texture;
      scene.background = texture;
      scene.environment = texture;
      sky.visible = false;
      if (scene.fog) {
        scene.fog.color.setHex(0xd0e4f7);
      }
    };

    const rgbeLoader = new RGBELoader();
    const hdrUrl = esMovil ? '/Modelo3D/cielo_kloppenheim_2k.hdr' : '/Modelo3D/kloppenheim_06_puresky_4k.hdr';
    rgbeLoader.load(
      hdrUrl,
      (texture) => {
        aplicarTexturaCielo(texture);
      },
      undefined,
      (err) => {
        console.warn(`Aviso cargando ${hdrUrl}, intentando fallback:`, err);
        rgbeLoader.load(
          '/Modelo3D/cielo_kloppenheim_2k.hdr',
          (fallbackTex) => {
            aplicarTexturaCielo(fallbackTex);
          },
          undefined,
          (errHdr) => {
            console.warn('Fallback HDR también falló, manteniendo Sky Shader:', errHdr);
          }
        );
      }
    );

    // 4. GRUPOS PARA ELEMENTOS 3D
    let sceneModel = null;
    let instancedTreesGroup = null;
    const instancedMeshesData = [];
    const lastCullCamPos = new THREE.Vector3(-9999, -9999, -9999);
    const lastCullCamRot = new THREE.Quaternion();
    const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    const _frustum = new THREE.Frustum();
    const _projScreenMatrix = new THREE.Matrix4();
    const _tempSphere = new THREE.Sphere(new THREE.Vector3(), 15.0);
    const markerGroup = new THREE.Group();
    scene.add(markerGroup);

    const routeLineGroup = new THREE.Group();
    scene.add(routeLineGroup);

    const debugGizmosGroup = new THREE.Group();
    scene.add(debugGizmosGroup);

    // ------------------------------------------------------------------
    // SISTEMA DE NIEVE ARTIFICIAL 3D (TEMPORADA NAVIDEÑA & INVIERNO)
    // No requiere modificar el modelo 3D en Blender: se genera dinámicamente
    // ------------------------------------------------------------------
    const CANTIDAD_COPOS = esMovil ? 200 : 3500;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(CANTIDAD_COPOS * 3);
    const snowVel = new Float32Array(CANTIDAD_COPOS);
    const snowOffsets = new Float32Array(CANTIDAD_COPOS);

    const RANGO_NIEVE_X = 140;
    const RANGO_NIEVE_Y = 75;
    const RANGO_NIEVE_Z = 140;

    const pIniX = puntoInicial.x;
    const pIniY = puntoInicial.y;
    const pIniZ = puntoInicial.z;

    for (let i = 0; i < CANTIDAD_COPOS; i++) {
      snowPos[i * 3 + 0] = pIniX + (Math.random() - 0.5) * RANGO_NIEVE_X;
      snowPos[i * 3 + 1] = pIniY + Math.random() * RANGO_NIEVE_Y;
      snowPos[i * 3 + 2] = pIniZ + (Math.random() - 0.5) * RANGO_NIEVE_Z;

      // Velocidad suave de caída (2.2 a 4.8 m/s)
      snowVel[i] = 2.2 + Math.random() * 2.6;
      snowOffsets[i] = Math.random() * Math.PI * 2;
    }

    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));

    // Generar textura circular suave para los copos de nieve
    const crearTexturaCopo = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 32;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.35, 'rgba(240, 248, 255, 0.9)');
      grad.addColorStop(0.7, 'rgba(224, 242, 254, 0.35)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(16, 16, 16, 0, Math.PI * 2);
      ctx.fill();
      const tex = new THREE.CanvasTexture(canvas);
      return tex;
    };

    const snowTexture = crearTexturaCopo();
    const snowMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.55,
      map: snowTexture,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const snowPoints = new THREE.Points(snowGeo, snowMat);
    snowPoints.visible = temporadaRef.current;
    scene.add(snowPoints);
    snowPointsRef.current = snowPoints;

    // ------------------------------------------------------------------
    // FLECHA 3D INTERACTIVA PARA NAVEGACIÓN MANUAL (IDÉNTICA A UNITY)
    // ------------------------------------------------------------------
    const arrowGroup = new THREE.Group();
    arrowGroup.name = 'FlechaNavegacionManual';
    scene.add(arrowGroup);

    // Malla estilizada procedural luminosa (activa inmediatamente)
    const arrowMeshGroup = new THREE.Group();

    // 1. Cabeza de la flecha (cono apuntando hacia adelante en +Z)
    const headGeo = new THREE.ConeGeometry(0.38, 0.72, 16);
    headGeo.rotateX(Math.PI / 2);
    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x0088cc,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.8
    });
    const headMesh = new THREE.Mesh(headGeo, arrowMat);
    headMesh.position.z = 0.32;
    arrowMeshGroup.add(headMesh);

    // 2. Vástago / cuerpo de la flecha
    const shaftGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.55, 16);
    shaftGeo.rotateX(Math.PI / 2);
    const shaftMesh = new THREE.Mesh(shaftGeo, arrowMat);
    shaftMesh.position.z = -0.22;
    arrowMeshGroup.add(shaftMesh);

    // 3. Hitbox invisible de 1.4m para clics/toques cómodos en móvil y PC
    const hitBoxGeo = new THREE.SphereGeometry(1.4, 8, 8);
    const hitBoxMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const hitBox = new THREE.Mesh(hitBoxGeo, hitBoxMat);
    arrowMeshGroup.add(hitBox);

    arrowGroup.add(arrowMeshGroup);

    // Cargar la malla original Flecha.fbx de Unity si está disponible
    const fbxLoader = new FBXLoader();
    fbxLoader.load(
      '/Modelo3D/Flecha.fbx',
      (fbx) => {
        fbx.traverse((child) => {
          if (child.isMesh) {
            child.material = arrowMat;
            child.castShadow = true;
          }
        });
        fbx.scale.set(0.0075, 0.0075, 0.0075);
        // Rotar 180° para que la punta apunte hacia adelante en dirección al próximo nodo (+Z) y no hacia la cámara
        fbx.rotation.y = Math.PI;
        arrowMeshGroup.remove(headMesh);
        arrowMeshGroup.remove(shaftMesh);
        arrowMeshGroup.add(fbx);
      },
      undefined,
      (err) => {
        console.warn('Aviso de carga Flecha.fbx, usando flecha procedural estilizada:', err);
      }
    );

    const pointerRaycaster = new THREE.Raycaster();
    const stepState = {
      currentCameraNodeId: 1999,
      currentArrowNodeId: 1998,
      isStepping: false,
      startTime: 0,
      startYaw: 0,
      targetYaw: 0,
      lastReportedNodeName: '',
      lastArrowYaw: -999
    };
    const stepDuration = 0.30; // Duración ágil del paso en segundos para máxima fluidez
    const arrowYOffset = -0.55; // Ajuste de altura idéntico a Unity para situar la flecha en el suelo
    const stepStartPos = new THREE.Vector3();
    const stepTargetPos = new THREE.Vector3();

    const lastCamPosChecked = new THREE.Vector3(-9999, -9999, -9999);
    const _scratchCamFwd = new THREE.Vector3();
    const _scratchArrowTargetPos = new THREE.Vector3();

    // Actualiza hacia qué POI vecino debe posicionarse la flecha según hacia dónde mira la cámara
    const actualizarSiguienteNodoFlecha = (immediate = false) => {
      if (isNavigating || stepState.isStepping) {
        arrowGroup.visible = false;
        return;
      }

      arrowGroup.visible = true;

      // Sincronizar el nodo más cercano a la cámara solo si la cámara se movió
      const camPos = camera.position;
      let currNode = null;
      if (lastCamPosChecked.distanceToSquared(camPos) > 0.04 || stepState.currentCameraNodeId === null) {
        currNode = poiGraphService.findNearestNode(camPos.x, camPos.y, camPos.z);
        lastCamPosChecked.copy(camPos);
      } else {
        currNode = poiGraphService.getNode(stepState.currentCameraNodeId);
      }
      if (!currNode) return;
      stepState.currentCameraNodeId = currNode.id;
      if (stepState.lastReportedNodeName !== currNode.name) {
        stepState.lastReportedNodeName = currNode.name;
        setNodoActualCamara(currNode.name);
      }

      // Vector de dirección horizontal hacia donde mira la cámara
      const rad = THREE.MathUtils.degToRad(currentYaw);
      _scratchCamFwd.set(Math.sin(rad), 0, Math.cos(rad)).normalize();

      let bestDot = -999;
      let bestNeighbor = null;
      let closestNeighbor = null;
      let minDistance = Infinity;

      if (currNode.neighbors && currNode.neighbors.length > 0) {
        for (let i = 0; i < currNode.neighbors.length; i++) {
          const edge = currNode.neighbors[i];
          const neighbor = poiGraphService.getNode(edge.id);
          if (!neighbor || neighbor.id === currNode.id) continue;

          const dx = neighbor.x - camPos.x;
          const dz = neighbor.z - camPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.15) continue;

          if (dist < minDistance) {
            minDistance = dist;
            closestNeighbor = neighbor;
          }

          const dot = (_scratchCamFwd.x * (dx / dist)) + (_scratchCamFwd.z * (dz / dist));
          if (dot > bestDot) {
            bestDot = dot;
            bestNeighbor = neighbor;
          }
        }
      }

      // Si hay un vecino adelante en la dirección de la cámara (dot > 0.05f), seleccionarlo (como en Unity)
      let chosen = (bestDot > 0.05 && bestNeighbor) ? bestNeighbor : closestNeighbor;

      // Fallback: Si el nodo no tiene vecinos hacia adelante, buscar el más cercano que no sea el actual
      if (!chosen) {
        chosen = poiGraphService.findNearestNodeExcluding(camPos.x, camPos.y, camPos.z, stepState.currentCameraNodeId);
      }

      if (!chosen) return;

      stepState.currentArrowNodeId = chosen.id;

      _scratchArrowTargetPos.set(chosen.x, chosen.y + arrowYOffset, chosen.z);

      if (immediate || arrowGroup.position.distanceTo(_scratchArrowTargetPos) > 4.5) {
        arrowGroup.position.copy(_scratchArrowTargetPos);
      } else {
        arrowGroup.position.lerp(_scratchArrowTargetPos, 0.22);
      }

      const dirX = chosen.x - camPos.x;
      const dirZ = chosen.z - camPos.z;
      if (dirX * dirX + dirZ * dirZ > 0.01) {
        const targetRotY = Math.atan2(dirX, dirZ);
        if (immediate) {
          arrowGroup.rotation.y = targetRotY;
        } else {
          let diffRotY = (targetRotY - arrowGroup.rotation.y) % (Math.PI * 2);
          if (diffRotY > Math.PI) diffRotY -= Math.PI * 2;
          if (diffRotY < -Math.PI) diffRotY += Math.PI * 2;
          arrowGroup.rotation.y += diffRotY * 0.25;
        }
      }
    };

    // Da un paso manual fluido hacia el POI de la flecha o un nodo específico (por ID o nombre)
    const darPasoManual = (targetNodeIdOrName) => {
      if (stepState.isStepping || isNavigating) return;
      let targetNode = null;
      if (typeof targetNodeIdOrName === 'string') {
        targetNode = poiGraphService.getNodeByName(targetNodeIdOrName);
      } else if (typeof targetNodeIdOrName === 'number') {
        targetNode = poiGraphService.getNode(targetNodeIdOrName);
      }
      if (!targetNode && stepState.currentArrowNodeId !== null) {
        targetNode = poiGraphService.getNode(stepState.currentArrowNodeId);
      }
      if (!targetNode) return;

      stepState.isStepping = true;
      stepState.targetNodeId = targetNode.id;
      setDandoPaso(true);
      stepState.startTime = performance.now();
      stepStartPos.copy(camera.position);
      stepTargetPos.set(targetNode.x, targetNode.y, targetNode.z);

      const dirX = targetNode.x - camera.position.x;
      const dirZ = targetNode.z - camera.position.z;
      if (dirX * dirX + dirZ * dirZ > 0.01) {
        stepState.targetYaw = Math.atan2(dirX, dirZ) * (180 / Math.PI);
      } else {
        stepState.targetYaw = currentYaw;
      }
      stepState.startYaw = currentYaw;
    };
    darPasoManualRef.current = darPasoManual;

    let pinMesh = null;
    let ringMesh = null;
    let basePosY = 0;

    // 5. VARIABLES DE NAVEGACIÓN CINEMÁTICA POR LA RED DE GRAFOS (IGUAL QUE EN UNITY)
    let activePath = [];
    let totalPathLength = 0;
    let currentDistance = 0;
    let isNavigating = false;
    let isPaused = false;
    let moveSpeed = cfg.velocidadRecorrido || (esMovil ? 14.0 : 18.0); // Velocidad equilibrada para giros suaves a 60 FPS
    const lookAheadDistance = esMovil ? 4.2 : 3.5; // Anticipación suave de curvas (igual a Unity)
    const clock = new THREE.Clock();

    // Actualiza o limpia el marcador visual 3D
    const crearOActualizarMarcador = (dest) => {
      while (markerGroup.children.length > 0) {
        markerGroup.remove(markerGroup.children[0]);
      }

      if (!dest || dest.x === undefined || dest.id === 'porteria') {
        pinMesh = null;
        ringMesh = null;
        return;
      }

      markerGroup.position.set(dest.x, (dest.y !== undefined ? dest.y : 1.2) - 1.02, dest.z);
      basePosY = 2.4;

      const pinGeo = new THREE.SphereGeometry(0.55, 24, 24);
      const pinMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.8,
        roughness: 0.25,
        metalness: 0.5
      });
      pinMesh = new THREE.Mesh(pinGeo, pinMat);
      pinMesh.position.y = basePosY;
      markerGroup.add(pinMesh);

      const ringGeo = new THREE.RingGeometry(0.8, 1.2, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75
      });
      ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.15;
      markerGroup.add(ringMesh);

      const lineGeo = new THREE.CylinderGeometry(0.05, 0.05, basePosY, 8);
      const lineMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6 });
      const lineMesh = new THREE.Mesh(lineGeo, lineMat);
      lineMesh.position.y = basePosY / 2;
      markerGroup.add(lineMesh);
    };

    // Actualiza la línea de ruta 3D en el suelo
    const actualizarLineaRuta3D = (path) => {
      while (routeLineGroup.children.length > 0) {
        routeLineGroup.remove(routeLineGroup.children[0]);
      }

      if (path && path.length >= 2) {
        const routeObj = poiGraphService.createRouteLineObject(path, 0x38bdf8, -1.02);
        if (routeObj) {
          routeLineGroup.add(routeObj);
        }
      }
    };

    // 6. ROTACIÓN PANORÁMICA 360° (Look-Around idéntico a POICameraOrbitController en Unity)
    let currentYaw = puntoInicial.yaw !== undefined ? puntoInicial.yaw : POI_ENTRADA_COORDS.initialYaw;
    let targetYaw = currentYaw;
    let currentPitch = puntoInicial.pitch !== undefined ? puntoInicial.pitch : POI_ENTRADA_COORDS.initialPitch;
    let targetPitch = currentPitch;
    const orbitState = { targetFOV: cfg.fovBase || 60 };

    // Estado de llegada suave cinematográfica (1.0s con smoothstep como en Unity)
    let isArriving = false;
    let arrivalStartTime = 0;
    const arrivalDuration = 1.0;
    let arrivalStartYaw = 0;
    let arrivalStartPitch = 0;
    let arrivalTargetYaw = 0;
    let arrivalTargetPitch = 0;
    let lastTelemetryTime = 0;

    const pointerState = {
      isDown: false,
      prevX: 0,
      prevY: 0,
      downX: 0,
      downY: 0,
      downTime: 0,
      lastPinchDistance: 0
    };

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.style.touchAction = 'none';

    const _scratchLookDir = new THREE.Vector3();
    const _scratchLookTarget = new THREE.Vector3();

    const actualizarOrientacionCamara = (delta) => {
      // Amortiguación inercial ultra-fluida y reactiva: en móvil instantánea (80.0) para seguir el dedo sin retraso
      const smoothDamping = pointerState.isDown ? (esMovil ? 80.0 : 36.0) : (esMovil ? 24.0 : 22.0);
      const dt = delta || 0.016;
      const t = 1.0 - Math.exp(-smoothDamping * dt);

      let diffYaw = (targetYaw - currentYaw) % 360;
      if (diffYaw > 180) diffYaw -= 360;
      if (diffYaw < -180) diffYaw += 360;
      currentYaw += diffYaw * t;

      const diffPitch = targetPitch - currentPitch;
      currentPitch += diffPitch * t;

      // Amortiguación suave del campo de visión (FOV zoom) solo si está cambiando
      if (Math.abs(orbitState.targetFOV - camera.fov) > 0.01) {
        camera.fov += (orbitState.targetFOV - camera.fov) * t;
        camera.updateProjectionMatrix();
      }

      const phi = THREE.MathUtils.degToRad(90 - currentPitch);
      const theta = THREE.MathUtils.degToRad(currentYaw);

      _scratchLookDir.set(
        Math.sin(phi) * Math.sin(theta),
        Math.cos(phi),
        Math.sin(phi) * Math.cos(theta)
      );

      _scratchLookTarget.copy(camera.position).add(_scratchLookDir);
      camera.lookAt(_scratchLookTarget);
    };

    // ==============================================================
    // SISTEMA DE COLISIÓN DE CÁMARA (IMPEDIR TRASPASAR MUROS MESH_)
    // ==============================================================
    const wallColliders = [];
    const collisionRaycaster = new THREE.Raycaster();
    const CAMERA_COLLISION_RADIUS = 0.35; // Distancia mínima de seguridad a los muros en metros
    const prevCameraPos = new THREE.Vector3();
    const queryBox = new THREE.Box3();
    const _scratchMoveVec = new THREE.Vector3();
    const _scratchMoveDir = new THREE.Vector3();
    const _scratchOrigin = new THREE.Vector3();
    const _nearbyMeshes = [];
    const collisionProbeDirs = [
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0.707, 0, 0.707),
      new THREE.Vector3(-0.707, 0, 0.707),
      new THREE.Vector3(0.707, 0, -0.707),
      new THREE.Vector3(-0.707, 0, -0.707)
    ];

    const registrarMurosColision = (modelRoot) => {
      wallColliders.length = 0;
      modelRoot.traverse((child) => {
        if (child.isMesh) {
          const n = child.name || '';
          // Muros estructurales: inician con Mesh_ y no No_
          if (n.startsWith('Mesh_') && !n.startsWith('No_')) {
            if (!child.geometry.boundingBox) {
              child.geometry.computeBoundingBox();
            }
            child.updateMatrixWorld(true);
            const aabb = new THREE.Box3();
            aabb.copy(child.geometry.boundingBox).applyMatrix4(child.matrixWorld);
            wallColliders.push({
              mesh: child,
              aabb: aabb
            });
          }
        }
      });
      console.log(`🧱 [Colisión 3D] ${wallColliders.length} mallas de muros Mesh_ registradas para impedir traspaso.`);
    };

    const resolverColisionCamara = (targetPos, prevPos = null) => {
      if (wallColliders.length === 0) return targetPos;

      // Filtrar únicamente los muros en un radio local de 3.5m alrededor del objetivo
      queryBox.min.set(targetPos.x - 3.5, targetPos.y - 1.5, targetPos.z - 3.5);
      queryBox.max.set(targetPos.x + 3.5, targetPos.y + 1.5, targetPos.z + 3.5);

      _nearbyMeshes.length = 0;
      for (let i = 0; i < wallColliders.length; i++) {
        if (wallColliders[i].aabb.intersectsBox(queryBox)) {
          _nearbyMeshes.push(wallColliders[i].mesh);
        }
      }

      if (_nearbyMeshes.length === 0) return targetPos;

      // 1. Raycast de trayectoria entre prevPos y targetPos para evitar tunneling (traspasar muros a alta velocidad)
      if (prevPos) {
        _scratchMoveVec.subVectors(targetPos, prevPos);
        const moveDist = _scratchMoveVec.length();
        if (moveDist > 0.001) {
          _scratchMoveDir.copy(_scratchMoveVec).normalize();
          collisionRaycaster.set(prevPos, _scratchMoveDir);
          collisionRaycaster.near = 0.01;
          collisionRaycaster.far = moveDist + CAMERA_COLLISION_RADIUS;
          const hits = collisionRaycaster.intersectObjects(_nearbyMeshes, false);
          if (hits.length > 0) {
            const hit = hits[0];
            if (hit.distance < moveDist + CAMERA_COLLISION_RADIUS && hit.face) {
              targetPos.copy(hit.point).addScaledVector(hit.face.normal, CAMERA_COLLISION_RADIUS);
            }
          }
        }
      }

      // 2. Sondas radiales de proximidad para empujar la cámara si queda a menos de CAMERA_COLLISION_RADIUS
      _scratchOrigin.set(targetPos.x, targetPos.y, targetPos.z);
      for (let i = 0; i < collisionProbeDirs.length; i++) {
        const dir = collisionProbeDirs[i];
        collisionRaycaster.set(_scratchOrigin, dir);
        collisionRaycaster.near = 0.01;
        collisionRaycaster.far = CAMERA_COLLISION_RADIUS;
        const hits = collisionRaycaster.intersectObjects(_nearbyMeshes, false);
        if (hits.length > 0) {
          const hit = hits[0];
          const overlap = CAMERA_COLLISION_RADIUS - hit.distance;
          if (overlap > 0.001 && hit.face) {
            targetPos.addScaledVector(hit.face.normal, overlap);
          }
        }
      }

      return targetPos;
    };

    // AL BUSCAR O PULSAR UN BOTÓN: Calula la ruta A* y mueve la cámara automáticamente
    orientarDestinoRef.current = (dest) => {
      // Detener cualquier navegación o llegada previa
      isNavigating = false;
      isArriving = false;
      isPaused = false;
      currentDistance = 0;
      setNavegando(false);
      setPausado(false);
      setProgresoRecorrido(0);
      setHaLlegado(false);

      if (dest) {
        // Resolver a través de POILibrary si es un string o no tiene coordenadas
        let targetPlace = dest;
        if (typeof dest === 'string') {
          targetPlace = poiLibraryService.findPOI(dest) || { nombre: dest };
        } else if (dest && dest.nombre && dest.x === undefined) {
          targetPlace = poiLibraryService.findPOI(dest.nombre) || dest;
        }

        // Posición de destino
        let targetPos =
          targetPlace.id === 'porteria'
            ? { x: POI_ENTRADA_COORDS.x, y: 1.2, z: POI_ENTRADA_COORDS.z }
            : targetPlace;

        // Si el destino no tiene coordenadas pre-calculadas o difieren del modelo 3D, consultar su World Position en el modelo 3D
        if (targetPlace.meshName && sceneModel) {
          const obj = sceneModel.getObjectByName(targetPlace.meshName);
          if (obj) {
            const worldPos = new THREE.Vector3();
            obj.getWorldPosition(worldPos);
            if (
              targetPos.x === undefined ||
              targetPos.z === undefined ||
              Math.hypot(targetPos.x - worldPos.x, targetPos.z - worldPos.z) > 10.0
            ) {
              targetPos = {
                ...targetPlace,
                x: worldPos.x,
                y: worldPos.y,
                z: worldPos.z
              };
            }
          }
        }

        const currentPos = {
          x: camera.position.x,
          y: camera.position.y,
          z: camera.position.z,
          startNodeId: stepState.currentCameraNodeId
        };

        const nearestDestNode = (targetPos.nearestNodeId !== undefined && targetPos.nearestNodeId >= 0)
          ? poiGraphService.getNode(targetPos.nearestNodeId)
          : poiGraphService.findNearestNode(targetPos.x, targetPos.y, targetPos.z);
        const distAlNearestNode = nearestDestNode
          ? Math.hypot(currentPos.x - nearestDestNode.x, (currentPos.y - nearestDestNode.y) * 2.0, currentPos.z - nearestDestNode.z)
          : Math.hypot(currentPos.x - targetPos.x, (currentPos.y - (targetPos.y ?? currentPos.y)) * 2.0, currentPos.z - targetPos.z);

        crearOActualizarMarcador(targetPos);

        // Si la cámara ya está prácticamente en el POI más cercano del destino (< 2.8m en 3D), orientar y listo
        if (distAlNearestNode < 2.8) {
          const dx = targetPos.x - camera.position.x;
          const dz = targetPos.z - camera.position.z;
          const dHoriz = Math.hypot(dx, dz);
          if (dHoriz > 0.4) {
            targetYaw = Math.atan2(dx, dz) * (180 / Math.PI);
            const dy = (targetPos.y ?? camera.position.y) - camera.position.y;
            targetPitch = Math.max(-20, Math.min(15, Math.atan2(dy, dHoriz) * (180 / Math.PI)));
          } else if (dest.yaw !== undefined) {
            targetYaw = dest.yaw;
            targetPitch = dest.pitch || 0;
          }
          orbitState.targetFOV = dest.fov || 50;
          setHaLlegado(true);
          return;
        }

        // CALCULAR RUTA POR LA RED DE POIs CON A* ACELERADO CON MIN-HEAP (< 2ms)
        const path = poiGraphService.getPathBetweenPositions(currentPos, targetPos);

        if (path && path.length >= 2) {
          activePath = path;
          totalPathLength = poiGraphService.getTotalPathLength(path);
          actualizarLineaRuta3D(path);

          const nearestStartNode = stepState.currentCameraNodeId !== null
            ? poiGraphService.getNode(stepState.currentCameraNodeId)
            : poiGraphService.findNearestNode(currentPos.x, currentPos.y, currentPos.z);

          setRutaCalculada({
            puntos: path,
            distanciaMetros: parseFloat(totalPathLength.toFixed(1)),
            nodoInicio: nearestStartNode?.name,
            nodoFin: nearestDestNode?.name
          });

          // INICIAR AUTOMÁTICAMENTE EL VIAJE DE LA CÁMARA (COMO EN UNITY)
          isNavigating = true;
          isArriving = false;
          isPaused = false;
          currentDistance = 0;
          arrowGroup.visible = false;
          setNavegando(true);
          setPausado(false);
          setHaLlegado(false);
          orbitState.targetFOV = 55;
          clock.getDelta();

          // Emitir evento de navegación iniciada hacia la ventana
          if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            window.dispatchEvent(
              new CustomEvent('UniMapNavegacionIniciada', {
                detail: {
                  destination: targetPlace.displayName || targetPlace.nombre || targetPlace.rawName || 'Destino'
                }
              })
            );
          }
        } else {
          // Si no hay ruta continua, orientar directamente
          if (dest.yaw !== undefined) targetYaw = dest.yaw;
          targetPitch = dest.pitch || 0;
          actualizarLineaRuta3D(null);
          setRutaCalculada(null);
          actualizarSiguienteNodoFlecha(true);
        }
      } else {
        // Al limpiar el destino o detener recorrido, mantener la posición y orientación actual
        crearOActualizarMarcador(null);
        actualizarLineaRuta3D(null);
        activePath = [];
        totalPathLength = 0;
        setRutaCalculada(null);
        actualizarSiguienteNodoFlecha(true);
      }
    };

    // Pausar o reanudar el avance
    pausarRecorridoRef.current = () => {
      if (!isNavigating) return;
      isPaused = !isPaused;
      setPausado(isPaused);
      if (!isPaused) clock.getDelta();
    };

    // Saltar directamente al final del camino (Teletransporte instantáneo al destino)
    saltarDestinoRef.current = (destinoFallback = null) => {
      const destTarget = destinoFallback || destinoActivoRef.current;
      if ((!activePath || activePath.length < 2) && destTarget && orientarDestinoRef.current) {
        orientarDestinoRef.current(destTarget);
      }
      if (!activePath || activePath.length < 2) return;
      isNavigating = false;
      isArriving = false;
      currentDistance = totalPathLength;

      const finalPos = activePath[activePath.length - 1].clone();
      resolverColisionCamara(finalPos, prevCameraPos);
      camera.position.set(finalPos.x, finalPos.y, finalPos.z);
      prevCameraPos.copy(camera.position);
      const nodeFinal = poiGraphService.findNearestNode(finalPos.x, finalPos.y, finalPos.z);
      if (nodeFinal) {
        stepState.currentCameraNodeId = nodeFinal.id;
        setNodoActualCamara(nodeFinal.name);
      }

      setNavegando(false);
      setPausado(false);
      setHaLlegado(true);
      setProgresoRecorrido(100);

      const dest = destinoActivoRef.current;
      if (dest) {
        let destPos = dest;
        if (dest.meshName && sceneModel) {
          const obj = sceneModel.getObjectByName(dest.meshName);
          if (obj) {
            const wp = new THREE.Vector3();
            obj.getWorldPosition(wp);
            destPos = { x: wp.x, y: wp.y, z: wp.z };
          }
        }
        if (destPos.x !== undefined && destPos.z !== undefined) {
          const dx = destPos.x - finalPos.x;
          const dz = destPos.z - finalPos.z;
          const dHoriz = Math.hypot(dx, dz);
          if (dHoriz > 0.4) {
            targetYaw = Math.atan2(dx, dz) * (180 / Math.PI);
            const dy = (destPos.y ?? finalPos.y) - finalPos.y;
            targetPitch = Math.max(-20, Math.min(15, Math.atan2(dy, dHoriz) * (180 / Math.PI)));
          } else if (dest.yaw !== undefined) {
            targetYaw = dest.yaw;
            targetPitch = dest.pitch || 0;
          }
        } else if (dest.yaw !== undefined) {
          targetYaw = dest.yaw;
          targetPitch = dest.pitch || 0;
        }
      }
      actualizarOrientacionCamara(1.0);
      camera.updateMatrixWorld(true);
      actualizarSiguienteNodoFlecha(true);
      actualizarVisibilidadVegetacion(true);
    };

    // Teletransportar cámara al punto de inicio seleccionado y preparar navegación
    teletransportarPuntoInicioRef.current = (punto) => {
      if (!punto) return;
      isNavigating = false;
      isArriving = false;
      isPaused = false;
      stepState.isStepping = false;
      currentDistance = 0;
      activePath = [];
      totalPathLength = 0;
      setNavegando(false);
      setPausado(false);
      setProgresoRecorrido(0);
      setHaLlegado(false);
      setDandoPaso(false);

      camera.position.set(punto.x, punto.y, punto.z);
      prevCameraPos.copy(camera.position);

      const resolvedNodeId = punto.nodeId !== undefined
        ? punto.nodeId
        : (poiGraphService.findNearestNode(punto.x, punto.y, punto.z)?.id ?? null);
      stepState.currentCameraNodeId = resolvedNodeId;
      stepState.currentArrowNodeId = null;
      if (resolvedNodeId !== null) {
        const nodeObj = poiGraphService.getNode(resolvedNodeId);
        if (nodeObj) setNodoActualCamara(nodeObj.name);
      }

      currentYaw = targetYaw = punto.yaw !== undefined ? punto.yaw : currentYaw;
      currentPitch = targetPitch = punto.pitch !== undefined ? punto.pitch : 0;
      orbitState.targetFOV = cfg.fovBase || 60;
      camera.fov = orbitState.targetFOV;
      camera.updateProjectionMatrix();

      // Sincronizar inmediatamente orientación y matrices de cámara para que el Frustum Culling renderice al instante
      actualizarOrientacionCamara(1.0);
      camera.updateMatrixWorld(true);

      arrowGroup.visible = true;
      actualizarSiguienteNodoFlecha(true);
      actualizarVisibilidadVegetacion(true);

      // Si hay un destino activo seleccionado, recalcular y reiniciar el recorrido desde este nuevo punto de inicio
      if (destinoActivoRef.current && orientarDestinoRef.current) {
        orientarDestinoRef.current(destinoActivoRef.current);
      } else {
        crearOActualizarMarcador(null);
        actualizarLineaRuta3D(null);
        setRutaCalculada(null);
      }
    };

    // Detener recorrido: si está en pleno camino o con ruta activa, quedarse exactamente en el POI hacia el cual va
    detenerRecorridoRef.current = () => {
      // 1. Identificar el nodo POI exacto hacia el cual se dirige la cámara en el segmento actual
      let targetNode = null;

      if (activePath && activePath.length >= 2) {
        let accumulated = 0;
        for (let i = 0; i < activePath.length - 1; i++) {
          const segLen = activePath[i].distanceTo(activePath[i + 1]);
          if (accumulated + segLen >= currentDistance) {
            // El nodo en activePath hacia el cual va la cámara en este tramo
            targetNode = poiGraphService.findNearestNode(
              activePath[i + 1].x,
              activePath[i + 1].y,
              activePath[i + 1].z
            );
            break;
          }
          accumulated += segLen;
        }

        // Si ya recorrió toda la ruta o estaba en el último tramo
        if (!targetNode && activePath.length > 0) {
          const finalPoint = activePath[activePath.length - 1];
          targetNode = poiGraphService.findNearestNode(finalPoint.x, finalPoint.y, finalPoint.z);
        }
      }

      // Si no se encontró por activePath, asegurar el nodo más cercano a la posición actual de la cámara
      if (!targetNode) {
        targetNode = poiGraphService.findNearestNode(
          camera.position.x,
          camera.position.y,
          camera.position.z
        );
      }

      // 2. Detener estados cinemáticos de navegación
      isNavigating = false;
      isArriving = false;
      isPaused = false;
      stepState.isStepping = false;
      currentDistance = 0;
      activePath = [];
      totalPathLength = 0;
      setNavegando(false);
      setPausado(false);
      setProgresoRecorrido(0);
      setHaLlegado(false);
      setDandoPaso(false);
      setRutaCalculada(null);
      crearOActualizarMarcador(null);
      actualizarLineaRuta3D(null);

      // 3. Posicionar la cámara en el POI hacia el cual iba (NUNCA regresar a la entrada)
      if (targetNode) {
        camera.position.set(targetNode.x, targetNode.y, targetNode.z);
        stepState.currentCameraNodeId = targetNode.id;
        setNodoActualCamara(targetNode.name);
      }

      // Mantener la orientación de la cámara hacia adelante
      targetYaw = currentYaw;
      targetPitch = 0;
      orbitState.targetFOV = cfg.fovBase || 60;
      camera.fov = orbitState.targetFOV;
      camera.updateProjectionMatrix();

      // Habilitar la flecha 3D inmediatamente desde este nuevo POI para continuar exploración manual
      actualizarOrientacionCamara(1.0);
      camera.updateMatrixWorld(true);
      arrowGroup.visible = true;
      actualizarSiguienteNodoFlecha(true);
      actualizarVisibilidadVegetacion(true);

      // Limpiar destino activo en el estado superior para ocultar el HUD de ruta
      if (onReorientarRef.current) onReorientarRef.current();
    };

    // Alternar visualización de la red de grafos (Gizmos de depuración verdes y amarillos)
    toggleRedGrafosRef.current = (visible) => {
      while (debugGizmosGroup.children.length > 0) {
        debugGizmosGroup.remove(debugGizmosGroup.children[0]);
      }

      if (visible) {
        const gizmos = poiGraphService.createDebugGizmoObject();
        debugGizmosGroup.add(gizmos);
      }
    };

    // Eventos de arrastre para rotación manual 360°, zoom FOV y clics en flecha 3D (POICameraOrbitController)
    const activePointers = new Map();

    const onPointerDown = (e) => {
      // En modo guiado automático por la red de POIs, la orientación la guía el camino
      if (isNavigating && !isPaused) return;

      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        if (e.cancelable) e.preventDefault();
      }
      try {
        dom.setPointerCapture(e.pointerId);
      } catch (_) {}

      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1) {
        pointerState.isDown = true;
        pointerState.prevX = e.clientX;
        pointerState.prevY = e.clientY;
        pointerState.downX = e.clientX;
        pointerState.downY = e.clientY;
        pointerState.downTime = performance.now();
        dom.style.cursor = 'grabbing';
      } else if (activePointers.size === 2) {
        // Inicializar distancia de pellizco (pinch-to-zoom en móvil)
        const pts = Array.from(activePointers.values());
        pointerState.lastPinchDistance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    };

    const onPointerMove = (e) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (pointerState.isDown && (e.pointerType === 'touch' || e.pointerType === 'pen')) {
        if (e.cancelable) e.preventDefault();
      }

      if (activePointers.size >= 2) {
        // Pellizco táctil de zoom en móvil (Pinch-to-zoom idéntico a Unity pinchZoomSpeed = 0.08)
        const pts = Array.from(activePointers.values());
        const currentDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (pointerState.lastPinchDistance > 0) {
          const pinchDelta = (currentDist - pointerState.lastPinchDistance) * 0.08;
          orbitState.targetFOV = Math.max(35, Math.min(75, orbitState.targetFOV - pinchDelta));
        }
        pointerState.lastPinchDistance = currentDist;
      } else if (pointerState.isDown) {
        const deltaX = e.clientX - pointerState.prevX;
        const deltaY = e.clientY - pointerState.prevY;
        pointerState.prevX = e.clientX;
        pointerState.prevY = e.clientY;

        const velocidadRotacion = cfg.sensibilidadGiro || (esMovil ? 0.48 : 0.36);
        
        // Control orbital intuitivo:
        // En modo 'natural':
        // - Subir dedo/ratón (deltaY < 0): mira hacia arriba (pitch aumenta).
        // - Bajar dedo/ratón (deltaY > 0): mira hacia abajo (pitch disminuye).
        // - Mover derecha (deltaX > 0): gira hacia la derecha (yaw aumenta).
        // - Mover izquierda (deltaX < 0): gira hacia la izquierda (yaw disminuye).
        // Si el usuario activa 'invertido' (o invertirEjeY/invertirEjeX), se invierte el factor correspondiente.
        const invertY = cfg.modoOrbital === 'invertido' || Boolean(cfg.invertirEjeY);
        const invertX = cfg.modoOrbital === 'invertido' || Boolean(cfg.invertirEjeX);

        const factorY = invertY ? 1 : -1;
        const factorX = invertX ? -1 : 1;

        targetPitch += factorY * deltaY * velocidadRotacion;
        targetPitch = Math.max(-60, Math.min(60, targetPitch)); // Límites -60° a 60° (idéntico a Unity)

        targetYaw += factorX * deltaX * velocidadRotacion;

        // En móvil, sincronizar de inmediato durante el arrastre para eliminar los 1-2s de retardo
        if (esMovil) {
          currentYaw = targetYaw;
          currentPitch = targetPitch;
        }
      } else {
        // Feedback visual hover sobre la flecha 3D (cursor y brillo reactivo)
        if (!isNavigating && !stepState.isStepping && arrowGroup.visible) {
          const rect = dom.getBoundingClientRect();
          const mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const mouseY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          pointerRaycaster.setFromCamera({ x: mouseX, y: mouseY }, camera);
          const hits = pointerRaycaster.intersectObjects(arrowGroup.children, true);
          if (hits.length > 0) {
            dom.style.cursor = 'pointer';
            arrowMat.emissiveIntensity = 1.5;
          } else {
            dom.style.cursor = 'grab';
            arrowMat.emissiveIntensity = 0.9;
          }
        }
      }
    };

    const onPointerUp = (e) => {
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch (_) {}
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) {
        pointerState.lastPinchDistance = 0;
      }

      const dragDist = Math.hypot(e.clientX - pointerState.downX, e.clientY - pointerState.downY);
      const pressDuration = performance.now() - pointerState.downTime;
      pointerState.isDown = false;
      dom.style.cursor = 'grab';

      // Si fue un clic o toque limpio sin arrastre (como en Unity clickMaxDragDistance = 18px)
      if (dragDist < 18 && pressDuration < 600 && !isNavigating && !stepState.isStepping && arrowGroup.visible) {
        const rect = dom.getBoundingClientRect();
        const mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const mouseY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        pointerRaycaster.setFromCamera({ x: mouseX, y: mouseY }, camera);
        const hits = pointerRaycaster.intersectObjects(arrowGroup.children, true);
        if (hits.length > 0) {
          darPasoManual(stepState.currentArrowNodeId);
        }
      }
    };

    const onWheel = (e) => {
      e.preventDefault();
      // Zoom FOV suave con rueda (idéntico a POICameraOrbitController en Unity)
      const zoomFactor = (e.deltaY > 0 ? 1 : -1) * 3.5;
      orbitState.targetFOV = Math.max(35, Math.min(75, orbitState.targetFOV + zoomFactor));
    };

    const onPointerCancel = (e) => {
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch (_) {}
      activePointers.delete(e.pointerId);
      pointerState.lastPinchDistance = 0;
      pointerState.isDown = false;
      dom.style.cursor = 'grab';
    };

    // Manejadores directos TouchEvent para dispositivos móviles (eliminan latencia de 300-500ms del navegador)
    const onTouchStart = (e) => {
      if (isNavigating && !isPaused) return;
      if (e.cancelable) e.preventDefault();
      if (e.touches.length === 1) {
        pointerState.isDown = true;
        const t = e.touches[0];
        pointerState.prevX = t.clientX;
        pointerState.prevY = t.clientY;
        pointerState.downX = t.clientX;
        pointerState.downY = t.clientY;
        pointerState.downTime = performance.now();
        dom.style.cursor = 'grabbing';
      } else if (e.touches.length === 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        pointerState.lastPinchDistance = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
      }
    };

    const onTouchMove = (e) => {
      if (e.cancelable) e.preventDefault();
      if (e.touches.length >= 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const currentDist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
        if (pointerState.lastPinchDistance > 0) {
          const pinchDelta = (currentDist - pointerState.lastPinchDistance) * 0.08;
          orbitState.targetFOV = Math.max(35, Math.min(75, orbitState.targetFOV - pinchDelta));
        }
        pointerState.lastPinchDistance = currentDist;
      } else if (pointerState.isDown && e.touches.length === 1) {
        const t = e.touches[0];
        const deltaX = t.clientX - pointerState.prevX;
        const deltaY = t.clientY - pointerState.prevY;
        pointerState.prevX = t.clientX;
        pointerState.prevY = t.clientY;

        const velocidadRotacion = cfg.sensibilidadGiro || (esMovil ? 0.48 : 0.36);
        const invertY = cfg.modoOrbital === 'invertido' || Boolean(cfg.invertirEjeY);
        const invertX = cfg.modoOrbital === 'invertido' || Boolean(cfg.invertirEjeX);
        const factorY = invertY ? 1 : -1;
        const factorX = invertX ? -1 : 1;

        targetPitch += factorY * deltaY * velocidadRotacion;
        targetPitch = Math.max(-60, Math.min(60, targetPitch));
        targetYaw += factorX * deltaX * velocidadRotacion;

        // Cero latencia en móvil: sincronizar ángulos inmediatamente
        currentYaw = targetYaw;
        currentPitch = targetPitch;
      }
    };

    const onTouchEnd = (e) => {
      if (e.touches.length === 0) {
        pointerState.isDown = false;
        pointerState.lastPinchDistance = 0;
        dom.style.cursor = 'grab';

        if (e.changedTouches && e.changedTouches.length === 1) {
          const t = e.changedTouches[0];
          const dragDist = Math.hypot(t.clientX - pointerState.downX, t.clientY - pointerState.downY);
          const pressDuration = performance.now() - pointerState.downTime;
          if (dragDist < 18 && pressDuration < 600 && !isNavigating && !stepState.isStepping && arrowGroup.visible) {
            const rect = dom.getBoundingClientRect();
            const mouseX = ((t.clientX - rect.left) / rect.width) * 2 - 1;
            const mouseY = -((t.clientY - rect.top) / rect.height) * 2 + 1;
            pointerRaycaster.setFromCamera({ x: mouseX, y: mouseY }, camera);
            const hits = pointerRaycaster.intersectObjects(arrowGroup.children, true);
            if (hits.length > 0) {
              darPasoManual(stepState.currentArrowNodeId);
            }
          }
        }
      } else if (e.touches.length === 1) {
        const t = e.touches[0];
        pointerState.prevX = t.clientX;
        pointerState.prevY = t.clientY;
        pointerState.lastPinchDistance = 0;
      }
    };

    dom.addEventListener('pointerdown', onPointerDown, { passive: false });
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    dom.addEventListener('touchstart', onTouchStart, { passive: false });
    dom.addEventListener('touchmove', onTouchMove, { passive: false });
    dom.addEventListener('touchend', onTouchEnd, { passive: false });
    dom.addEventListener('touchcancel', onTouchEnd, { passive: false });
    dom.addEventListener('wheel', onWheel, { passive: false });

    recentrarRef.current = () => {
      const p = puntoInicioRef.current || POI_ENTRADA_COORDS;
      if (teletransportarPuntoInicioRef.current) {
        teletransportarPuntoInicioRef.current(p);
      }
    };

    zoomInRef.current = () => {
      orbitState.targetFOV = Math.max(35, orbitState.targetFOV - 5);
    };

    zoomOutRef.current = () => {
      orbitState.targetFOV = Math.min(75, orbitState.targetFOV + 5);
    };

    // 7. ILUMINACIÓN CINEMÁTICA DEL CAMPUS
    // Luz solar directa con sombras de alta definición y bias anti-acné
    const sunLight = new THREE.DirectionalLight(
      cfg.luzSolarColor || '#7bb3ff',
      cfg.luzSolarIntensidad ?? 0.2
    );
    const sunOffset = sunPos.clone();
    sunLight.position.copy(sunOffset);
    sunLight.castShadow = cfg.sombrasHabilitadas !== false;
    const shadowRes = esMovil ? Math.min(cfg.calidadSombras || 1024, 1024) : (cfg.calidadSombras || 2048);
    sunLight.shadow.mapSize.width = shadowRes;
    sunLight.shadow.mapSize.height = shadowRes;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = esMovil ? 250 : 380;
    const d = esMovil ? 85 : 125;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0003;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // Luz hemisférica: cielo azul arriba, rebote de pasto/tierra abajo
    const hemiLight = new THREE.HemisphereLight(
      0xb1e1ff,
      0x3d4a3e,
      cfg.luzHemisfericaIntensidad ?? 0.0
    );
    hemiLight.position.set(0, 300, 0);
    scene.add(hemiLight);

    // Luz ambiental suave para levantar negros
    const ambientLight = new THREE.AmbientLight(
      0xffffff,
      cfg.luzAmbientalIntensidad ?? 0.0
    );
    scene.add(ambientLight);

    // Post-procesamiento cinematográfico (GTAO Ambient Occlusion + Bloom HDR + OutputPass)
    // Se inicializa bajo demanda para no consumir memoria GPU en modo 60 FPS
    let composer = null;
    let gtaoPass = null;
    let bloomPass = null;

    const inicializarComposer = () => {
      if (composer) return composer;
      try {
        const curDPR = renderer.getPixelRatio();
        const renderTarget = new THREE.WebGLRenderTarget(
          Math.floor(width * curDPR),
          Math.floor(height * curDPR),
          {
            samples: 4,
            type: THREE.HalfFloatType
          }
        );
        composer = new EffectComposer(renderer, renderTarget);
        composer.setPixelRatio(curDPR);
        const renderPass = new RenderPass(scene, camera);
        composer.addPass(renderPass);

        // Ambient Occlusion en tiempo real para sombras de contacto (como en Cycles)
        gtaoPass = new GTAOPass(scene, camera, width, height);
        gtaoPass.blendIntensity = cfg.gtaoIntensidad ?? 0.75;
        gtaoPass.enabled = cfg.gtaoHabilitado !== false;
        composer.addPass(gtaoPass);

        // Bloom HDR elegante para luces, reflejos y línea 3D
        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(width, height),
          cfg.bloomIntensidad ?? 0.22,
          0.4,
          0.88
        );
        bloomPass.enabled = cfg.bloomHabilitado !== false;
        composer.addPass(bloomPass);

        const outputPass = new OutputPass();
        composer.addPass(outputPass);
        return composer;
      } catch (e) {
        console.warn('Aviso de post-procesamiento:', e);
        composer = null;
        return null;
      }
    };

    if (cfg.modoUltra) {
      inicializarComposer();
    }

    let useUltraQuality = cfg.modoUltra ?? false;
    toggleCalidadRef.current = (activarUltra) => {
      useUltraQuality = activarUltra;
      if (activarUltra && !composer) {
        inicializarComposer();
      }
    };

    // Ajusta dinámicamente la distancia de visión y el Far Plane según la densidad de niebla
    const actualizarRecorteYDistanciaNiebla = () => {
      const nuevoFar = calcularFarPlanePorNiebla(
        cfg.densidadNiebla,
        cfg.nieblaHabilitada !== false,
        esMovil
      );
      camera.far = nuevoFar;
      camera.updateProjectionMatrix();

      if (scene.fog && scene.fog.isFog) {
        scene.fog.far = nuevoFar;
        scene.fog.near = Math.max(30, Math.round(nuevoFar * 0.35));
      }
    };

    // Filtra en tiempo real los árboles visibles según la visión de la cámara (Frustum Culling) y distancia/niebla
    const actualizarVisibilidadVegetacion = (forzar = false) => {
      if (!instancedTreesGroup || instancedMeshesData.length === 0) return;
      const modoVeg = cfg.densidadVegetacion || 'cercana';

      if (modoVeg === 'ninguna') {
        instancedTreesGroup.visible = false;
        return;
      }

      instancedTreesGroup.visible = true;
      let maxTreeDist;
      if (modoVeg === 'cercana') {
        maxTreeDist = 70; // Radio cercano de visión (~5 a 15 árboles)
      } else if (modoVeg === 'media') {
        maxTreeDist = 135; // Radio medio (~135m)
      } else {
        maxTreeDist = esMovil ? 190 : 360; // Todos los árboles del campus
      }

      // Si la niebla está activa, limitar maxTreeDist al límite de la niebla
      if (scene.fog && scene.fog.far) {
        maxTreeDist = Math.min(maxTreeDist, scene.fog.far + 20);
      }

      const camPos = camera.position;
      const maxTreeDistSq = maxTreeDist * maxTreeDist;

      // Sincronizar obligatoriamente la matriz mundial e inversa de la cámara antes de computar el Frustum
      camera.updateMatrixWorld(true);
      _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projScreenMatrix);

      if (forzar) {
        lastCullCamPos.copy(camPos);
        lastCullCamRot.copy(camera.quaternion);
      }

      for (let g = 0; g < instancedMeshesData.length; g++) {
        const data = instancedMeshesData[g];
        let needsUpdate = false;
        for (let i = 0; i < data.count; i++) {
          const p = data.positions[i];
          const dx = camPos.x - p.x;
          const dz = camPos.z - p.z;
          const dSq = dx * dx + dz * dz;

          let isVisible = 0;
          if (dSq <= maxTreeDistSq) {
            // Radio ambiental inmediato (22m): siempre visible para evitar pop-in al girar o cambiar de ubicación
            if (dSq <= 484) { // 22m * 22m = 484
              isVisible = 1;
            } else {
              // Verificar si el árbol está dentro del campo de visión de la cámara (cono visual)
              _tempSphere.center.copy(p);
              _tempSphere.center.y += 10.0; // Centro en el volumen de la copa
              if (_frustum.intersectsSphere(_tempSphere)) {
                isVisible = 1;
              }
            }
          }

          if (forzar || data.visibleStates[i] !== isVisible) {
            data.visibleStates[i] = isVisible;
            data.instancedMesh.setMatrixAt(i, isVisible ? data.origMatrices[i] : _zeroMatrix);
            needsUpdate = true;
          }
        }
        if (needsUpdate) {
          data.instancedMesh.instanceMatrix.needsUpdate = true;
        }
      }
    };

    // Manejador reactivo para actualizar en caliente cualquier propiedad de la escena 3D
    const aplicarAjusteIndividual = (clave, valor, todos) => {
      switch (clave) {
        case 'luzSolarIntensidad':
          sunLight.intensity = valor;
          break;
        case 'luzSolarColor':
          sunLight.color.set(valor);
          break;
        case 'luzHemisfericaIntensidad':
          hemiLight.intensity = valor;
          break;
        case 'luzAmbientalIntensidad':
          ambientLight.intensity = valor;
          break;
        case 'exposicion':
          renderer.toneMappingExposure = valor;
          break;
        case 'horaDelDia':
          if (valor === 'mediodia') {
            sunOffset.set(60, 340, 40);
          } else if (valor === 'atardecer') {
            sunOffset.set(220, 50, -180);
          } else if (valor === 'noche') {
            sunOffset.set(-80, -60, 100);
          } else {
            sunOffset.set(160, 260, 120);
          }
          sunLight.position.set(camera.position.x + sunOffset.x, sunOffset.y, camera.position.z + sunOffset.z);
          skyUniforms['sunPosition'].value.copy(sunOffset).normalize();
          renderer.shadowMap.needsUpdate = true;
          break;
        case 'sombrasHabilitadas':
          sunLight.castShadow = valor;
          renderer.shadowMap.enabled = valor;
          scene.traverse((c) => {
            if (c.isMesh) {
              const mName = (c.material?.name || '').toLowerCase();
              const esVidrio = mName.includes('vidrio') || mName.includes('cristal') || mName.includes('glass') || (c.material?.transmission > 0);
              c.castShadow = esVidrio ? false : valor;
              c.receiveShadow = valor;
            }
          });
          renderer.shadowMap.needsUpdate = true;
          break;
        case 'calidadSombras':
          sunLight.shadow.mapSize.set(valor, valor);
          if (sunLight.shadow.map) {
            sunLight.shadow.map.dispose();
            sunLight.shadow.map = null;
          }
          renderer.shadowMap.needsUpdate = true;
          break;
        case 'sombrasSuaves':
          renderer.shadowMap.type = valor ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
          renderer.shadowMap.needsUpdate = true;
          break;
        case 'turbidezCielo':
          skyUniforms['turbidity'].value = valor;
          break;
        case 'rayleighCielo':
          skyUniforms['rayleigh'].value = valor;
          break;
        case 'nieblaHabilitada':
          cfg.nieblaHabilitada = valor;
          if (valor) {
            const esClaro = document.documentElement.getAttribute('data-theme') !== 'dark';
            const col = esClaro ? '#dbeafe' : '#0b1329';
            if (!scene.fog) {
              const dFar = calcularFarPlanePorNiebla(cfg.densidadNiebla, true, esMovil);
              scene.fog = new THREE.Fog(col, Math.max(30, Math.round(dFar * 0.35)), dFar);
            }
          } else {
            scene.fog = null;
          }
          actualizarRecorteYDistanciaNiebla();
          break;
        case 'densidadNiebla':
          cfg.densidadNiebla = valor;
          actualizarRecorteYDistanciaNiebla();
          break;
        case 'densidadVegetacion':
          cfg.densidadVegetacion = valor;
          actualizarVisibilidadVegetacion(true);
          break;
        case 'modoUltra':
          useUltraQuality = valor;
          setCalidadUltra(valor);
          if (valor && !composer) {
            inicializarComposer();
          }
          break;
        case 'gtaoHabilitado':
          if (gtaoPass) gtaoPass.enabled = valor;
          break;
        case 'gtaoIntensidad':
          if (gtaoPass) gtaoPass.blendIntensity = valor;
          break;
        case 'bloomHabilitado':
          if (bloomPass) bloomPass.enabled = valor;
          break;
        case 'bloomIntensidad':
          if (bloomPass) bloomPass.strength = valor;
          break;
        case 'velocidadRecorrido':
          cfg.velocidadRecorrido = valor;
          moveSpeed = valor;
          break;
        case 'sensibilidadGiro':
          cfg.sensibilidadGiro = valor;
          break;
        case 'modoOrbital':
          cfg.modoOrbital = valor;
          cfg.invertirEjeY = valor === 'invertido';
          cfg.invertirEjeX = valor === 'invertido';
          break;
        case 'invertirEjeY':
          cfg.invertirEjeY = Boolean(valor);
          break;
        case 'invertirEjeX':
          cfg.invertirEjeX = Boolean(valor);
          break;
        case 'fovBase':
          camera.fov = valor;
          camera.updateProjectionMatrix();
          break;
        case 'mostrarFlecha3D':
          arrowGroup.visible = valor;
          break;
        case 'mostrarGizmosGrafos':
          setMostrarRedGrafos(valor);
          if (toggleRedGrafosRef.current) toggleRedGrafosRef.current(valor);
          break;
        default:
          break;
      }
    };

    aplicarAjusteEnEscenaRef.current = aplicarAjusteIndividual;
    aplicarAjustesMasivosRef.current = (todos) => {
      Object.keys(todos).forEach((k) => aplicarAjusteIndividual(k, todos[k], todos));
    };

    // 8. TEMA CLARO / OSCURO
    const handleThemeChange = (e) => {
      const tema = e.detail?.tema;
      const claro = tema === 'light';
      const col = claro ? '#dbeafe' : '#0b1329';
      if (scene.fog) {
        scene.fog.color.set(col);
      }
      scene.background = new THREE.Color(col);
      const curr = ajustesGraficosRef.current || cfg;
      if (sky) {
        skyUniforms['rayleigh'].value = claro ? (curr.rayleighCielo ?? 4.0) : 3.5;
        skyUniforms['turbidity'].value = claro ? (curr.turbidezCielo ?? 20) : 12;
      }
      sunLight.intensity = claro ? (curr.luzSolarIntensidad ?? 0.2) : 0.8;
      hemiLight.intensity = claro ? (curr.luzHemisfericaIntensidad ?? 0.0) : 0.35;
      ambientLight.intensity = claro ? (curr.luzAmbientalIntensidad ?? 0.0) : 0.15;
    };
    // 9. FUSIÓN AUTOMÁTICA DE MALLAS ESTÁTICAS EN MEMORIA (BATCHING)
    // Agrupa mallas que comparten material y las fusiona para reducir Draw Calls de 160+ a ~20 sin tocar Blender
    const fusionarMallasPorMaterial = (modelRoot) => {
      modelRoot.updateMatrixWorld(true);

      const gruposPorMaterial = new Map();
      const mallasOriginales = [];

      modelRoot.traverse((child) => {
        if (child.isMesh && child.geometry) {
          const mat = child.material;
          if (!mat) return;

          // No fusionar mallas transparentes para respetar orden de renderizado
          if (mat.transparent || (mat.opacity !== undefined && mat.opacity < 0.99)) return;

          // Excluir mallas de sistema, rutas o colisionadores auxiliares
          const n = (child.name || '').toLowerCase();
          if (n.startsWith('no_') || n.includes('arrow') || n.includes('hitbox') || n.includes('tree') || n.includes('arbol') || n.includes('codiller') || n.includes('collider')) {
            return;
          }

          mallasOriginales.push(child);

          const claveMat = mat.uuid || mat.name || 'default';
          if (!gruposPorMaterial.has(claveMat)) {
            gruposPorMaterial.set(claveMat, {
              material: mat,
              geometrias: [],
              castShadow: child.castShadow,
              receiveShadow: child.receiveShadow
            });
          }

          // Clonar geometría y hornear su transformación en coordenadas mundiales
          child.updateMatrixWorld(true);
          const geom = child.geometry.clone();
          geom.applyMatrix4(child.matrixWorld);

          // Normalizar atributos para evitar que mergeGeometries rechace geometrías con uv2/colors dispares
          if (geom.attributes.uv2) geom.deleteAttribute('uv2');
          if (geom.attributes.color) geom.deleteAttribute('color');

          gruposPorMaterial.get(claveMat).geometrias.push(geom);
        }
      });

      const mergedGroup = new THREE.Group();
      mergedGroup.name = 'MergedCampusStaticGroup';
      let totalFusionadas = 0;

      gruposPorMaterial.forEach((grupo) => {
        if (grupo.geometrias.length > 1) {
          try {
            const mergedGeom = BufferGeometryUtils.mergeGeometries(grupo.geometrias, false);
            if (mergedGeom) {
              mergedGeom.computeBoundingBox();
              mergedGeom.computeBoundingSphere();

              const mergedMesh = new THREE.Mesh(mergedGeom, grupo.material);
              mergedMesh.name = `Batch_${grupo.material.name || 'Mat'}_x${grupo.geometrias.length}`;
              mergedMesh.castShadow = grupo.castShadow;
              mergedMesh.receiveShadow = grupo.receiveShadow;
              mergedMesh.frustumCulled = true;

              mergedGroup.add(mergedMesh);
              totalFusionadas += grupo.geometrias.length;
            } else {
              grupo.fallo = true;
            }
          } catch (err) {
            console.warn('[Batch 3D] Excepción al fusionar mallas:', err);
            grupo.fallo = true;
          }
        } else {
          grupo.fallo = true;
        }
      });

      if (totalFusionadas > 0) {
        // Ocultar del renderizador únicamente las mallas originales que se fusionaron
        mallasOriginales.forEach((m) => {
          const mat = m.material;
          const clave = mat ? (mat.uuid || mat.name || 'default') : null;
          const g = clave ? gruposPorMaterial.get(clave) : null;
          if (g && !g.fallo) {
            m.visible = false;
            m.castShadow = false;
            m.receiveShadow = false;
          }
        });

        modelRoot.add(mergedGroup);
        console.log(`⚡ [Batch 3D] ${totalFusionadas} mallas estáticas fusionadas en ${mergedGroup.children.length} llamadas de dibujo.`);
      }
    };

    // 10. CARGA DEL MODELO 3D (ACELERADA CON CACHE API)
    const loader = new GLTFLoader();

    const ejecutarCargaGLTF = () => {
      loader.load(
        '/Modelo3D/Unimap.gltf',
        (gltf) => {
          const model = gltf.scene;

          model.traverse((child) => {
            if (child.isMesh) {
              child.frustumCulled = true;
              child.castShadow = cfg.sombrasHabilitadas !== false;
              child.receiveShadow = true;

              if (child.material) {
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach((mat) => {
                  const matName = (mat.name || '').toLowerCase();

                  // Paso 3: Vidrio translúcido de alta velocidad PBR (elimina el pase de renderizado pesado de transmisión)
                  if (matName.includes('vidrio') || matName.includes('cristal') || matName.includes('glass') || (mat.transmission !== undefined && mat.transmission > 0)) {
                    mat.transmission = 0; // Desactiva la copia del buffer de pantalla completo (ahorro masivo de GPU)
                    mat.transparent = true;
                    mat.opacity = 0.40; // Transparencia cristalina limpia
                    mat.depthWrite = false;
                    mat.roughness = 0.08;
                    mat.metalness = 0.15;
                    child.castShadow = false;
                  }

                  // Corrección de materiales de palmeras y rocas si vienen en blanco del glTF
                  if (matName.includes('trunk.001')) {
                    if (mat.color && mat.color.r > 0.85 && mat.color.g > 0.85 && mat.color.b > 0.85) {
                      mat.color.setRGB(0.35, 0.20, 0.10);
                      mat.roughness = 0.7;
                    }
                  } else if (matName.includes('green_2.001')) {
                    if (mat.color && mat.color.r > 0.85 && mat.color.g > 0.85 && mat.color.b > 0.85) {
                      mat.color.setRGB(0.12, 0.42, 0.08);
                      mat.roughness = 0.6;
                    }
                  } else if (matName.includes('green.001')) {
                    if (mat.color && mat.color.r > 0.85 && mat.color.g > 0.85 && mat.color.b > 0.85) {
                      mat.color.setRGB(0.08, 0.32, 0.05);
                      mat.roughness = 0.6;
                    }
                  } else if (matName === 'trunk') {
                    if (mat.color && mat.color.r > 0.85 && mat.color.g > 0.85 && mat.color.b > 0.85) {
                      mat.color.setRGB(0.35, 0.35, 0.37);
                      mat.roughness = 0.8;
                    }
                  } else if (matName === 'white' || matName === 'whitere') {
                    // Calibración de color para aceras, bordillos, rampas y muros para evitar quemado en blanco absoluto
                    if (mat.color && mat.color.r > 0.70 && mat.color.g > 0.70 && mat.color.b > 0.70) {
                      mat.color.setRGB(0.55, 0.55, 0.53);
                      mat.roughness = 0.85;
                      mat.metalness = 0.0;
                    }
                  }

                  mat.envMapIntensity = 1.0;
                  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
                  ['map', 'normalMap', 'roughnessMap', 'metalnessMap'].forEach((mapProp) => {
                    if (mat[mapProp]) {
                      mat[mapProp].anisotropy = maxAniso;
                      mat[mapProp].generateMipmaps = true;
                      mat[mapProp].minFilter = THREE.LinearMipmapLinearFilter;
                    }
                  });
                });
              }
            }
          });

          // ------------------------------------------------------------------
          // VEGETACIÓN DINÁMICA POR EMPTIES CON MODELOS ARBOLES GLB
          // ------------------------------------------------------------------
          model.updateMatrixWorld(true);

          // Recolectar todos los Empties de árboles agrupados por tipo exacto
          const MAPA_MODELOS_ARBOLES = {
            Empty_Arbol1: 'Arbol1',
            Empty_Arbol2: 'Arbol2',
            Empty_Arbol3: 'Arbol3',
            Empty_Arbol4: 'Arbol4',
            Empty_Arbol_Pal: 'Arbol_Pal',
            Empty_Arbol_PalG: 'Arbol_PalG'
          };

          const emptiesPorTipo = {
            Empty_Arbol1: [],
            Empty_Arbol2: [],
            Empty_Arbol3: [],
            Empty_Arbol4: [],
            Empty_Arbol_Pal: [],
            Empty_Arbol_PalG: []
          };

          const arbolesEstaticosAEliminar = [];
          model.traverse((child) => {
            const n = (child.name || '').toLowerCase();
            if (n.startsWith('empty_arbol') || n.includes('empty_arbol')) {
              child.updateMatrixWorld(true);
              if (n.includes('empty_arbol_palg')) {
                emptiesPorTipo.Empty_Arbol_PalG.push(child);
              } else if (n.includes('empty_arbol_pal')) {
                emptiesPorTipo.Empty_Arbol_Pal.push(child);
              } else if (n.includes('empty_arbol1')) {
                emptiesPorTipo.Empty_Arbol1.push(child);
              } else if (n.includes('empty_arbol2')) {
                emptiesPorTipo.Empty_Arbol2.push(child);
              } else if (n.includes('empty_arbol3')) {
                emptiesPorTipo.Empty_Arbol3.push(child);
              } else if (n.includes('empty_arbol4')) {
                emptiesPorTipo.Empty_Arbol4.push(child);
              }
            } else if (n.startsWith('arbol') && (n.includes('_inst') || child.isMesh)) {
              // Ocultar y descartar mallas de árboles estáticos duplicados exportados en Unimap.gltf
              child.visible = false;
              arbolesEstaticosAEliminar.push(child);
            }
          });
          arbolesEstaticosAEliminar.forEach((node) => {
            if (node.parent) node.parent.remove(node);
          });

          instancedTreesGroup = new THREE.Group();
          instancedTreesGroup.name = 'InstancedVegetationGroup';

          // Cargar el paquete de modelos de árboles optimizados
          loader.load(
            '/Modelo3D/modelosArboles.glb',
            (gltfArboles) => {
              const sceneArboles = gltfArboles.scene;
              let totalInstanciados = 0;

              // Materiales de vegetación de alta definición calibrados
              const texLoader = new THREE.TextureLoader();
              const barkTexture = texLoader.load('/Modelo3D/UnimapTexture/bark.webp');
              barkTexture.wrapS = THREE.RepeatWrapping;
              barkTexture.wrapT = THREE.RepeatWrapping;
              barkTexture.repeat.set(1, 3);
              barkTexture.colorSpace = THREE.SRGBColorSpace;

              const matFoliageTree = new THREE.MeshStandardMaterial({
                name: 'Mat_Tree_Leaves',
                color: new THREE.Color(0x2d6e22), // Verde hoja natural frondoso y realista
                roughness: 0.65,
                metalness: 0.02,
                side: THREE.DoubleSide,
                shadowSide: THREE.DoubleSide,
              });

              const matBarkTree = new THREE.MeshStandardMaterial({
                name: 'Mat_Tree_Bark',
                map: barkTexture,
                color: new THREE.Color(0x6e5238), // Madera cálida y corteza
                roughness: 0.88,
                metalness: 0.0,
              });

              const matPalmTrunk = new THREE.MeshStandardMaterial({
                name: 'Mat_Palm_Trunk',
                color: new THREE.Color(0x735233), // Tronco de palmera
                roughness: 0.82,
                metalness: 0.0,
              });

              const matPalmGreen1 = new THREE.MeshStandardMaterial({
                name: 'Mat_Palm_Green1',
                color: new THREE.Color(0x357a1e), // Verde palma frondas
                roughness: 0.60,
                metalness: 0.02,
                side: THREE.DoubleSide,
                shadowSide: THREE.DoubleSide,
              });

              const matPalmGreen2 = new THREE.MeshStandardMaterial({
                name: 'Mat_Palm_Green2',
                color: new THREE.Color(0x235414), // Verde oscuro palmera
                roughness: 0.65,
                metalness: 0.02,
                side: THREE.DoubleSide,
                shadowSide: THREE.DoubleSide,
              });

              const getMaterialParaMalla = (meshOriginal) => {
                const mName = (meshOriginal.material?.name || '').toLowerCase();
                if (mName.includes('leaves')) return matFoliageTree;
                if (mName.includes('bark')) return matBarkTree;
                if (mName.includes('trunk')) return matPalmTrunk;
                if (mName.includes('green_2')) return matPalmGreen2;
                if (mName.includes('green')) return matPalmGreen1;
                return matFoliageTree;
              };

              // Localiza el modelo correspondiente en el GLB (coincidencia exacta primero para diferenciar Arbol_Pal vs Arbol_PalG)
              const encontrarModeloEnScene = (nombreBuscado) => {
                const norm = nombreBuscado.toLowerCase().replace(/[^a-z0-9]/g, '');
                // 1. Coincidencia exacta
                for (const child of sceneArboles.children) {
                  const cNorm = child.name.toLowerCase().replace(/[^a-z0-9]/g, '');
                  if (cNorm === norm) return child;
                }
                // 2. Coincidencia por prefijo (ej. Arbol1 con Arbol1001)
                for (const child of sceneArboles.children) {
                  const cNorm = child.name.toLowerCase().replace(/[^a-z0-9]/g, '');
                  if (cNorm.startsWith(norm)) return child;
                }
                return null;
              };

              Object.keys(emptiesPorTipo).forEach((claveEmpty) => {
                const listaEmpties = emptiesPorTipo[claveEmpty];
                if (!listaEmpties || listaEmpties.length === 0) return;

                const nombreModelo = MAPA_MODELOS_ARBOLES[claveEmpty] || claveEmpty;
                const grupoArbol = encontrarModeloEnScene(nombreModelo);
                if (!grupoArbol) {
                  console.warn(`[Vegetación 3D] No se encontró el modelo para ${nombreModelo} en modelosArboles.glb`);
                  return;
                }

                // Respetar estrictamente las dimensiones y escalas que cada modelo trae de Blender
                const scale = grupoArbol.scale || { x: 1, y: 1, z: 1 };
                const scaleX = scale.x ?? 1;
                const scaleY = scale.y ?? 1;
                const scaleZ = scale.z ?? 1;

                const mallasArbol = [];
                grupoArbol.traverse((c) => {
                  if (c.isMesh) {
                    mallasArbol.push(c);
                  }
                });

                if (mallasArbol.length === 0) return;

                // 1. Clonar geometrías y aplicar la escala exacta que traen de Blender
                const geometriasCentradas = mallasArbol.map((m) => {
                  const geom = m.geometry.clone();
                  geom.scale(scaleX, scaleY, scaleZ);
                  geom.computeBoundingBox();
                  return geom;
                });

                // 2. Calcular el bounding box unificado de todo el árbol (tronco + follaje simultáneos)
                const boxUnificado = new THREE.Box3();
                geometriasCentradas.forEach((geom) => {
                  boxUnificado.union(geom.boundingBox);
                });

                const center = new THREE.Vector3();
                boxUnificado.getCenter(center);
                const offsetX = -center.x;
                const offsetY = -boxUnificado.min.y; // Base del tronco exactamente a nivel de suelo (Y = 0)
                const offsetZ = -center.z;

                // 3. Centrar las geometrías en su base
                geometriasCentradas.forEach((geom) => {
                  geom.translate(offsetX, offsetY, offsetZ);
                  geom.computeBoundingBox();
                  geom.computeBoundingSphere();
                });

                const instancedMeshesDeEsteArbol = mallasArbol.map((m, idx) => {
                  const im = new THREE.InstancedMesh(
                    geometriasCentradas[idx],
                    getMaterialParaMalla(m),
                    listaEmpties.length
                  );
                  im.name = `Instanced_${nombreModelo}_part${idx}_x${listaEmpties.length}`;
                  im.castShadow = false;
                  im.receiveShadow = true;
                  im.frustumCulled = false;
                  instancedTreesGroup.add(im);
                  return im;
                });

                const origMatrices = [];
                const positions = [];
                const dummyObj = new THREE.Object3D();
                const dummyPos = new THREE.Vector3();

                listaEmpties.forEach((empty, index) => {
                  empty.updateMatrixWorld(true);
                  
                  // Posición del Empty en el mundo
                  dummyPos.setFromMatrixPosition(empty.matrixWorld);
                  positions.push(dummyPos.clone());

                  // Extraer rotación horizontal sobre el plano XZ (Yaw)
                  const el = empty.matrixWorld.elements;
                  const xx = el[0];
                  const xz = el[2];
                  let yaw = Math.atan2(-xz, xx);
                  if (isNaN(yaw) || Math.abs(xx) + Math.abs(xz) < 0.001) {
                    yaw = (index * 1.37) % (Math.PI * 2);
                  }

                  // Configurar el árbol para que siempre esté vertical y erguido hacia arriba
                  dummyObj.position.copy(dummyPos);
                  dummyObj.rotation.set(0, yaw, 0); // Pitch = 0, Roll = 0 (100% vertical hacia el cielo)
                  dummyObj.scale.set(1, 1, 1);
                  dummyObj.updateMatrix();

                  const mat = dummyObj.matrix.clone();
                  origMatrices.push(mat);

                  instancedMeshesDeEsteArbol.forEach((im) => {
                    im.setMatrixAt(index, mat);
                  });
                });

                // Registrar cada submalla con su PROPIO estado de visibilidad independiente
                // para que follaje y tronco siempre se actualicen y muestren en tándem perfecto
                instancedMeshesDeEsteArbol.forEach((im) => {
                  im.instanceMatrix.needsUpdate = true;
                  im.computeBoundingSphere();

                  instancedMeshesData.push({
                    instancedMesh: im,
                    origMatrices,
                    positions,
                    visibleStates: new Uint8Array(listaEmpties.length).fill(1),
                    count: listaEmpties.length
                  });
                });

                totalInstanciados += listaEmpties.length;
              });

              scene.add(instancedTreesGroup);
              actualizarOrientacionCamara(1.0);
              camera.updateMatrixWorld(true);
              actualizarVisibilidadVegetacion(true);
              renderer.shadowMap.needsUpdate = true;
              console.log(`🌲 Vegetación Dinámica Activa: ${totalInstanciados} árboles instanciados en 106 Empties con materiales calibrados y Frustum Culling.`);
            },
            undefined,
            (err) => {
              console.error('Error cargando modelosArboles.glb:', err);
            }
          );

          // Asegurar que todos los edificios, aulas y elementos del campus estén 100% visibles.
          // Three.js aplica Frustum Culling automático en GPU sin ocultar edificios enteros.
          model.traverse((child) => {
            if (child.isMesh) {
              child.frustumCulled = true;
            }
          });

          scene.add(model);
          sceneModel = model;

          // Registrar todas las mallas de muros Mesh_ para la detección y resolución de colisión
          registrarMurosColision(model);

          // Ocultar mallas Codiller auxiliares (idéntico a POIGraphManager.HideCodillerObjects en Unity)
          poiGraphService.hideCodillerObjects(model);

          // Escanear y registrar todos los Empties de destino (idéntico a POILibrary.ScanAndRegisterPlaces en Unity)
          poiLibraryService.scanAndRegisterPlaces(model, poiGraphService);

          // Paso 2 Alternativo: Fusión de mallas estáticas opacas en memoria (Batching automático)
          fusionarMallasPorMaterial(model);
          renderer.shadowMap.needsUpdate = true;

          let emptyPOI = null;
          model.traverse((child) => {
            if (
              child.name === 'POIs' ||
              child.name === 'POIs.4477' ||
              child.name === 'POIs4477' ||
              child.userData?.name === 'POIs' ||
              child.userData?.name === 'POIs.4477'
            ) {
              emptyPOI = child;
            }
          });

          const puntoAct = puntoInicioRef.current;
          if (puntoAct) {
            camera.position.set(puntoAct.x, puntoAct.y, puntoAct.z);
            currentYaw = targetYaw = puntoAct.yaw !== undefined ? puntoAct.yaw : POI_ENTRADA_COORDS.initialYaw;
            currentPitch = targetPitch = puntoAct.pitch !== undefined ? puntoAct.pitch : POI_ENTRADA_COORDS.initialPitch;
          } else if (emptyPOI) {
            const poiPos = new THREE.Vector3();
            emptyPOI.getWorldPosition(poiPos);
            camera.position.set(poiPos.x, poiPos.y, poiPos.z);
          } else {
            camera.position.set(POI_ENTRADA_COORDS.x, POI_ENTRADA_COORDS.y, POI_ENTRADA_COORDS.z);
          }
          prevCameraPos.copy(camera.position);

          const initNode = puntoAct?.nodeId !== undefined
            ? poiGraphService.getNode(puntoAct.nodeId)
            : poiGraphService.findNearestNode(camera.position.x, camera.position.y, camera.position.z);
          if (initNode) {
            stepState.currentCameraNodeId = initNode.id;
            setNodoActualCamara(initNode.name);
          }

          actualizarOrientacionCamara(1.0);
          camera.updateMatrixWorld(true);
          actualizarSiguienteNodoFlecha(true);
          actualizarVisibilidadVegetacion(true);
          setCargando(false);
          if (onCargaCompletaRef.current) onCargaCompletaRef.current(model);
        },
        (xhr) => {
          if (xhr.total > 0) {
            const pct = Math.round((xhr.loaded / xhr.total) * 100);
            setProgresoCarga(pct);
          }
        },
        (err) => {
          console.error('Error al cargar Unimap.gltf:', err);
          setErrorCarga('No se pudo cargar el modelo 3D del campus.');
          setCargando(false);
        }
      );
    };

    // Iniciar carga con aceleración de Cache API
    prepararCacheThreeJS((pct, mensaje) => {
      setProgresoCarga(pct);
      if (mensaje) setSubtituloCarga(mensaje);
    })
      .then((resultado) => {
        if (resultado && resultado.desdeCache) {
          setDesdeCache(true);
          setSubtituloCarga('⚡ Recuperando modelo 3D desde memoria local...');
        }
        ejecutarCargaGLTF();
      })
      .catch((err) => {
        console.warn('Aviso caché 3D, continuando con carga directa:', err);
        ejecutarCargaGLTF();
      });

    // 10. BUCLE DE ANIMACIÓN Y NAVEGACIÓN CINEMÁTICA
    let animationFrameId;
    let lastReportedPct = -1;
    const _scratchStepPos = new THREE.Vector3();
    const _scratchForwardDir = new THREE.Vector3();
    const _scratchFinalPos = new THREE.Vector3();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      const delta = Math.min(clock.getDelta(), 0.1);

      // A. Paso manual hacia el POI de la flecha 3D (Interpolación SmoothStep idéntica a Unity)
      if (stepState.isStepping) {
        const elapsed = (performance.now() - stepState.startTime) / 1000;
        const t = Math.min(1.0, elapsed / stepDuration);
        const smoothT = t * t * (3 - 2 * t); // SmoothStep

        _scratchStepPos.lerpVectors(stepStartPos, stepTargetPos, smoothT);
        resolverColisionCamara(_scratchStepPos, stepStartPos);
        camera.position.copy(_scratchStepPos);

        let diffYaw = (stepState.targetYaw - stepState.startYaw) % 360;
        if (diffYaw > 180) diffYaw -= 360;
        if (diffYaw < -180) diffYaw += 360;
        targetYaw = stepState.startYaw + diffYaw * smoothT;

        if (t >= 1.0) {
          _scratchStepPos.copy(stepTargetPos);
          resolverColisionCamara(_scratchStepPos, stepStartPos);
          camera.position.copy(_scratchStepPos);
          currentYaw = stepState.targetYaw;
          targetYaw = stepState.targetYaw;
          stepState.isStepping = false;
          setDandoPaso(false);
          const finalNodeId = (stepState.targetNodeId !== undefined && stepState.targetNodeId !== null)
            ? stepState.targetNodeId
            : stepState.currentArrowNodeId;
          stepState.currentCameraNodeId = finalNodeId;
          stepState.targetNodeId = null;
          const reached = poiGraphService.getNode(finalNodeId);
          if (reached) {
            setNodoActualCamara(reached.name);
          }
          actualizarSiguienteNodoFlecha(true);
        }
      } else if (!isNavigating) {
        // En reposo manual: mantener la flecha alineada solo cuando la cámara gira o se desplaza
        if (Math.abs(currentYaw - stepState.lastArrowYaw) > 0.15 || lastCamPosChecked.distanceToSquared(camera.position) > 0.04) {
          stepState.lastArrowYaw = currentYaw;
          actualizarSiguienteNodoFlecha(false);
        }
      }

      // Animación flotante bobbing de la flecha 3D
      if (arrowGroup.visible) {
        const timeBob = Date.now() * 0.0035;
        arrowMeshGroup.position.y = Math.sin(timeBob) * 0.04;
      }

      // Actualización continua de nieve artificial 3D (cuando la temporada está activa)
      if (snowPoints && snowPoints.visible) {
        const positions = snowGeo.attributes.position.array;
        const timeSnow = performance.now() * 0.0015;
        const camX = camera.position.x;
        const camY = camera.position.y;
        const camZ = camera.position.z;

        for (let i = 0; i < CANTIDAD_COPOS; i++) {
          const idx = i * 3;
          // Caída vertical
          positions[idx + 1] -= snowVel[i] * delta;

          // Suave brisa lateral sinusoidal
          positions[idx + 0] += Math.sin(timeSnow + snowOffsets[i]) * 0.035;
          positions[idx + 2] += Math.cos(timeSnow + snowOffsets[i] * 0.8) * 0.025;

          // Si el copo cae por debajo de la altura de la cámara, reubicarlo arriba
          if (positions[idx + 1] < camY - 20) {
            positions[idx + 1] = camY + 45 + Math.random() * 15;
            positions[idx + 0] = camX + (Math.random() - 0.5) * RANGO_NIEVE_X;
            positions[idx + 2] = camZ + (Math.random() - 0.5) * RANGO_NIEVE_Z;
          }

          // Mantener la nube de nieve centrada en el desplazamiento del usuario
          if (Math.abs(positions[idx + 0] - camX) > RANGO_NIEVE_X * 0.55) {
            positions[idx + 0] = camX + (Math.random() - 0.5) * RANGO_NIEVE_X;
          }
          if (Math.abs(positions[idx + 2] - camZ) > RANGO_NIEVE_Z * 0.55) {
            positions[idx + 2] = camZ + (Math.random() - 0.5) * RANGO_NIEVE_Z;
          }
        }
        snowGeo.attributes.position.needsUpdate = true;
      }

      // B. Recorrido guiado automático por la red de POIs (al buscar o seleccionar un lugar)
      if (isNavigating && !isPaused && activePath.length >= 2) {
        currentDistance += moveSpeed * delta;
        const clampedDist = Math.min(currentDistance, totalPathLength);

        // Posición actual sobre el camino pre-verificado (libre de muros)
        poiGraphService.getPointOnPath(activePath, clampedDist, _scratchMoveVec);
        camera.position.copy(_scratchMoveVec);

        // Punto de anticipación (Look-Ahead) para girar suavemente en las curvas del camino
        const lookAheadDist = Math.min(clampedDist + lookAheadDistance, totalPathLength);
        poiGraphService.getPointOnPath(activePath, lookAheadDist, _scratchForwardDir);

        _scratchForwardDir.sub(_scratchMoveVec);
        _scratchForwardDir.y = 0; // Horizonte nivelado sin cabeceos verticales

        if (_scratchForwardDir.lengthSq() > 0.001) {
          targetYaw = Math.atan2(_scratchForwardDir.x, _scratchForwardDir.z) * (180 / Math.PI);
          targetPitch = 0;
        }

        const pct = Math.min(100, Math.round((clampedDist / totalPathLength) * 100));
        if (pct !== lastReportedPct) {
          lastReportedPct = pct;
          // Actualización directa del DOM sin provocar re-renderizado React por cada frame (60 FPS fluidos)
          if (progressBarRef.current) {
            progressBarRef.current.style.width = `${pct}%`;
          }
          if (badgeTextRef.current) {
            badgeTextRef.current.textContent = `Recorriendo (${pct}%)`;
          }
          if (pct % 10 === 0 || pct === 100) {
            setProgresoRecorrido(pct);
          }
        }

        // Comprobar llegada al destino
        if (currentDistance >= totalPathLength) {
          isNavigating = false;
          setNavegando(false);
          setProgresoRecorrido(100);

          // La cámara permanece en el POI más cercano sobre el camino exterior
          _scratchFinalPos.copy(activePath[activePath.length - 1]);
          resolverColisionCamara(_scratchFinalPos, prevCameraPos);
          camera.position.set(_scratchFinalPos.x, _scratchFinalPos.y, _scratchFinalPos.z);

          // Secuencia de llegada idéntica a Unity ArrivalSequence():
          // Rotación suave con Mathf.SmoothStep durante 1.0s para encarar el Empty / Lugar
          let destYaw = currentYaw;
          let destPitch = 0;
          const dest = destinoActivoRef.current;
          if (dest) {
            let destPos = dest;
            if (dest.meshName && sceneModel) {
              const obj = sceneModel.getObjectByName(dest.meshName);
              if (obj) {
                const wp = new THREE.Vector3();
                obj.getWorldPosition(wp);
                destPos = { x: wp.x, y: wp.y, z: wp.z };
              }
            }
            if (destPos.x !== undefined && destPos.z !== undefined) {
              const dx = destPos.x - _scratchFinalPos.x;
              const dz = destPos.z - _scratchFinalPos.z;
              const dHoriz = Math.hypot(dx, dz);
              if (dHoriz > 0.4) {
                destYaw = Math.atan2(dx, dz) * (180 / Math.PI);
                const dy = (destPos.y ?? _scratchFinalPos.y) - _scratchFinalPos.y;
                destPitch = Math.max(-20, Math.min(15, Math.atan2(dy, dHoriz) * (180 / Math.PI)));
              } else if (dest.yaw !== undefined) {
                destYaw = dest.yaw;
                destPitch = dest.pitch || 0;
              }
            } else if (dest.yaw !== undefined) {
              destYaw = dest.yaw;
              destPitch = dest.pitch || 0;
            }
          }

          isArriving = true;
          arrivalStartTime = performance.now();
          arrivalStartYaw = currentYaw;
          arrivalStartPitch = currentPitch;
          arrivalTargetYaw = destYaw;
          arrivalTargetPitch = destPitch;
        }
      }

      // C. Secuencia de llegada cinematográfica (idéntica a ArrivalSequence en Unity con Mathf.SmoothStep)
      if (isArriving) {
        const elapsed = (performance.now() - arrivalStartTime) / 1000.0;
        const tClamped = Math.min(1.0, Math.max(0.0, elapsed / arrivalDuration));
        const smoothT = tClamped * tClamped * (3.0 - 2.0 * tClamped);

        let dYaw = (arrivalTargetYaw - arrivalStartYaw) % 360;
        if (dYaw > 180) dYaw -= 360;
        if (dYaw < -180) dYaw += 360;

        currentYaw = arrivalStartYaw + dYaw * smoothT;
        targetYaw = currentYaw;

        currentPitch = arrivalStartPitch + (arrivalTargetPitch - arrivalStartPitch) * smoothT;
        targetPitch = currentPitch;

        if (tClamped >= 1.0) {
          isArriving = false;
          setHaLlegado(true);
          arrowGroup.visible = true;
          actualizarSiguienteNodoFlecha(true);

          if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            window.dispatchEvent(
              new CustomEvent('UniMapLlegada', {
                detail: {
                  destination: destinoActivoRef.current?.displayName || destinoActivoRef.current?.nombre || 'Destino'
                }
              })
            );
          }
        }
      }

      actualizarOrientacionCamara(delta);

      // D. Emisión continua de telemetría de la cámara cada 100ms (idéntico a UniMapTelemetriaCamara en Unity)
      const nowMs = performance.now();
      if (nowMs - lastTelemetryTime >= 100) {
        lastTelemetryTime = nowMs;
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
          const modo = isNavigating ? 'Navigating' : (isArriving ? 'Arriving' : 'Manual');
          const telemData = {
            x: parseFloat(camera.position.x.toFixed(2)),
            y: parseFloat(camera.position.y.toFixed(2)),
            z: parseFloat(camera.position.z.toFixed(2)),
            rot: parseFloat(currentYaw.toFixed(1)),
            pitch: parseFloat(currentPitch.toFixed(1)),
            fov: parseFloat(camera.fov.toFixed(1)),
            modo
          };
          window.dispatchEvent(new CustomEvent('UniMapTelemetriaCamara', { detail: telemData }));
          if (typeof window.dispatchReactUnityEvent === 'function') {
            window.dispatchReactUnityEvent('EnviarTelemetriaCamara', JSON.stringify(telemData));
          }
        }
      }

      // Animación del Pin 3D
      if (pinMesh && ringMesh) {
        const time = Date.now() * 0.003;
        pinMesh.position.y = basePosY + Math.sin(time) * 0.35;
        const scaleRing = 1 + Math.sin(time * 1.5) * 0.2;
        ringMesh.scale.set(scaleRing, scaleRing, 1);
      }

      // Renderizado dinámico de mallas de vegetación según visión de la cámara (Frustum Culling) y distancia
      if (instancedMeshesData.length > 0) {
        const camPos = camera.position;
        const camRot = camera.quaternion;
        if (camPos.distanceToSquared(lastCullCamPos) >= 2.25 || camRot.angleTo(lastCullCamRot) >= 0.05) {
          lastCullCamPos.copy(camPos);
          lastCullCamRot.copy(camRot);
          actualizarVisibilidadVegetacion(false);
        }
      }

      // Mantener sombras enfocadas y nítidas donde se encuentra la cámara
      if (sunLight.castShadow) {
        const camX = camera.position.x;
        const camZ = camera.position.z;
        if (Math.hypot(camX - sunLight.target.position.x, camZ - sunLight.target.position.z) > 10) {
          sunLight.target.position.set(camX, 0, camZ);
          sunLight.position.set(camX + sunOffset.x, sunOffset.y, camZ + sunOffset.z);
          sunLight.target.updateMatrixWorld();
          renderer.shadowMap.needsUpdate = true;
        }
      }

      if (useUltraQuality && composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      prevCameraPos.copy(camera.position);
    };
    animate();

    const handleResize = () => {
      if (!currentMount) return;
      const newW = currentMount.clientWidth;
      const newH = currentMount.clientHeight;
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
      const curDPR = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
      const effDPR = esMovil ? Math.min(curDPR, 1.15) : Math.min(curDPR, 1.75);
      renderer.setPixelRatio(effDPR);
      if (composer) {
        composer.setPixelRatio(effDPR);
        composer.setSize(newW, newH);
      }
    };
    window.addEventListener('resize', handleResize);

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined' && currentMount) {
      resizeObserver = new ResizeObserver(() => {
        handleResize();
      });
      resizeObserver.observe(currentMount);
    }

    // Handlers para eventos del puente global estilo Unity WebGL
    const handleUniMapMoverA = (e) => {
      const detail = e.detail;
      if (!detail) return;
      const coords = typeof detail === 'string' ? JSON.parse(detail) : detail;
      if (coords && coords.x !== undefined && coords.z !== undefined) {
        if (orientarDestinoRef.current) orientarDestinoRef.current(coords);
      }
    };

    const handleUniMapIrALugar = (e) => {
      const detail = e.detail;
      if (!detail) return;
      const lugar = typeof detail === 'string' ? detail : (detail.nombre || detail.lugar || detail.id);
      if (lugar && orientarDestinoRef.current) {
        orientarDestinoRef.current(lugar);
      }
    };

    const handleUniMapSolicitarCatalogo = () => {
      const cat = poiLibraryService.getCatalogJSON();
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent('UniMapCatalogo', { detail: cat }));
        if (typeof window.dispatchReactUnityEvent === 'function') {
          window.dispatchReactUnityEvent('EnviarCatalogo', cat);
        }
      }
    };

    const handleTemporadaChanged = (e) => {
      const detail = e.detail;
      if (detail && typeof detail.activa === 'boolean') {
        temporadaRef.current = detail.activa;
        setTemporadaNavidena(detail.activa);
        if (snowPoints) {
          snowPoints.visible = detail.activa;
        }
      }
    };

    window.addEventListener('UniMapMoverA', handleUniMapMoverA);
    window.addEventListener('UniMapIrALugar', handleUniMapIrALugar);
    window.addEventListener('UniMapSolicitarCatalogo', handleUniMapSolicitarCatalogo);
    window.addEventListener('unimap_temporada_changed', handleTemporadaChanged);

    return () => {
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      dom.removeEventListener('touchstart', onTouchStart);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
      dom.removeEventListener('touchcancel', onTouchEnd);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('unimap_theme_changed', handleThemeChange);
      window.removeEventListener('UniMapMoverA', handleUniMapMoverA);
      window.removeEventListener('UniMapIrALugar', handleUniMapIrALugar);
      window.removeEventListener('UniMapSolicitarCatalogo', handleUniMapSolicitarCatalogo);
      window.removeEventListener('unimap_temporada_changed', handleTemporadaChanged);
      cancelAnimationFrame(animationFrameId);
      aplicarAjusteEnEscenaRef.current = null;
      aplicarAjustesMasivosRef.current = null;
      if (currentMount && renderer.domElement) {
        currentMount.removeChild(renderer.domElement);
      }
      if (composer) composer.dispose();
      if (roomEnvTexture) roomEnvTexture.dispose();
      if (hdrCieloTexture) hdrCieloTexture.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      snowTexture.dispose();
    };
  }, []);

  // Manejar el toggle de la red de grafos
  const handleToggleRedGrafos = () => {
    const nuevoEstado = !mostrarRedGrafos;
    setMostrarRedGrafos(nuevoEstado);
    cambiarAjuste('mostrarGizmosGrafos', nuevoEstado);
  };

  // Manejar el toggle de calidad gráfica (Ultra Fotorrealista / Rendimiento)
  const handleToggleCalidad = () => {
    const nuevo = !calidadUltra;
    cambiarAjuste('modoUltra', nuevo);
  };

  return (
    <div className="visorCampusWrapper" ref={mountRef} style={{ touchAction: 'none' }}>
      {/* Indicador de estado y orientación 360° */}
      <div className={`badgePanoramico ${claseBadgePanoramico}`}>
        <Eye size={15} color="#38bdf8" />
        <span ref={badgeTextRef}>
          {navegando
            ? `Recorriendo (${progresoRecorrido}%)`
            : dandoPaso
            ? `Avanzando hacia ${nodoActualCamara}...`
            : haLlegado
            ? '¡Llegaste a tu destino! (Clic en flecha para seguir)'
            : `Paso a Paso • ${nodoActualCamara || 'POIs'} • Clic en flecha para avanzar`}
        </span>
      </div>

      {/* Barra vertical de herramientas y controles al lado */}
      <div className={`botonesControl3D ${claseControl3D}`}>
        {accionesExtra}
        {accionesExtra && <div className="separadorControles3D" />}
        <button
          type="button"
          className={`btn3DControl ${mostrarConfiguracion ? 'activoConfig' : ''}`}
          onClick={() => setMostrarConfiguracion((prev) => !prev)}
          title="Configuración Visual y Gráfica del Campus 3D (Iluminación, Sombras, Atmósfera, Rendimiento)"
        >
          <SlidersHorizontal size={17} />
        </button>
        <button
          type="button"
          className={`btn3DControl ${calidadUltra ? 'activoGizmo' : ''}`}
          onClick={handleToggleCalidad}
          title={
            calidadUltra
              ? 'Modo Gráfico: Ultra Fotorrealista (Cycles / Ambient Occlusion / Bloom activo)'
              : 'Modo Gráfico: Rendimiento (EEVEE PBR rápido)'
          }
        >
          <Sparkles size={17} />
        </button>
        <button
          type="button"
          className="btn3DControl"
          onClick={() => recentrarRef.current && recentrarRef.current()}
          title="Reorientar / Volver a la entrada"
        >
          <RotateCcw size={17} />
        </button>
      </div>

      {/* PANEL DE CONTROL DE RECORRIDO (Aparece automáticamente al buscar o presionar un botón) */}
      {rutaCalculada && (
        <div
          className={`panelRecorridoCamara ${navegando ? 'enRecorridoActivo' : ''} ${
            panelMinimizado ? 'panelMinimizado' : ''
          } ${claseRecorrido}`}
        >
          {/* Cabecera / Información de ruta: visible si no está minimizado */}
          {!panelMinimizado ? (
            <div className="infoRutaHeader">
              <Footprints size={18} color="#38bdf8" />
              <div className="textosRuta">
                <span className="distanciaRuta">
                  {navegando
                    ? `Viajando hacia ${destinoActivo?.displayName || destinoActivo?.nombre}...`
                    : haLlegado
                    ? `Destino alcanzado: ${destinoActivo?.displayName || destinoActivo?.nombre}`
                    : `Ruta de ${rutaCalculada.distanciaMetros}m (${rutaCalculada.puntos.length} POIs)`}
                </span>
                <span className="detallesRuta">
                  {navegando
                    ? `${progresoRecorrido}% completado (${rutaCalculada.distanciaMetros}m totales)`
                    : 'Red de caminos con verificación de muros Mesh_'}
                </span>
              </div>
              {navegando && (
                <button
                  type="button"
                  className="btnToggleMinimizarRecorrido"
                  onClick={() => setPanelMinimizado(true)}
                  title="Minimizar letrero para despejar la vista"
                  aria-label="Minimizar panel"
                >
                  <ChevronUp size={16} />
                </button>
              )}
            </div>
          ) : (
            /* Modo minimizado: en recorrido muestra una mini cápsula informativa con chevron para reabrir */
            navegando && (
              <div className="infoRutaHeaderMin">
                <div className="infoMiniRuta">
                  <Footprints size={14} color="#38bdf8" />
                  <span className="tituloMinimizado">
                    {destinoActivo?.displayName || destinoActivo?.nombre || 'Recorrido'}
                  </span>
                  <span className="pctMiniRuta">{progresoRecorrido}%</span>
                </div>
                <button
                  type="button"
                  className="btnToggleMinimizarRecorrido"
                  onClick={() => setPanelMinimizado(false)}
                  title="Mostrar detalles de ruta"
                  aria-label="Expandir panel"
                >
                  <ChevronDown size={15} />
                </button>
              </div>
            )
          )}

          <div className="accionesRecorrido">
            {navegando && (
              <>
                <button
                  type="button"
                  className="btnAccionRuta btnPausarRuta"
                  onClick={() => pausarRecorridoRef.current && pausarRecorridoRef.current()}
                  title={pausado ? 'Reanudar avance' : 'Pausar avance'}
                >
                  {pausado ? <Play size={15} /> : <Pause size={15} />}
                  <span>{pausado ? 'Reanudar' : 'Pausar'}</span>
                </button>
                <button
                  type="button"
                  className="btnAccionRuta btnSaltarRuta"
                  onClick={() => saltarDestinoRef.current && saltarDestinoRef.current()}
                  title="Saltar directamente al destino"
                >
                  <Zap size={15} />
                  <span>Llegar Ya</span>
                </button>
                <button
                  type="button"
                  className="btnAccionRuta btnDetenerRuta"
                  onClick={() => detenerRecorridoRef.current && detenerRecorridoRef.current()}
                  title="Detener recorrido y quedarse en el POI actual"
                >
                  <Square size={14} />
                  <span>Detener</span>
                </button>
              </>
            )}

            {haLlegado && (
              <div className="avisoLlegada">
                <CheckCircle2 size={16} color="#22c55e" />
                <span>¡Has llegado! Usa el ratón o pantalla para mirar en 360°</span>
              </div>
            )}
          </div>

          {/* Barra de progreso animada del recorrido */}
          {(navegando || haLlegado) && (
            <div className="barraProgresoTrack">
              <div
                ref={progressBarRef}
                className="barraProgresoFill"
                style={{ width: `${progresoRecorrido}%` }}
              />
            </div>
          )}
        </div>
      )}

      {cargando && (
        <div className="loadingOverlay3D">
          <div className="loadingSpinnerBox">
            <Loader2 className="animate-spin" size={36} color={desdeCache ? '#10b981' : '#38bdf8'} />
            <div className="loadingTextGroup">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {desdeCache && <Zap size={18} color="#10b981" />}
                {desdeCache ? 'Campus 3D (Caché Local)' : 'Cargando Campus 3D...'}
              </h3>
              <p>{subtituloCarga}</p>
              {progresoCarga > 0 && <span className="pctLoading">{progresoCarga}%</span>}
            </div>
          </div>
        </div>
      )}

      {errorCarga && (
        <div className="errorOverlay3D">
          <Compass size={32} color="#ef4444" />
          <p>{errorCarga}</p>
        </div>
      )}

      {/* Modal / Panel Flotante de Configuración Gráfica y Visual del Campus 3D */}
      {mostrarConfiguracion && (
        <PanelConfiguracionMapa
          ajustes={ajustesGraficos}
          onCambiarAjuste={cambiarAjuste}
          onAplicarPreset={aplicarPreset}
          onRestablecer={restablecerAjustes}
          onCerrar={() => setMostrarConfiguracion(false)}
          forzarInicioGuia={triggerGuiaConfig}
        />
      )}
    </div>
  );
}
