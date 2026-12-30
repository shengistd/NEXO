
const cliente = window.supabaseClient;

const cargando = document.getElementById("cargandoAdmin");
const accesoDenegado = document.getElementById("accesoDenegado");
const panel = document.getElementById("panelAdmin");
const mensaje = document.getElementById("mensajeAdmin");

let publicacionesCache = [];
let usuariosCache = [];
let usuarioActual = null;
let denunciasCache = [];
let resenasCache = [];

function mostrarMensaje(texto) {
  mensaje.textContent = texto;
}

function crearElemento(tag, clase, texto) {
  const elemento = document.createElement(tag);

  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;

  return elemento;
}

function crearBoton(texto, clase, accion) {
  const boton = crearElemento("button", "accion " + (clase || ""), texto);
  boton.type = "button";

  boton.addEventListener("click", async () => {
    boton.disabled = true;

    try {
      await accion();
    } catch (error) {
      console.error(error);
      mostrarMensaje("Ocurrió un error. Revisá la consola.");
    }

    boton.disabled = false;
  });

  return boton;
}

function mostrarVacio(contenedor, texto) {
  contenedor.innerHTML = "";
  contenedor.appendChild(
    crearElemento("div", "vacio-admin", texto)
  );
}

function formatoFecha(fecha) {
  if (!fecha) return "Fecha no disponible";

  return new Date(fecha).toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
}

function formatoPrecio(precio) {
  if (!precio || Number(precio) === 0) return "Consultar precio";

  return Number(precio).toLocaleString("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  });
}

function etiquetaEstado(estado) {
  return crearElemento(
    "span",
    "estado-etiqueta " + estado,
    estado
  );
}

// ======================================
// SEGURIDAD Y ACCESO
// ======================================

async function verificarAdministrador() {
  const { data, error } = await cliente.auth.getUser();

  if (error || !data.user) {
    mostrarAccesoDenegado();
    return;
  }

  usuarioActual = data.user;

  const { data: perfil, error: errorPerfil } = await cliente
    .from("perfiles")
    .select("rol")
    .eq("id", usuarioActual.id)
    .maybeSingle();

  if (errorPerfil || !perfil || perfil.rol !== "admin") {
    mostrarAccesoDenegado();
    return;
  }

  cargando.hidden = true;
  panel.hidden = false;

  await actualizarPanel();
}

function mostrarAccesoDenegado() {
  cargando.hidden = true;
  panel.hidden = true;
  accesoDenegado.hidden = false;
}

// ======================================
// ESTADÍSTICAS
// ======================================

async function cargarEstadisticas() {
  const consultas = await Promise.all([
    cliente.from("publicaciones")
      .select("id", { count: "exact", head: true }),

    cliente.from("publicaciones")
      .select("id", { count: "exact", head: true })
      .eq("estado", "pendiente"),

    cliente.from("perfiles")
      .select("id", { count: "exact", head: true }),

    cliente.from("perfiles")
      .select("id", { count: "exact", head: true })
      .eq("aprobado", true)
  ]);

  const ids = [
    "totalPublicaciones",
    "totalPendientes",
    "totalUsuarios",
    "totalAprobados"
  ];

  consultas.forEach((resultado, indice) => {
    if (resultado.error) {
      console.error(resultado.error);
      return;
    }

    document.getElementById(ids[indice]).textContent =
      resultado.count ?? 0;
  });
}

// ======================================
// CARGAR PUBLICACIONES
// ======================================

async function cargarPublicaciones() {
  const { data, error } = await cliente
    .from("publicaciones")
    .select("*")
    .order("creado_en", { ascending: false });

  if (error) {
    console.error(error);
    mostrarMensaje("No se pudieron cargar las publicaciones.");
    return;
  }

  publicacionesCache = data || [];

  renderPendientes();
  renderTodasPublicaciones();
}

// ======================================
// TARJETA DE PUBLICACIÓN
// ======================================

function crearTarjetaPublicacion(publicacion, modoPendiente = false) {
  const tarjeta = crearElemento("article", "item-admin");

  const imagenContenedor = crearElemento("div", "item-imagen");

  if (publicacion.imagen_url) {
    const imagen = document.createElement("img");
    imagen.src = publicacion.imagen_url;
    imagen.alt = publicacion.nombre || "Publicación";
    imagen.loading = "lazy";
    imagenContenedor.appendChild(imagen);
  } else {
    imagenContenedor.textContent = publicacion.icono || "📌";
  }

  const contenido = crearElemento("div", "item-contenido");
  const cabecera = crearElemento("div", "item-cabecera");

  const nombre = crearElemento("h3", "", publicacion.nombre);
  cabecera.append(nombre, etiquetaEstado(publicacion.estado));

  const meta = crearElemento(
    "p",
    "item-meta",
    `${publicacion.categoria || "Sin categoría"} · ${formatoPrecio(publicacion.precio)} · ${publicacion.ubicacion || "Sin ubicación"}`
  );

  const fecha = crearElemento(
    "p",
    "item-meta",
    `Publicado: ${formatoFecha(publicacion.creado_en)} · Vendedor: ${publicacion.vendedor || "No indicado"}`
  );

  const descripcion = crearElemento(
    "p",
    "item-descripcion",
    publicacion.descripcion || publicacion.detalle || "Sin descripción."
  );

  const acciones = crearElemento("div", "item-acciones");

  if (publicacion.estado !== "activa") {
    acciones.appendChild(
      crearBoton("Aprobar publicación", "aprobar", async () => {
        await cambiarEstado(publicacion.id, "activa");
      })
    );
  }

  if (publicacion.estado !== "rechazada") {
    acciones.appendChild(
      crearBoton("Rechazar", "rechazar", async () => {
        await cambiarEstado(publicacion.id, "rechazada");
      })
    );
  }

  if (publicacion.estado === "rechazada") {
    acciones.appendChild(
      crearBoton("Volver a pendiente", "", async () => {
        await cambiarEstado(publicacion.id, "pendiente");
      })
    );
  }

  if (publicacion.estado === "activa") {
    acciones.appendChild(
      crearBoton(
        publicacion.destacada ? "Quitar destacado" : "Destacar",
        "destacar",
        async () => {
          await cambiarDestacada(
            publicacion.id,
            !publicacion.destacada
          );
        }
      )
    );
  }

  acciones.appendChild(
    crearBoton("Ver publicación", "", async () => {
      window.open(
        "detalle.html?id=" + encodeURIComponent(publicacion.id),
        "_blank",
        "noopener,noreferrer"
      );
    })
  );

  acciones.appendChild(
    crearBoton("Eliminar", "eliminar", async () => {
      const confirmar = confirm(
        `¿Seguro que querés eliminar "${publicacion.nombre}"? Esta acción no se puede deshacer.`
      );

      if (!confirmar) return;

      await eliminarPublicacion(publicacion.id);
    })
  );

  contenido.append(cabecera, meta, fecha, descripcion, acciones);
  tarjeta.append(imagenContenedor, contenido);

  return tarjeta;
}

// ======================================
// PESTAÑA PENDIENTES
// ======================================

function renderPendientes() {
  const contenedor = document.getElementById("listaPendientes");

  contenedor.innerHTML = "";

  const pendientes = publicacionesCache.filter(
    publicacion => publicacion.estado === "pendiente"
  );

  if (pendientes.length === 0) {
    mostrarVacio(contenedor, "¡Excelente! No hay publicaciones pendientes.");
    return;
  }

  pendientes.forEach(publicacion => {
    contenedor.appendChild(
      crearTarjetaPublicacion(publicacion, true)
    );
  });
}

// ======================================
// PESTAÑA TODAS LAS PUBLICACIONES
// ======================================

function renderTodasPublicaciones() {
  const contenedor = document.getElementById("listaPublicacionesAdmin");
  const busqueda = document
    .getElementById("buscarPublicacion")
    .value.toLowerCase()
    .trim();

  contenedor.innerHTML = "";

  const resultados = publicacionesCache.filter(publicacion => {
    const nombre = (publicacion.nombre || "").toLowerCase();
    const categoria = (publicacion.categoria || "").toLowerCase();

    return nombre.includes(busqueda) || categoria.includes(busqueda);
  });

  if (resultados.length === 0) {
    mostrarVacio(contenedor, "No encontramos publicaciones.");
    return;
  }

  resultados.forEach(publicacion => {
    contenedor.appendChild(
      crearTarjetaPublicacion(publicacion)
    );
  });
}

// ======================================
// ACCIONES SOBRE PUBLICACIONES
// ======================================

async function cambiarEstado(id, nuevoEstado) {
  const { error } = await cliente
    .from("publicaciones")
    .update({ estado: nuevoEstado })
    .eq("id", id);

  if (error) {
    console.error(error);
    mostrarMensaje("No se pudo cambiar el estado de la publicación.");
    return;
  }

  mostrarMensaje("Estado de publicación actualizado.");
  await actualizarPanel();
}

async function cambiarDestacada(id, valor) {
  const { error } = await cliente
    .from("publicaciones")
    .update({ destacada: valor })
    .eq("id", id);

  if (error) {
    console.error(error);
    mostrarMensaje("No se pudo actualizar el destacado.");
    return;
  }

  mostrarMensaje(
    valor
      ? "La publicación ahora está destacada."
      : "Se quitó el destacado."
  );

  await actualizarPanel();
}

async function eliminarPublicacion(id) {
  const { error } = await cliente
    .from("publicaciones")
    .delete()
    .eq("id", id);

  if (error) {
    console.error(error);
    mostrarMensaje("No se pudo eliminar la publicación.");
    return;
  }

  mostrarMensaje("Publicación eliminada.");
  await actualizarPanel();
}

// ======================================
// CARGAR USUARIOS
// ======================================

async function cargarUsuarios() {
  const { data, error } = await cliente
    .from("perfiles")
    .select("id,nombre,telefono,ubicacion,aprobado,rol,creado_en")
    .order("creado_en", { ascending: false });

  if (error) {
    console.error(error);
    mostrarMensaje("No se pudieron cargar los usuarios.");
    return;
  }

  usuariosCache = data || [];
  renderUsuarios();
}

function renderUsuarios() {
  const contenedor = document.getElementById("listaUsuarios");
  const busqueda = document
    .getElementById("buscarUsuario")
    .value.toLowerCase()
    .trim();

  contenedor.innerHTML = "";

  const resultados = usuariosCache.filter(usuario => {
    const nombre = (usuario.nombre || "").toLowerCase();
    const telefono = (usuario.telefono || "").toLowerCase();

    return nombre.includes(busqueda) || telefono.includes(busqueda);
  });

  if (resultados.length === 0) {
    mostrarVacio(contenedor, "No encontramos usuarios.");
    return;
  }

  resultados.forEach(usuario => {
    const tarjeta = crearElemento("article", "item-admin");
    const avatar = crearElemento("div", "item-imagen", "♙");
    const contenido = crearElemento("div", "item-contenido");
    const cabecera = crearElemento("div", "item-cabecera");

    cabecera.appendChild(
      crearElemento("h3", "", usuario.nombre || "Usuario sin nombre")
    );

    cabecera.appendChild(
      etiquetaEstado(
        usuario.rol === "admin"
          ? "admin"
          : usuario.aprobado
            ? "aprobado"
            : "suspendido"
      )
    );

    const meta = crearElemento(
      "p",
      "item-meta",
      `Teléfono: ${usuario.telefono || "No indicado"} · Ubicación: ${usuario.ubicacion || "No indicada"}`
    );

    const fecha = crearElemento(
      "p",
      "item-meta",
      "Registrado: " + formatoFecha(usuario.creado_en)
    );

    const acciones = crearElemento("div", "item-acciones");

    if (usuario.rol !== "admin") {
      acciones.appendChild(
        crearBoton(
          usuario.aprobado ? "Suspender cuenta" : "Aprobar cuenta",
          usuario.aprobado ? "rechazar" : "aprobar",
          async () => {
            const nuevoEstado = !usuario.aprobado;

            const confirmar = confirm(
              nuevoEstado
                ? `¿Aprobar la cuenta de ${usuario.nombre || "este usuario"}?`
                : `¿Suspender la cuenta de ${usuario.nombre || "este usuario"}?`
            );

            if (!confirmar) return;

            await cambiarAprobacion(usuario.id, nuevoEstado);
          }
        )
      );
    } else {
      acciones.appendChild(
        crearElemento("span", "item-meta", "Cuenta administradora protegida")
      );
    }

    contenido.append(cabecera, meta, fecha, acciones);
    tarjeta.append(avatar, contenido);
    contenedor.appendChild(tarjeta);
  });
}

async function cambiarAprobacion(id, aprobado) {
  const { error } = await cliente
    .from("perfiles")
    .update({ aprobado })
    .eq("id", id);

  if (error) {
    console.error(error);
    mostrarMensaje("No se pudo actualizar el permiso de esta cuenta.");
    return;
  }

  mostrarMensaje(
    aprobado
      ? "Cuenta aprobada. Ya puede publicar."
      : "Cuenta suspendida. Ya no puede publicar."
  );

  await actualizarPanel();
}
// ======================================
// SISTEMA DE DENUNCIAS
// ======================================

async function cargarDenuncias() {
  const { data, error } = await cliente
    .from("denuncias")
    .select("*")
    .order("creado_en", { ascending: false });

  if (error) {
    console.error("Error al cargar denuncias:", error);
    mostrarMensaje("No se pudieron cargar las denuncias.");
    return;
  }

  denunciasCache = data || [];
  renderDenuncias();
}

function renderDenuncias() {
  const contenedor = document.getElementById("listaDenuncias");

  contenedor.innerHTML = "";

  if (denunciasCache.length === 0) {
    mostrarVacio(contenedor, "Todavía no hay denuncias recibidas.");
    return;
  }

  denunciasCache.forEach(denuncia => {
    const tarjeta = crearElemento("article", "item-admin");
    const contenido = crearElemento("div", "item-contenido");

    const publicacion = publicacionesCache.find(
      item => item.id === denuncia.publicacion_id
    );

    const usuario = usuariosCache.find(
      item => item.id === denuncia.usuario_id
    );

    const titulo = crearElemento(
      "h3",
      "",
      publicacion
        ? publicacion.nombre
        : "Publicación eliminada"
    );

    const estado = etiquetaEstado(denuncia.estado);

    const cabecera = crearElemento("div", "item-cabecera");
    cabecera.append(titulo, estado);

    const motivo = crearElemento(
      "p",
      "item-meta",
      "Motivo: " + denuncia.motivo
    );

    const denunciante = crearElemento(
      "p",
      "item-meta",
      "Denunciado por: " + (usuario?.nombre || "Usuario")
    );

    const fecha = crearElemento(
      "p",
      "item-meta",
      "Fecha: " + formatoFecha(denuncia.creado_en)
    );

    const detalle = crearElemento(
      "p",
      "item-descripcion",
      denuncia.detalle || "Sin comentarios adicionales."
    );

    const acciones = crearElemento("div", "item-acciones");

    if (publicacion) {
      acciones.appendChild(
        crearBoton("Ver publicación", "", async () => {
          window.open(
            "detalle.html?id=" + encodeURIComponent(publicacion.id),
            "_blank",
            "noopener,noreferrer"
          );
        })
      );
    }

    if (denuncia.estado === "pendiente") {
      acciones.appendChild(
        crearBoton("Marcar resuelta", "aprobar", async () => {
          await cambiarEstadoDenuncia(denuncia.id, "resuelta");
        })
      );

      acciones.appendChild(
        crearBoton("Descartar denuncia", "rechazar", async () => {
          await cambiarEstadoDenuncia(denuncia.id, "descartada");
        })
      );
    }

    if (denuncia.estado !== "pendiente") {
      acciones.appendChild(
        crearBoton("Volver a pendiente", "", async () => {
          await cambiarEstadoDenuncia(denuncia.id, "pendiente");
        })
      );
    }

    contenido.append(
      cabecera,
      motivo,
      denunciante,
      fecha,
      detalle,
      acciones
    );

    tarjeta.appendChild(contenido);
    contenedor.appendChild(tarjeta);
  });
}

async function cambiarEstadoDenuncia(id, nuevoEstado) {
  const { error } = await cliente
    .from("denuncias")
    .update({ estado: nuevoEstado })
    .eq("id", id);

  if (error) {
    console.error(error);
    mostrarMensaje("No se pudo actualizar la denuncia.");
    return;
  }

    mostrarMensaje("Denuncia actualizada correctamente.");

  await cargarDenuncias();
}

// ======================================
// SISTEMA DE MODERACIÓN DE RESEÑAS
// ======================================
async function cargarResenas() {
  const { data, error } = await cliente
    .from("resenas")
    .select("*")
    .order("creado_en", { ascending: false });

  if (error) {
    console.error("Error al cargar reseñas:", error);
    mostrarMensaje("No se pudieron cargar las reseñas.");
    return;
  }

  resenasCache = data || [];
}

function renderResenas() {
  const contenedor = document.getElementById("listaResenas");

  contenedor.innerHTML = "";

  if (resenasCache.length === 0) {
    mostrarVacio(contenedor, "Todavía no hay reseñas registradas.");
    return;
  }

  resenasCache.forEach(resena => {
    const tarjeta = crearElemento("article", "item-admin");
    const contenido = crearElemento("div", "item-contenido");

    const vendedor = usuariosCache.find(
      usuario => usuario.id === resena.vendedor_id
    );

    const autor = usuariosCache.find(
      usuario => usuario.id === resena.usuario_id
    );

    const cabecera = crearElemento("div", "item-cabecera");

    const titulo = crearElemento(
      "h3",
      "",
      vendedor?.nombre || "Vendedor"
    );

    cabecera.append(
      titulo,
      etiquetaEstado(resena.estado)
    );

    const puntuacion = crearElemento(
      "p",
      "item-meta",
      "Calificación: " + "★".repeat(resena.puntuacion) +
      "☆".repeat(5 - resena.puntuacion)
    );

    const datos = crearElemento(
      "p",
      "item-meta",
      "Autor: " + (autor?.nombre || "Usuario") +
      " · Fecha: " + formatoFecha(resena.creado_en)
    );

    const comentario = crearElemento(
      "p",
      "item-descripcion",
      resena.comentario
    );

    const acciones = crearElemento("div", "item-acciones");

    if (resena.estado === "visible") {
      acciones.appendChild(
        crearBoton("Ocultar reseña", "rechazar", async () => {
          await cambiarEstadoResena(resena.id, "oculta");
        })
      );
    } else {
      acciones.appendChild(
        crearBoton("Volver a mostrar", "aprobar", async () => {
          await cambiarEstadoResena(resena.id, "visible");
        })
      );
    }

    contenido.append(
      cabecera,
      puntuacion,
      datos,
      comentario,
      acciones
    );

    tarjeta.appendChild(contenido);
    contenedor.appendChild(tarjeta);
  });
}

async function cambiarEstadoResena(id, nuevoEstado) {
  const { error } = await cliente
    .from("resenas")
    .update({ estado: nuevoEstado })
    .eq("id", id);

  if (error) {
    console.error("Error al actualizar reseña:", error);
    mostrarMensaje("No se pudo actualizar la reseña.");
    return;
  }

  mostrarMensaje(
    nuevoEstado === "visible"
      ? "Reseña publicada nuevamente."
      : "Reseña ocultada correctamente."
  );

   await cargarResenas();
  renderResenas();
}

// ======================================
// ACTUALIZAR TODO
// =========================================================================


async function actualizarPanel() {
  mostrarMensaje("Actualizando información...");

  await Promise.all([
    cargarEstadisticas(),
    cargarPublicaciones(),
    cargarUsuarios(),
    cargarDenuncias(),
    cargarResenas()
  ]);

  renderDenuncias();
  renderResenas();

  mostrarMensaje("Información actualizada.");
}


// ======================================
// PESTAÑAS
// ======================================


// ======================================
// PESTAÑAS
// ======================================

document.querySelectorAll(".pestana").forEach(boton => {
  boton.addEventListener("click", () => {
    document.querySelectorAll(".pestana").forEach(pestana => {
      pestana.classList.remove("activa");
    });

    boton.classList.add("activa");

    const seccion = boton.dataset.seccion;

    document.getElementById("seccionPendientes").hidden =
      seccion !== "pendientes";

    document.getElementById("seccionDenuncias").hidden =
      seccion !== "denuncias";

    document.getElementById("seccionPublicaciones").hidden =
      seccion !== "publicaciones";

    document.getElementById("seccionUsuarios").hidden =
      seccion !== "usuarios";

    document.getElementById("seccionResenas").hidden =
      seccion !== "resenas";
  });
});


// ======================================
// BUSCADORES Y ACTUALIZAR
// ======================================

document.getElementById("buscarPublicacion")
  .addEventListener("input", renderTodasPublicaciones);

document.getElementById("buscarUsuario")
  .addEventListener("input", renderUsuarios);

document.querySelectorAll("[data-actualizar]").forEach(boton => {
  boton.addEventListener("click", actualizarPanel);
});

// ======================================
// CERRAR SESIÓN
// ======================================

document.getElementById("cerrarSesionAdmin")
  .addEventListener("click", async () => {
    const { error } = await cliente.auth.signOut();

    if (error) {
      mostrarMensaje("No se pudo cerrar la sesión.");
      console.error(error);
      return;
    }

    window.location.href = "cuenta.html";
  });

// ======================================
// INICIAR PANEL
// ======================================

verificarAdministrador();