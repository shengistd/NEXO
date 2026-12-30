
// ======================================
// NEXO - INICIO CONECTADO A SUPABASE
// ======================================

const cliente = window.supabaseClient;

const categorias = [
  { nombre: "Viajes compartidos", icono: "🚗" },
  { nombre: "Compra y venta", icono: "🛍️" },
  { nombre: "Servicios", icono: "🔧" },
  { nombre: "Empleos", icono: "💼" },
  { nombre: "Gastronomía", icono: "🍕" },
  { nombre: "Ofertas", icono: "🏷️" },
  { nombre: "Eventos", icono: "🎉" },
  { nombre: "Comunidad", icono: "👥" },
  { nombre: "Comercios", icono: "🏪" }
  
];

function formatoPrecio(precio) {
  if (!precio || Number(precio) === 0) {
    return "Consultar precio";
  }

  return Number(precio).toLocaleString("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  });
}

// ======================================
// CATEGORÍAS
// ======================================

const contenedorCategorias = document.getElementById("categorias");

categorias.forEach(categoria => {
  const elemento = document.createElement("div");
  elemento.className = "categoria";

  const icono = document.createElement("div");
  icono.className = "categoria-icono";
  icono.textContent = categoria.icono;

  const nombre = document.createElement("p");
  nombre.textContent = categoria.nombre;

  elemento.append(icono, nombre);

  elemento.addEventListener("click", () => {
    window.location.href =
      "explorar.html?q=" + encodeURIComponent(categoria.nombre);
  });

  contenedorCategorias.appendChild(elemento);
});

// ======================================
// TARJETAS DE PUBLICACIONES
// ======================================

function mostrarPublicaciones(datos, contenedor) {
  contenedor.innerHTML = "";

  if (!datos || datos.length === 0) {
    const mensaje = document.createElement("p");
    mensaje.className = "mensaje-vacio";
    mensaje.textContent = "Todavía no hay publicaciones disponibles.";

    contenedor.appendChild(mensaje);
    return;
  }

  datos.forEach(publicacion => {
    const tarjeta = document.createElement("article");
    tarjeta.className = "producto";

    const foto = document.createElement("div");
    foto.className = "producto-imagen";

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

    const informacion = document.createElement("div");
    informacion.className = "producto-info";

    const nombre = document.createElement("h3");
    nombre.textContent = publicacion.nombre || "Publicación";

    const precio = document.createElement("p");
    precio.className = "precio";
    precio.textContent = formatoPrecio(publicacion.precio);

    const detalle = document.createElement("p");
    detalle.className = "detalle";
    detalle.textContent =
      "📍 " + (publicacion.ubicacion || "Jáchal") +
      (publicacion.detalle ? " · " + publicacion.detalle : "");

    informacion.append(nombre, precio, detalle);
    tarjeta.append(foto, informacion);

    tarjeta.addEventListener("click", () => {
      window.location.href =
        "detalle.html?id=" + encodeURIComponent(publicacion.id);
    });

    contenedor.appendChild(tarjeta);
  });
}

// ======================================
// CARGAR PUBLICACIONES REALES
// ======================================

async function cargarInicio() {
  const contenedorDestacadas = document.getElementById("productos");
  const contenedorRecientes = document.getElementById("recientes");
  const contenedorServicios = document.getElementById("servicios");

  contenedorDestacadas.innerHTML = "<p class='mensaje-vacio'>Cargando...</p>";
  contenedorRecientes.innerHTML = "<p class='mensaje-vacio'>Cargando...</p>";
  contenedorServicios.innerHTML = "<p class='mensaje-vacio'>Cargando...</p>";

  const { data, error } = await cliente
    .from("publicaciones")
    .select("*")
    .eq("estado", "activa")
    .order("creado_en", { ascending: false });

  if (error) {
    console.error("Error al cargar el inicio:", error);

    contenedorDestacadas.innerHTML =
      "<p class='mensaje-vacio'>No se pudieron cargar las publicaciones.</p>";

    contenedorRecientes.innerHTML = "";
    contenedorServicios.innerHTML = "";
    return;
  }

  const publicaciones = data || [];

  const destacadas = publicaciones
    .filter(publicacion => publicacion.destacada)
    .slice(0, 8);

  const recientes = publicaciones.slice(0, 8);

  const servicios = publicaciones
    .filter(publicacion => publicacion.categoria === "Servicios")
    .slice(0, 8);

  mostrarPublicaciones(destacadas, contenedorDestacadas);
  mostrarPublicaciones(recientes, contenedorRecientes);
  mostrarPublicaciones(servicios, contenedorServicios);
}

// ======================================
// BUSCADOR
// ======================================

const campoBusqueda = document.getElementById("busqueda");

function buscar() {
  const texto = campoBusqueda.value.trim();

  window.location.href =
    "explorar.html?q=" + encodeURIComponent(texto);
}

document.getElementById("btnBuscar")
  .addEventListener("click", buscar);

campoBusqueda.addEventListener("keydown", evento => {
  if (evento.key === "Enter") {
    buscar();
  }
});

// ======================================
// BOTÓN PUBLICAR
// ======================================

document.getElementById("publicar")
  .addEventListener("click", () => {
    window.location.href = "publicar.html";
  });

// Iniciar
cargarInicio();