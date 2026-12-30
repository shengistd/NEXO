
const cliente = window.supabaseClient;

const parametros = new URLSearchParams(window.location.search);
const id = parametros.get("id");

const contenido = document.getElementById("contenidoDetalle");
const relacionadas = document.getElementById("relacionadas");

function formatoPrecio(precio) {
  if (!precio || Number(precio) === 0) return "Consultar precio";

  return Number(precio).toLocaleString("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  });
}

async function cargarDetalle() {
  if (!id) {
    mostrarNoEncontrada();
    return;
  }

  contenido.innerHTML = "<p>Cargando publicación...</p>";

  const { data: publicacion, error } = await cliente
    .from("publicaciones")
    .select("*")
    .eq("id", id)
    .eq("estado", "activa")
    .maybeSingle();

  if (error) {
    console.error("Error al buscar publicación:", error);
    contenido.innerHTML = "<p>No se pudo cargar la publicación.</p>";
    return;
  }

  if (!publicacion) {
    mostrarNoEncontrada();
    return;
  }

  await mostrarDetalle(publicacion);
  cargarRelacionadas(publicacion);
}

function mostrarNoEncontrada() {
  contenido.innerHTML = `
    <div class="publicacion-no-encontrada">
      <h1>Publicación no encontrada</h1>
      <p>Puede que haya sido eliminada o que el enlace sea incorrecto.</p>
      <br>
      <a href="explorar.html" class="volver">Volver a explorar</a>
    </div>
  `;
}

async function mostrarDetalle(publicacion) {
  document.title = `${publicacion.nombre} | NEXO`;

  const telefono = (publicacion.telefono || "").replace(/\D/g, "");
const esViaje = publicacion.categoria === "Viajes compartidos";

const precioHTML = esViaje
  ? (
      publicacion.modalidad_pago === "Compartir gastos"
        ? "🤝 Compartir gastos"
        : formatoPrecio(publicacion.precio_por_persona) + " por persona"
    )
  : formatoPrecio(publicacion.precio);

const informacionViajeHTML = esViaje ? `
  <section class="detalle-viaje">
    <h2>Información del viaje</h2>

    <div class="detalle-viaje-datos">
      <p>🛣️ <strong>Origen:</strong> ${publicacion.origen || "No especificado"}</p>
      <p>📍 <strong>Destino:</strong> ${publicacion.destino || "No especificado"}</p>
      <p>📅 <strong>Fecha:</strong> ${publicacion.fecha_viaje || "No especificada"}</p>
      <p>🕒 <strong>Hora:</strong> ${publicacion.hora_viaje ? publicacion.hora_viaje.slice(0, 5) : "No especificada"}</p>
      <p>💺 <strong>Asientos disponibles:</strong> ${publicacion.asientos_disponibles || 0}</p>
      <p>💰 <strong>Modalidad:</strong> ${publicacion.modalidad_pago || "A coordinar"}</p>
      <p>🧳 <strong>Equipaje:</strong> ${publicacion.equipaje || "A coordinar"}</p>
    </div>
  </section>
` : "";
  const whatsapp = telefono
    ? `https://wa.me/${telefono}?text=${encodeURIComponent(
        "Hola, vi tu publicación en NEXO: " + publicacion.nombre
      )}`
    : "";

  const foto = publicacion.imagen_url
    ? `<img src="${publicacion.imagen_url}" alt="">`
    : `<span>${publicacion.icono || "📌"}</span>`;

  contenido.innerHTML = `
    <div class="detalle-contenedor">

      <div class="detalle-foto">
        ${foto}
        ${publicacion.destacada
          ? '<span class="etiqueta-destacada">DESTACADO</span>'
          : ""}
      </div>

      <div class="detalle-informacion">

        <p class="detalle-categoria">${publicacion.categoria || ""}</p>

        <h1>${publicacion.nombre || ""}</h1>

        <div class="detalle-acciones">
         <p class="detalle-precio">
  ${precioHTML}
</p>

          <button id="favoritoDetalle" class="boton-favorito-detalle">
            ♡ Guardar
          </button>
        </div>
${esViaje ? "" : `
  <p class="detalle-ubicacion">
    📍 ${publicacion.ubicacion || "Jáchal"}
  </p>

  <p class="detalle-ubicacion">
    ${publicacion.detalle || ""}
  </p>
`}

${informacionViajeHTML}

        <section class="detalle-descripcion">
          <h2>Descripción</h2>
          <p>${publicacion.descripcion || "Sin descripción."}</p>
        </section>

        <section class="vendedor">
  <h2>Publicado por</h2>

  <a
    href="perfil.html?id=${encodeURIComponent(publicacion.usuario_id)}"
    class="vendedor-perfil"
  >
    <div class="vendedor-avatar">♙</div>
    <div>
      <p>${publicacion.vendedor || "Usuario de NEXO"}</p>
      <small>Ver perfil y publicaciones →</small>
    </div>
  </a>

          <button
            class="btn-whatsapp"
            id="contactarWhatsApp"
            ${telefono ? "" : "disabled"}
          >
            ${telefono ? "Contactar por WhatsApp" : "Contacto próximamente"}
          </button>
           </section>

        <button id="denunciarPublicacion" class="boton-denunciar">
          ⚑ Denunciar esta publicación
        </button>

      </div>
    </div>
  `;

  if (telefono) {
    document.getElementById("contactarWhatsApp")
      .addEventListener("click", () => {
        window.open(whatsapp, "_blank", "noopener,noreferrer");
      });
  }

  const botonFavorito = document.getElementById("favoritoDetalle");

  async function actualizarBotonFavorito() {
    const ids = await window.NexoFavoritos.obtenerIds();
    const guardado = ids.includes(publicacion.id);

    botonFavorito.textContent = guardado ? "♥ Guardado" : "♡ Guardar";
    botonFavorito.classList.toggle("guardado", guardado);
  }

  botonFavorito.addEventListener("click", async () => {
    botonFavorito.disabled = true;

    const resultado = await window.NexoFavoritos.alternar(publicacion.id);

    if (resultado !== null) {
      botonFavorito.textContent = resultado ? "♥ Guardado" : "♡ Guardar";
      botonFavorito.classList.toggle("guardado", resultado);
    }

    botonFavorito.disabled = false;
  });

  await actualizarBotonFavorito();
    // DENUNCIAR PUBLICACIÓN

  const botonDenunciar = document.getElementById("denunciarPublicacion");

  botonDenunciar.addEventListener("click", async () => {
    const { data: usuarioData, error: usuarioError } =
      await cliente.auth.getUser();

    if (usuarioError || !usuarioData.user) {
      alert("Tenés que iniciar sesión para denunciar.");
      window.location.href = "cuenta.html";
      return;
    }

    if (usuarioData.user.id === publicacion.usuario_id) {
      alert("No podés denunciar tu propia publicación.");
      return;
    }

    const motivo = prompt(
      "¿Por qué querés denunciar esta publicación?\n\n" +
      "1 - Posible estafa\n" +
      "2 - Publicación falsa\n" +
      "3 - Contenido inapropiado\n" +
      "4 - Precio engañoso\n" +
      "5 - Otro\n\n" +
      "Escribí el número correspondiente:"
    );

    if (motivo === null) return;

    const motivos = {
      "1": "Posible estafa",
      "2": "Publicación falsa",
      "3": "Contenido inapropiado",
      "4": "Precio engañoso",
      "5": "Otro"
    };

    if (!motivos[motivo.trim()]) {
      alert("Seleccioná un motivo válido del 1 al 5.");
      return;
    }

    const detalleDenuncia = prompt(
      "Contanos brevemente qué ocurrió (opcional):"
    );

    if (detalleDenuncia === null) return;

    botonDenunciar.disabled = true;
    botonDenunciar.textContent = "Enviando denuncia...";

    const { error } = await cliente
      .from("denuncias")
      .insert({
        publicacion_id: publicacion.id,
        usuario_id: usuarioData.user.id,
        motivo: motivos[motivo.trim()],
        detalle: detalleDenuncia.trim().slice(0, 1000)
      });

    botonDenunciar.disabled = false;
    botonDenunciar.textContent = "⚑ Denunciar esta publicación";

    if (error) {
      console.error("Error al denunciar:", error);

      if (error.code === "23505") {
        alert("Ya denunciaste esta publicación anteriormente.");
      } else {
        alert("No se pudo enviar la denuncia. Intentá nuevamente.");
      }

      return;
    }

    alert("¡Gracias! Tu denuncia fue enviada para revisión.");
  });
}

async function cargarRelacionadas(publicacion) {
  const { data, error } = await cliente
    .from("publicaciones")
    .select("*")
    .eq("estado", "activa")
    .eq("categoria", publicacion.categoria)
    .neq("id", publicacion.id)
    .order("creado_en", { ascending: false })
    .limit(3);

  if (error) {
    console.error("Error al cargar relacionadas:", error);
    return;
  }

  relacionadas.innerHTML = "";

  (data || []).forEach(item => {
    const tarjeta = document.createElement("article");
    tarjeta.className = "relacionada";

    const icono = document.createElement("span");
    icono.textContent = item.icono || "📌";

    const nombre = document.createElement("h3");
    nombre.textContent = item.nombre || "Publicación";

    const precio = document.createElement("p");
    precio.textContent = formatoPrecio(item.precio);

    tarjeta.append(icono, nombre, precio);

    tarjeta.addEventListener("click", () => {
      window.location.href =
        "detalle.html?id=" + encodeURIComponent(item.id);
    });

    relacionadas.appendChild(tarjeta);
  });
}

document.getElementById("publicar").addEventListener("click", () => {
  window.location.href = "publicar.html";
});

cargarDetalle();