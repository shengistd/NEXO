
const cliente = window.supabaseClient;

const listaFavoritos = document.getElementById("listaFavoritos");
const favoritosVacios = document.getElementById("favoritosVacios");

function formatoPrecio(precio) {
  if (!precio || Number(precio) === 0) return "Consultar precio";

  return Number(precio).toLocaleString("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  });
}

async function cargarFavoritos() {
  listaFavoritos.innerHTML = "<p>Cargando tus favoritos...</p>";
  favoritosVacios.hidden = true;

  const { data: usuarioData, error: errorUsuario } =
    await cliente.auth.getUser();

  if (errorUsuario || !usuarioData.user) {
    listaFavoritos.innerHTML = `
      <div class="favoritos-vacios">
        <div>♙</div>
        <h2>Iniciá sesión para ver tus favoritos</h2>
        <p>Guardá publicaciones y encontralas cuando quieras.</p>
        <a href="cuenta.html">INICIAR SESIÓN</a>
      </div>
    `;
    return;
  }

  const { data, error } = await cliente
    .from("favoritos")
    .select(`
      id,
      publicacion_id,
      publicaciones (*)
    `)
    .eq("usuario_id", usuarioData.user.id)
    .order("creado_en", { ascending: false });

  if (error) {
    console.error("Error al cargar favoritos:", error);
    listaFavoritos.innerHTML =
      "<p>No se pudieron cargar tus favoritos. Intentá nuevamente.</p>";
    return;
  }

  const guardados = (data || [])
    .map(item => ({
      favoritoId: item.id,
      publicacion: Array.isArray(item.publicaciones)
        ? item.publicaciones[0]
        : item.publicaciones
    }))
    .filter(item =>
      item.publicacion &&
      item.publicacion.estado === "activa"
    );

  mostrarFavoritos(guardados);
}

function mostrarFavoritos(guardados) {
  listaFavoritos.innerHTML = "";

  if (guardados.length === 0) {
    favoritosVacios.hidden = false;
    return;
  }

  favoritosVacios.hidden = true;

  guardados.forEach(item => {
    const publicacion = item.publicacion;

    const tarjeta = document.createElement("article");
    tarjeta.className = "favorito-card";

    const imagen = document.createElement("div");
    imagen.className = "favorito-imagen";

    if (publicacion.imagen_url) {
      const foto = document.createElement("img");
      foto.src = publicacion.imagen_url;
      foto.alt = publicacion.nombre || "Publicación";
      imagen.appendChild(foto);
    } else {
      imagen.textContent = publicacion.icono || "📌";
    }

    const informacion = document.createElement("div");
    informacion.className = "favorito-info";

    const nombre = document.createElement("h3");
    nombre.textContent = publicacion.nombre || "Publicación";

    const precio = document.createElement("p");
    precio.className = "favorito-precio";
    precio.textContent = formatoPrecio(publicacion.precio);

    const ubicacion = document.createElement("p");
    ubicacion.className = "favorito-ubicacion";
    ubicacion.textContent =
      "📍 " + (publicacion.ubicacion || "Jáchal");

    informacion.append(nombre, precio, ubicacion);

    const quitar = document.createElement("button");
    quitar.className = "quitar-favorito";
    quitar.textContent = "♥";
    quitar.title = "Quitar de favoritos";

    quitar.addEventListener("click", async evento => {
      evento.stopPropagation();
      quitar.disabled = true;

      const { error } = await cliente
        .from("favoritos")
        .delete()
        .eq("id", item.favoritoId);

      if (error) {
        console.error(error);
        alert("No se pudo quitar el favorito.");
        quitar.disabled = false;
        return;
      }

      tarjeta.remove();

      if (!listaFavoritos.querySelector(".favorito-card")) {
        favoritosVacios.hidden = false;
      }
    });

    tarjeta.append(imagen, informacion, quitar);

    tarjeta.addEventListener("click", () => {
      window.location.href =
        "detalle.html?id=" + encodeURIComponent(publicacion.id);
    });

    listaFavoritos.appendChild(tarjeta);
  });
}

cargarFavoritos();
