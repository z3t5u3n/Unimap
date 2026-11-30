/**
 * Catálogo Centralizado de Poses y Expresiones de Camelia (WebP 540x900)
 * Todas las imágenes están optimizadas a 48-50 KB y precargadas en el navegador
 * para transiciones instantáneas (0ms) en cualquier manual interactivo del sistema.
 */

export const CAMELIA_POSES = {
  // Poses utilizadas en el manual de perfil / datos
  BIENVENIDA: '/Img/Img_Camelia/1.webp',      // Saludo inicial con la mano
  DOCUMENTO: '/Img/Img_Camelia/2.webp',       // Señalando / Explicación
  EDICION: '/Img/Img_Camelia/30.webp',        // Sugerencia / Edición
  ESTADISTICAS: '/Img/Img_Camelia/31.webp',   // Métricas / Indicador
  ESTUDIANTE: '/Img/Img_Camelia/32.webp',     // Rol académico / Aprobación
  FINALIZAR: '/Img/Img_Camelia/40.webp',      // Celebración / Listo para explorar

  // Poses adicionales listas para los siguientes manuales (Mapa, Buscador, Puntos de inicio, etc.)
  MAPA_VISTA: '/Img/Img_Camelia/41.webp',     // Pose 41
  NAVEGACION: '/Img/Img_Camelia/42.webp',     // Pose 42
  BUSCADOR: '/Img/Img_Camelia/50.webp',       // Pose 50
  RECORRIDO: '/Img/Img_Camelia/51.webp',      // Pose 51
  EDIFICIOS: '/Img/Img_Camelia/52.webp',      // Pose 52
};

/**
 * Array ordenado con todas las 11 poses optimizadas de Camelia
 */
export const TODAS_LAS_POSES_CAMELIA = [
  CAMELIA_POSES.BIENVENIDA,
  CAMELIA_POSES.DOCUMENTO,
  CAMELIA_POSES.EDICION,
  CAMELIA_POSES.ESTADISTICAS,
  CAMELIA_POSES.ESTUDIANTE,
  CAMELIA_POSES.FINALIZAR,
  CAMELIA_POSES.MAPA_VISTA,
  CAMELIA_POSES.NAVEGACION,
  CAMELIA_POSES.BUSCADOR,
  CAMELIA_POSES.RECORRIDO,
  CAMELIA_POSES.EDIFICIOS,
];

export default CAMELIA_POSES;
