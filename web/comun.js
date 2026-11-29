// Funciones compartidas por el catálogo (index.html) y el alta (nuevo.html)

const IMAGEN_SIN_FOTO = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300'><rect width='100%' height='100%' fill='%23e2e8f0'/><text x='50%' y='50%' text-anchor='middle' fill='%2364748b' font-family='sans-serif'>Sin imagen</text></svg>";

// Lista de fotos de un defecto. Acepta el formato nuevo (imagenes) y el antiguo (imagenUrl).
function fotosDe(def) {
    if (Array.isArray(def.imagenes) && def.imagenes.length) return def.imagenes;
    return def.imagenUrl ? [def.imagenUrl] : [];
}

// Sube una lista de archivos y devuelve sus URLs, en el mismo orden
async function subirFotos(files) {
    const urls = [];
    for (const file of files) {
        const res = await fetch('/api/subir-foto', {
            method: 'POST',
            headers: cabecerasAutorizadas(),
            body: file
        });
        if (!res.ok) throw new Error(res.status === 401
            ? 'Clave no válida o caducada.'
            : `No se pudo subir la foto "${file.name}" (${res.status}).`);
        const data = await res.json();
        urls.push(data.url);
    }
    return urls;
}
