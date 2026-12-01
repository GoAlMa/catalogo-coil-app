// Comprobar si ya estás logueado como Fernando en este navegador
let esFernando = false; // Se confirma con el servidor al cargar (ver verificarSesion)
let listaDefectos = [];
let defectoSeleccionado = null;

document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') document.querySelectorAll('.modal').forEach(m => { if (m.style.display === 'flex') m.style.display = 'none'; });
    });
    document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m) m.style.display = 'none'; }));
    verificarSesion().then(() => {
        aplicarModoSegunRol();
        cargarDefectos();
    });

    // Eventos de búsqueda y filtros
    document.getElementById('searchInput').addEventListener('input', filtrarDefectos);
    document.getElementById('categoryFilter').addEventListener('change', filtrarDefectos);
    document.getElementById('subCategoryFilter').addEventListener('change', filtrarDefectos);
    document.getElementById('btnLimpiarFiltros').addEventListener('click', limpiarFiltros);

    document.getElementById('editForm').addEventListener('submit', guardarEdicionDefecto);

    document.getElementById('btnEditarModal').addEventListener('click', () => {
        if (esFernando && defectoSeleccionado) {
            cerrarModal('modalDetalle');
            abrirModalEditar(defectoSeleccionado);
        }
    });

    document.getElementById('btnBorrarModal').addEventListener('click', () => {
        if (esFernando && defectoSeleccionado) {
            borrarDefecto(defectoSeleccionado.id);
        }
    });
});

// Función que oculta o muestra los elementos de administración según el rol
function aplicarModoSegunRol() {
    const btnAcceso = document.getElementById('btnAccesoFernando');
    const elementosAdmin = document.querySelectorAll('.admin-only');

    if (esFernando) {
        if (btnAcceso) {
            btnAcceso.textContent = 'Modo edición activo';
            btnAcceso.style.borderColor = '#16a34a';
            btnAcceso.style.color = '#16a34a';
        }
        elementosAdmin.forEach(el => el.style.display = 'inline-block');
    } else {
        if (btnAcceso) {
            btnAcceso.textContent = 'Acceso de edición';
        }
        elementosAdmin.forEach(el => el.style.display = 'none');
    }
}

// Ventana para pedir la contraseña
async function pedirAccesoFernando() {
    if (esFernando) {
        if (confirm("¿Deseas salir del modo Fernando y volver a Modo Lector?")) {
            localStorage.removeItem('coil_token');
            location.reload();
        }
        return;
    }

    const token = prompt("Introduce la clave de acceso:");
    if (token === null) return;

    localStorage.setItem('coil_token', token.trim());
    if (await verificarSesion()) {
        alert("¡Acceso concedido!");
        location.reload();
    } else {
        localStorage.removeItem('coil_token');
        alert("Clave incorrecta.");
    }
}

// Cabeceras con el token guardado en este navegador (si existe)
function cabecerasAutorizadas(extra = {}) {
    const token = localStorage.getItem('coil_token');
    return token ? { ...extra, 'Authorization': 'Bearer ' + token } : { ...extra };
}

// Pregunta al servidor si el token es valido. El servidor es quien decide, no el cliente.
async function verificarSesion() {
    try {
        const res = await fetch('/api/sesion', { headers: cabecerasAutorizadas() });
        esFernando = res.ok;
    } catch (err) {
        esFernando = false;
    }
    return esFernando;
}


async function cargarDefectos() {
    try {
        const res = await fetch('/api/defectos');
        listaDefectos = await res.json();

        // Poblar los desplegables automáticamente con lo que haya guardado
        poblarFiltrosDinamicos(listaDefectos);

        renderGrid(listaDefectos);
    } catch (err) {
        console.error("Error al cargar defectos:", err);
    }
}

// Normaliza un texto para comparar: forma Unicode NFC, sin espacios sobrantes
function normalizarTexto(valor) {
    return (valor || '').normalize('NFC').trim();
}

// Devuelve valores únicos sin duplicados por normalización (conserva la primera forma vista)
function valoresUnicosNormalizados(valores) {
    const vistos = new Map();
    valores.forEach(v => {
        const t = normalizarTexto(v);
        const clave = t.toLowerCase();
        if (t && !vistos.has(clave)) vistos.set(clave, t);
    });
    return [...vistos.values()].sort((a, b) => a.localeCompare(b, 'es'));
}

// Función para rellenar los desplegables con valores únicos de la base de datos
function poblarFiltrosDinamicos(defectos) {
    const catSelect = document.getElementById('categoryFilter');
    const subCatSelect = document.getElementById('subCategoryFilter');

    // Mantener la opción por defecto limpia
    catSelect.innerHTML = '<option value="">Todas las Categorías</option>';
    subCatSelect.innerHTML = '<option value="">Todas las Subcategorías</option>';

    // Extraer categorías y subcategorías únicas (evitando vacíos o nulos).
    // Se normalizan (NFC, sin espacios, sin mayúsculas) para que variantes
    // visualmente idénticas, como "Instalación" escrita con otra codificación
    // o con espacios sobrantes, no aparezcan como opciones duplicadas.
    const categoriasUnicas = valoresUnicosNormalizados(defectos.map(d => d.categoria));
    const subcategoriasUnicas = valoresUnicosNormalizados(defectos.map(d => d.subcategoria));

    categoriasUnicas.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat;
        catSelect.appendChild(opt);
    });

    subcategoriasUnicas.forEach(sub => {
        const opt = document.createElement('option');
        opt.value = sub;
        opt.textContent = sub;
        subCatSelect.appendChild(opt);
    });
}

function renderGrid(defectos) {
    const grid = document.getElementById('gridDefectos');
    grid.innerHTML = '';

    const contador = document.getElementById('resultCount');
    if (contador) contador.textContent = defectos.length === 1 ? '1 defecto' : `${defectos.length} defectos`;

    if (defectos.length === 0) {
        const vacio = document.createElement('p');
        vacio.style.cssText = 'grid-column: 1/-1; text-align:center; color:#666;';
        vacio.textContent = 'No se encontraron defectos.';
        grid.appendChild(vacio);
        return;
    }

    defectos.forEach(def => {
        const fotos = fotosDe(def);
        const card = document.createElement('div');
        card.className = 'card';

        const img = document.createElement('img');
        img.src = fotos[0] || IMAGEN_SIN_FOTO;
        img.alt = def.titulo || 'Defecto';
        img.onerror = () => { img.src = IMAGEN_SIN_FOTO; };

        const body = document.createElement('div');
        body.className = 'card-body';

        const titulo = document.createElement('div');
        titulo.className = 'card-title';
        titulo.textContent = def.titulo || '';

        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = `${def.categoria || ''}${def.subcategoria ? ' / ' + def.subcategoria : ''}`;

        body.appendChild(titulo);
        body.appendChild(badge);
        card.appendChild(img);
        if (fotos.length > 1) {
            const contadorFotos = document.createElement('span');
            contadorFotos.className = 'fotos-count';
            contadorFotos.textContent = `📷 ${fotos.length}`;
            card.appendChild(contadorFotos);
        }
        card.appendChild(body);

        card.onclick = () => abrirModalDetalle(def);
        grid.appendChild(card);
    });
}

// Galería de la ficha: fotos del defecto abierto y la posición actual
let fotosDetalle = [];
let indiceFoto = 0;

function abrirModalDetalle(def) {
    defectoSeleccionado = def;
    fotosDetalle = fotosDe(def);
    indiceFoto = 0;
    mostrarFotoDetalle();
    document.getElementById('detailTitle').textContent = def.titulo;
    document.getElementById('detailBadge').textContent = `${def.categoria} ${def.subcategoria ? ' / ' + def.subcategoria : ''}`;
    document.getElementById('detailCausa').textContent = def.causa;
    document.getElementById('detailSolucion').textContent = def.solucion;

    document.getElementById('modalDetalle').style.display = 'flex';
}

function mostrarFotoDetalle() {
    const img = document.getElementById('detailImg');
    img.src = fotosDetalle[indiceFoto] || IMAGEN_SIN_FOTO;
    img.alt = 'Fotografía de ' + ((defectoSeleccionado && defectoSeleccionado.titulo) || 'defecto');

    const hayVarias = fotosDetalle.length > 1;
    document.getElementById('detailNav').style.display = hayVarias ? 'flex' : 'none';
    document.getElementById('detailContador').textContent = `${indiceFoto + 1} / ${fotosDetalle.length}`;
}

function cambiarFoto(paso) {
    if (fotosDetalle.length === 0) return;
    indiceFoto = (indiceFoto + paso + fotosDetalle.length) % fotosDetalle.length;
    mostrarFotoDetalle();
}

// Fotos que se están editando: las existentes (quitar una solo la quita de la lista, no borra el fichero) y las nuevas
let fotosEdicion = [];

function abrirModalEditar(def) {
    document.getElementById('editId').value = def.id;
    document.getElementById('editTitulo').value = def.titulo;
    document.getElementById('editCategoria').value = def.categoria || '';
    document.getElementById('editSubcategoria').value = def.subcategoria || '';
    document.getElementById('editCausa').value = def.causa;
    document.getElementById('editSolucion').value = def.solucion;
    document.getElementById('editFoto').value = '';

    fotosEdicion = [...fotosDe(def)];
    pintarFotosEdicion();

    document.getElementById('modalEditar').style.display = 'flex';
}

function pintarFotosEdicion() {
    const contenedor = document.getElementById('editFotos');
    contenedor.textContent = '';

    fotosEdicion.forEach((url, i) => {
        const item = document.createElement('div');
        item.className = 'foto-editar';

        const img = document.createElement('img');
        img.src = url;
        img.alt = `Foto ${i + 1}`;

        const quitar = document.createElement('button');
        quitar.type = 'button';
        quitar.className = 'btn-ghost';
        quitar.textContent = 'Quitar';
        quitar.onclick = () => {
            fotosEdicion.splice(i, 1);
            pintarFotosEdicion();
        };

        item.appendChild(img);
        item.appendChild(quitar);
        contenedor.appendChild(item);
    });

    if (fotosEdicion.length === 0) {
        const vacio = document.createElement('p');
        vacio.className = 'ayuda';
        vacio.textContent = 'Este defecto no tiene fotos.';
        contenedor.appendChild(vacio);
    }
}

function cerrarModal(id) {
    document.getElementById(id).style.display = 'none';
}

function filtrarDefectos() {
    const text = document.getElementById('searchInput').value.toLowerCase();
    const cat = document.getElementById('categoryFilter').value;
    const subCat = document.getElementById('subCategoryFilter').value;

    const filtrados = listaDefectos.filter(d => {
        const coincideTexto = (d.titulo || '').toLowerCase().includes(text) ||
                              (d.causa || '').toLowerCase().includes(text) ||
                              (d.solucion || '').toLowerCase().includes(text);

        const coincideCat = cat === '' || normalizarTexto(d.categoria).toLowerCase() === cat.toLowerCase();
        const coincideSubCat = subCat === '' || normalizarTexto(d.subcategoria).toLowerCase() === subCat.toLowerCase();

        return coincideTexto && coincideCat && coincideSubCat;
    });

    const hayFiltros = text !== '' || cat !== '' || subCat !== '';
    const btnLimpiar = document.getElementById('btnLimpiarFiltros');
    if (btnLimpiar) btnLimpiar.style.display = hayFiltros ? '' : 'none';

    renderGrid(filtrados);
}

function limpiarFiltros() {
    document.getElementById('searchInput').value = '';
    document.getElementById('categoryFilter').value = '';
    document.getElementById('subCategoryFilter').value = '';
    filtrarDefectos();
}

async function guardarEdicionDefecto(e) {
    e.preventDefault();
    if (!esFernando) return; // Seguridad extra

    const id = parseInt(document.getElementById('editId').value);
    const index = listaDefectos.findIndex(d => d.id === id);

    if (index === -1) return;

    const fotoInput = document.getElementById('editFoto');
    let imagenes = [...fotosEdicion];

    // Subir las fotos nuevas y añadirlas al final de la lista
    if (fotoInput.files.length > 0) {
        try {
            imagenes = imagenes.concat(await subirFotos([...fotoInput.files]));
        } catch (err) {
            alert('No se pudieron subir las fotos: ' + err.message);
            return;
        }
    }

    // Actualizar datos incluyendo subcategoría
    listaDefectos[index] = {
        id: id,
        titulo: document.getElementById('editTitulo').value,
        categoria: document.getElementById('editCategoria').value,
        subcategoria: document.getElementById('editSubcategoria').value,
        imagenes: imagenes,
        imagenUrl: imagenes[0] || null, // compatibilidad con el formato antiguo
        causa: document.getElementById('editCausa').value,
        solucion: document.getElementById('editSolucion').value
    };

    try {
        await guardarJSON();
    } catch (err) {
        alert('No se pudo guardar: ' + err.message);
        return;
    }

    // Actualizar también los desplegables por si cambió la categoría o subcategoría
    poblarFiltrosDinamicos(listaDefectos);

    cerrarModal('modalEditar');
    renderGrid(listaDefectos);
}

async function borrarDefecto(id) {
    if (!esFernando) return; // Seguridad extra

    if (confirm("¿Estás seguro de que deseas eliminar este defecto del catálogo?")) {
        listaDefectos = listaDefectos.filter(d => d.id !== id);
        try {
            await guardarJSON();
        } catch (err) {
            alert('No se pudo borrar: ' + err.message);
            return;
        }

        // Actualizar desplegables tras borrar
        poblarFiltrosDinamicos(listaDefectos);

        cerrarModal('modalDetalle');
        renderGrid(listaDefectos);
    }
}

async function guardarJSON() {
    const res = await fetch('/api/defectos', {
        method: 'POST',
        headers: cabecerasAutorizadas({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(listaDefectos)
    });
    if (res.status === 401) throw new Error('Clave no válida o caducada. Vuelve a acceder en modo Fernando.');
    if (!res.ok) throw new Error(`El servidor respondió ${res.status}`);
}
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .catch(err => console.error('SW error:', err));
    });
}
