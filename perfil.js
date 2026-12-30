
const cliente = window.supabaseClient;

const parametros = new URLSearchParams(window.location.search);
const vendedorId = parametros.get("id");

const encabezado = document.getElementById("perfilEncabezado");
const lista = document.getElementById("listaPerfil");
const cantidad = document.getElementById("cantidadPerfil");
const vacio = document.getElementById("perfilVacio");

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

function mostrarError(mensaje) {
  encabezado.innerHTML = "";

  const error = document.createElement("div");
  error.className = "perfil-error";
  error.textContent = mensaje;

  encabezado.appendChild(error);
}

async function cargarPerfil() {
  if (!vendedorId) {
    mostrarError("No se indicó qué perfil querés consultar.");
    return;
  }

  const { data: perfil, error: errorPerfil } = await cliente
    .from("perfiles_publicos")
    .select("id,nombre,ubicacion,avatar_url,creado_en")
    .eq("id", vendedorId)
    .maybeSingle();

  if (errorPerfil) {
    console.error("Error al cargar perfil:", errorPerfil);
    mostrarError("No se pudo cargar este perfil.");
    return;
  }

  if (!perfil) {
    mostrarError("Este perfil no está disponible.");
    return;
  }

  document.title = `${perfil.nombre || "Vendedor"} | NEXO`;

  const avatar = document.createElement("div");
  avatar.className = "perfil-avatar";

  if (perfil.avatar_url) {
    const imagen = document.createElement("img");
    imagen.src = perfil.avatar_url;
    imagen.alt = "Foto de perfil";
    avatar.appendChild(imagen);
  } else {
    avatar.textContent = "♙";
  }

  const datos = document.createElement("div");
  datos.className = "perfil-datos";

  const nombre = document.createElement("h1");
  nombre.textContent = perfil.nombre || "Vendedor de NEXO";

  const ubicacion = document.createElement("p");
  ubicacion.textContent = "📍 " + (perfil.ubicacion || "Jáchal");

  const insignia = document.createElement("span");
  insignia.className = "perfil-insignia";
  insignia.textContent = "VENDEDOR DE NEXO";

  datos.append(nombre, ubicacion, insignia);
  encabezado.innerHTML = "";
  encabezado.append(avatar, datos);
// Mostrar edición solamente al dueño del perfil
const { data: { user } } = await cliente.auth.getUser();

if (user && user.id === vendedorId) {
    const editar = document.createElement("a");

    editar.href = "cuenta.html#editarPerfil";
    editar.className = "perfil-boton-editar";
    editar.textContent = "✎ Editar perfil";

    datos.appendChild(editar);
}
  await cargarReputacion();
  await cargarPublicaciones();
}


async function cargarReputacion() {
  const resumen = document.getElementById("perfilReputacionResumen");
  const formulario = document.getElementById("perfilResenaFormulario");
  const listado = document.getElementById("perfilResenasListado");

  formulario.innerHTML = "";
  listado.innerHTML = "";
  resumen.textContent = "Cargando calificaciones...";

  const { data: resenas, error } = await cliente
    .from("resenas")
    .select("id,usuario_id,puntuacion,comentario,creado_en")
    .eq("vendedor_id", vendedorId)
    .eq("estado", "visible")
    .order("creado_en", { ascending: false });

  if (error) {
    console.error("Error al cargar reseñas:", error);
    resumen.textContent = "No se pudo cargar la reputación.";
    return;
  }

  const todas = resenas || [];

  const promedio = todas.length
    ? todas.reduce((suma, resena) => suma + resena.puntuacion, 0) / todas.length
    : 0;

  resumen.innerHTML = "";

  const estrellas = document.createElement("strong");
  estrellas.className = "perfil-promedio-estrellas";
  estrellas.textContent = todas.length
    ? "★".repeat(Math.round(promedio)) + "☆".repeat(5 - Math.round(promedio))
    : "☆☆☆☆☆";

  const numero = document.createElement("span");
  numero.className = "perfil-promedio-numero";
  numero.textContent = todas.length
    ? promedio.toFixed(1) + " / 5"
    : "Sin calificaciones";

  const total = document.createElement("small");
  total.textContent = todas.length +
    (todas.length === 1 ? " reseña" : " reseñas");

  resumen.append(estrellas, numero, total);

  await prepararFormularioResena(formulario, todas);
  mostrarResenas(listado, todas);
}


async function prepararFormularioResena(contenedor, resenas) {
  const { data: { user } } = await cliente.auth.getUser();

  if (!user) {
    contenedor.textContent = "Iniciá sesión para calificar a este vendedor.";
    return;
  }

  if (user.id === vendedorId) {
    contenedor.textContent = "No podés calificar tu propio perfil.";
    return;
  }

  const existente = resenas.find(r => r.usuario_id === user.id);

  if (existente) {
    contenedor.textContent = "Ya compartiste tu experiencia con este vendedor.";
    return;
  }

  const titulo = document.createElement("h3");
  titulo.textContent = "Dejá tu opinión";

  const texto = document.createElement("p");
  texto.textContent = "¿Cómo fue tu experiencia?";

  const estrellas = document.createElement("div");
  estrellas.className = "perfil-selector-estrellas";

  let puntuacion = 5;

  for (let i = 1; i <= 5; i++) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.textContent = "★";
    boton.className = "perfil-estrella-seleccionada";
    boton.setAttribute("aria-label", `${i} estrellas`);

    boton.addEventListener("click", () => {
      puntuacion = i;

      Array.from(estrellas.children).forEach((estrella, indice) => {
        estrella.classList.toggle("perfil-estrella-seleccionada", indice < i);
        estrella.classList.toggle("perfil-estrella-vacia", indice >= i);
      });
    });

    estrellas.appendChild(boton);
  }

  const comentario = document.createElement("textarea");
  comentario.placeholder = "Contá brevemente tu experiencia...";
  comentario.maxLength = 500;
  comentario.required = true;

  const enviar = document.createElement("button");
  enviar.type = "button";
  enviar.className = "perfil-resena-enviar";
  enviar.textContent = "Publicar reseña";

  const mensaje = document.createElement("p");
  mensaje.className = "perfil-resena-mensaje";

  enviar.addEventListener("click", async () => {
    const contenido = comentario.value.trim();

    if (contenido.length < 3) {
      mensaje.textContent = "Escribí al menos 3 caracteres.";
      return;
    }

    enviar.disabled = true;
    enviar.textContent = "Publicando...";

    const { error } = await cliente
      .from("resenas")
      .insert({
        vendedor_id: vendedorId,
        usuario_id: user.id,
        puntuacion,
        comentario: contenido
      });

    if (error) {
      console.error("Error al publicar reseña:", error);

      mensaje.textContent = error.code === "23505"
        ? "Ya calificaste a este vendedor."
        : "No se pudo publicar. Intentá nuevamente.";

      enviar.disabled = false;
      enviar.textContent = "Publicar reseña";
      return;
    }

    mensaje.textContent = "¡Tu reseña se publicó correctamente!";
    await cargarReputacion();
  });

  contenedor.append(titulo, texto, estrellas, comentario, enviar, mensaje);
}

function mostrarResenas(contenedor, resenas) {
  contenedor.innerHTML = "";

  const titulo = document.createElement("h3");
  titulo.textContent = "Opiniones de la comunidad";
  contenedor.appendChild(titulo);

  if (resenas.length === 0) {
    const vacio = document.createElement("p");
    vacio.textContent = "Todavía no hay reseñas. ¡Podés ser el primero!";
    contenedor.appendChild(vacio);
    return;
  }

  resenas.forEach(resena => {
    const tarjeta = document.createElement("article");
    tarjeta.className = "perfil-resena";

    const estrellas = document.createElement("strong");
    estrellas.textContent =
      "★".repeat(resena.puntuacion) +
      "☆".repeat(5 - resena.puntuacion);

    const comentario = document.createElement("p");
    comentario.textContent = resena.comentario;

    const fecha = document.createElement("small");
    fecha.textContent = new Date(resena.creado_en).toLocaleDateString("es-AR");

    tarjeta.append(estrellas, comentario, fecha);
    contenedor.appendChild(tarjeta);
  });

  const aclaracion = document.createElement("small");
  aclaracion.className = "perfil-resenas-aclaracion";
  aclaracion.textContent = "Experiencias compartidas por usuarios. No representan compras verificadas.";
  contenedor.appendChild(aclaracion);
}

async function cargarPublicaciones() {
  const { data, error } = await cliente
    .from("publicaciones")
    .select("id,nombre,precio,ubicacion,imagen_url,icono,categoria")
    .eq("usuario_id", vendedorId)
    .eq("estado", "activa")
    .order("creado_en", { ascending: false });

  if (error) {
    console.error("Error al cargar publicaciones:", error);
    vacio.hidden = false;
    vacio.textContent = "No se pudieron cargar las publicaciones.";
    return;
  }

  const publicaciones = data || [];

  cantidad.textContent =
    publicaciones.length +
    (publicaciones.length === 1 ? " publicación" : " publicaciones");

  lista.innerHTML = "";
  vacio.hidden = publicaciones.length !== 0;

  publicaciones.forEach(publicacion => {
    const tarjeta = document.createElement("article");
    tarjeta.className = "perfil-card";

    const foto = document.createElement("div");
    foto.className = "perfil-card-imagen";

    if (publicacion.imagen_url) {
      const imagen = document.createElement("img");
      imagen.src = publicacion.imagen_url;
      imagen.alt = publicacion.nombre || "Publicación";
      imagen.loading = "lazy";
      foto.appendChild(imagen);
    } else {
      foto.textContent = publicacion.icono || "📌";
    }

    const informacion = document.createElement("div");
    informacion.className = "perfil-card-info";

    const nombre = document.createElement("h3");
    nombre.textContent = publicacion.nombre || "Publicación";

    const precio = document.createElement("p");
    precio.textContent = formatoPrecio(publicacion.precio);

    const lugar = document.createElement("small");
    lugar.textContent = "📍 " + (publicacion.ubicacion || "Jáchal");

    informacion.append(nombre, precio, lugar);
    tarjeta.append(foto, informacion);

    tarjeta.addEventListener("click", () => {
      window.location.href =
        "detalle.html?id=" + encodeURIComponent(publicacion.id);
    });

    lista.appendChild(tarjeta);
  });
}

document.getElementById("publicar").addEventListener("click", () => {
  window.location.href = "publicar.html";
});

cargarPerfil();
