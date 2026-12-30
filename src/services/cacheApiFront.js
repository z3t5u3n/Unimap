/**
 * Caché ligero en sessionStorage para endpoints de catálogos y configuración
 * que no cambian en cada recarga de página.
 */
export async function fetchConCacheSesion(clave, url, ttlMs = 5 * 60 * 1000) {
  try {
    const guardado = sessionStorage.getItem(clave);
    if (guardado) {
      const { datos, expira } = JSON.parse(guardado);
      if (Date.now() < expira) return datos;
    }
  } catch (_) {}

  const res = await fetch(url, {
    headers: { Accept: 'application/json' }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const datos = await res.json();

  try {
    sessionStorage.setItem(clave, JSON.stringify({
      datos,
      expira: Date.now() + ttlMs
    }));
  } catch (_) {}

  return datos;
}
