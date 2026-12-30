
const cliente = window.supabaseClient;

const campoBusqueda = document.getElementById("busqueda");
const categoriaFiltro = document.getElementById("categoriaFiltro");
const ordenFiltro = document.getElementById("ordenFiltro");
const lista = document.getElementById("listaPublicaciones");
const cantidad = document.getElementById("cantidadResultados");
const sinResultados = document.getElementById("sinResultados");

let publicaciones = [];
let favoritosIds = [];

const categorias = [
  "Compra y venta",
  "Servicios",
  "Gastronomía",
  "Empleos",
  "Ofertas",
  "Eventos",
  "Comunidad",
  "Comercios",
  "Viajes compartidos"
];


categorias.forEach(categoria => {
  const opcion = document.createElement("option");
  opcion.value = categoria;
  opcion.textContent = categoria;
  categoriaFiltro.appendChild(opcion);
});

function formatoPrecio(precio) {
  if (!precio || Number(precio) === 0) return "Consultar precio";

  return Number(precio).toLocaleString("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  });
}
function formatoFechaViaje(fecha) {
  if (!fecha) return "Fecha a confirmar";

  const partes = fecha.split("-");

  if (partes.length !== 3) return fecha;

  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

async function cargarPublicaciones() {
  lista.innerHTML = "<p>Cargando publicaciones...</p>";

  const { data, error } = await cliente
    .from("publicaciones")
    .select("*")
    .eq("estado", "activa")
    .order("creado_en", { ascending: false });

  if (error) {
    console.error(error);
    lista.innerHTML = "<p>No pudimos cargar las publicaciones.</p>";
    return;
  }

  publicaciones = data || [];
  favoritosIds = await window.NexoFavoritos.obtenerIds();

  filtrarPublicaciones();
}

function mostrarPublicaciones(datos) {
  lista.innerHTML = "";

  datos.forEach(publicacion => {
    const tarjeta = document.createElement("article");
    tarjeta.className = "publicacion-card";

    const foto = document.createElement("div");
    foto.className = "publicacion-foto";

    if (publicacion.imagen_url) {
      const imagen = document.createElement("img");
      imagen.src = publicacion.imagen_url;
      imagen.alt = publicacion.nombre || "Publicación";
      imagen.loading = "lazy";
      foto.appendChild(imagen);
    } else {
      foto.textContent = publicacion.icono || "📌";
    }

    if (publicacion.destacada) {
      const etiqueta = document.createElement("span");
      etiqueta.className = "etiqueta-destacada";
      etiqueta.textContent = "DESTACADO";
      foto.appendChild(etiqueta);
    }

    const botonFavorito = document.createElement("button");
    botonFavorito.className = "boton-favorito";
    botonFavorito.type = "button";

    const estaGuardado = favoritosIds.includes(publicacion.id);

    botonFavorito.textContent = estaGuardado ? "♥" : "♡";
    botonFavorito.setAttribute(
      "aria-label",
      estaGuardado ? "Quitar de favoritos" : "Guardar en favoritos"
    );

    botonFavorito.addEventListener("click", async evento => {
      evento.stopPropagation();
      botonFavorito.disabled = true;

      const resultado = await window.NexoFavoritos.alternar(publicacion.id);

      if (resultado !== null) {
        if (resultado) {
          favoritosIds.push(publicacion.id);
        } else {
          favoritosIds = favoritosIds.filter(
            id => id !== publicacion.id
          );
        }

        botonFavorito.textContent = resultado ? "♥" : "♡";
        botonFavorito.setAttribute(
          "aria-label",
          resultado ? "Quitar de favoritos" : "Guardar en favoritos"
        );
      }

      botonFavorito.disabled = false;
    });

    const informacion = document.createElement("div");
    informacion.className = "publicacion-info";

    const categoria = document.createElement("p");
    categoria.className = "publicacion-categoria";
    categoria.textContent = publicacion.categoria || "";

    const nombre = document.createElement("h3");
    nombre.textContent = publicacion.nombre || "";

    const precio = document.createElement("p");
precio.className = "publicacion-precio";

if (publicacion.categoria === "Viajes compartidos") {
  if (publicacion.modalidad_pago === "Compartir gastos") {
    precio.textContent = "🤝 Compartir gastos";
  } else {
    precio.textContent = formatoPrecio(publicacion.precio_por_persona) + " por persona";
  }
} else {
  precio.textContent = formatoPrecio(publicacion.precio);
}

    const detalle = document.createElement("p");
    detalle.className = "publicacion-detalle";
    detalle.textContent =
      "📍 " + (publicacion.ubicacion || "Jáchal") +
      (publicacion.detalle ? " · " + publicacion.detalle : "");

    informacion.append(categoria, nombre, precio, detalle);

// INFORMACIÓN ESPECIAL PARA VIAJES
if (publicacion.categoria === "Viajes compartidos") {
  const datosViaje = document.createElement("div");
  datosViaje.className = "datos-viaje-card";

  const fecha = document.createElement("p");
  fecha.textContent =
    "📅 " + formatoFechaViaje(publicacion.fecha_viaje) +
    (publicacion.hora_viaje ? " · " + publicacion.hora_viaje.slice(0, 5) : "");

  const recorrido = document.createElement("p");
  recorrido.textContent =
    "🛣️ " + (publicacion.origen || "Origen") +
    " → " + (publicacion.destino || "Destino");

  const asientos = document.createElement("p");
  asientos.textContent =
    "💺 " + (publicacion.asientos_disponibles || 0) +
    " asientos disponibles";

  const equipaje = document.createElement("p");
  equipaje.textContent =
    "🧳 Equipaje: " + (publicacion.equipaje || "A coordinar");

  datosViaje.append(fecha, recorrido, asientos, equipaje);
  informacion.appendChild(datosViaje);
}

tarjeta.append(foto, botonFavorito, informacion);

    tarjeta.addEventListener("click", () => {
      window.location.href =
        "detalle.html?id=" + encodeURIComponent(publicacion.id);
    });

    lista.appendChild(tarjeta);
  });

  cantidad.textContent =
    datos.length + (datos.length === 1 ? " resultado" : " resultados");

  sinResultados.hidden = datos.length !== 0;
}

function filtrarPublicaciones() {
  const texto = campoBusqueda.value.toLowerCase().trim();
  const categoria = categoriaFiltro.value;
  const orden = ordenFiltro.value;

  let resultados = publicaciones.filter(publicacion => {
   const coincideTexto =
  (publicacion.nombre || "").toLowerCase().includes(texto) ||
  (publicacion.categoria || "").toLowerCase().includes(texto) ||
  (publicacion.detalle || "").toLowerCase().includes(texto) ||
  (publicacion.origen || "").toLowerCase().includes(texto) ||
  (publicacion.destino || "").toLowerCase().includes(texto);
    const coincideCategoria =
      categoria === "Todas" || publicacion.categoria === categoria;

    return coincideTexto && coincideCategoria;
  });

  if (orden === "menor") {
    resultados.sort((a, b) => Number(a.precio) - Number(b.precio));
  }

  if (orden === "mayor") {
    resultados.sort((a, b) => Number(b.precio) - Number(a.precio));
  }

  if (orden === "recientes") {
    resultados.sort((a, b) =>
      new Date(b.creado_en) - new Date(a.creado_en)
    );
  }

  mostrarPublicaciones(resultados);
}

campoBusqueda.addEventListener("input", filtrarPublicaciones);
categoriaFiltro.addEventListener("change", filtrarPublicaciones);
ordenFiltro.addEventListener("change", filtrarPublicaciones);

document.getElementById("btnBuscar")
  .addEventListener("click", filtrarPublicaciones);

document.getElementById("publicar").addEventListener("click", () => {
  window.location.href = "publicar.html";
});

const parametros = new URLSearchParams(window.location.search);
campoBusqueda.value = parametros.get("q") || "";

cargarPublicaciones();