
const formulario = document.getElementById("formPublicacion");

const campoImagen = document.getElementById("imagen");
const vistaPrevia = document.getElementById("vistaPrevia");
const vistaPreviaContenedor = document.getElementById("vistaPreviaContenedor");
const quitarImagen = document.getElementById("quitarImagen");

const cliente = window.supabaseClient;

// CAMPOS GENERALES
const categoriaInput = document.getElementById("categoria");
const precioInput = document.getElementById("precio");

const campoPrecioGeneral = document.getElementById("campoPrecioGeneral");
const campoUbicacionGeneral = document.getElementById("campoUbicacionGeneral");
const campoDetalleGeneral = document.getElementById("campoDetalleGeneral");

// CAMPOS DE VIAJES
const camposViaje = document.getElementById("camposViaje");
const origenInput = document.getElementById("origen");
const destinoInput = document.getElementById("destino");
const fechaViajeInput = document.getElementById("fechaViaje");
const horaViajeInput = document.getElementById("horaViaje");
const asientosInput = document.getElementById("asientosDisponibles");
const modalidadInput = document.getElementById("modalidadPago");
const precioPersonaInput = document.getElementById("precioPorPersona");
const equipajeInput = document.getElementById("equipaje");
const campoPrecioViaje = document.getElementById("campoPrecioViaje");

let imagenComprimida = "";

// FECHA MÍNIMA: HOY
const ahora = new Date();
const hoyLocal = new Date(
  ahora.getTime() - ahora.getTimezoneOffset() * 60000
).toISOString().slice(0, 10);

fechaViajeInput.min = hoyLocal;

// MOSTRAR U OCULTAR CAMPOS SEGÚN CATEGORÍA
function actualizarFormulario() {
  const esViaje = categoriaInput.value === "Viajes compartidos";

  camposViaje.hidden = !esViaje;

  campoPrecioGeneral.hidden = esViaje;
  campoUbicacionGeneral.hidden = esViaje;
  campoDetalleGeneral.hidden = esViaje;

  precioInput.required = !esViaje;
  document.getElementById("ubicacion").required = !esViaje;
  document.getElementById("detalle").required = !esViaje;

  origenInput.required = esViaje;
  destinoInput.required = esViaje;
  fechaViajeInput.required = esViaje;
  horaViajeInput.required = esViaje;
  asientosInput.required = esViaje;
  modalidadInput.required = esViaje;
  equipajeInput.required = esViaje;

  actualizarModalidad();
}

// MOSTRAR PRECIO POR PERSONA SOLO SI CORRESPONDE
function actualizarModalidad() {
  const precioEstablecido = modalidadInput.value === "Precio establecido";

  campoPrecioViaje.hidden = !precioEstablecido;
  precioPersonaInput.required = precioEstablecido;
}

categoriaInput.addEventListener("change", actualizarFormulario);
modalidadInput.addEventListener("change", actualizarModalidad);

// ESTADO INICIAL
actualizarFormulario();

// VISTA PREVIA DE IMAGEN
campoImagen.addEventListener("change", function () {
  const archivo = campoImagen.files[0];

  if (!archivo) return;

  const formatos = ["image/jpeg", "image/png", "image/webp"];

  if (!formatos.includes(archivo.type)) {
    alert("Seleccioná una imagen JPG, PNG o WEBP.");
    campoImagen.value = "";
    return;
  }

  if (archivo.size > 8 * 1024 * 1024) {
    alert("La imagen no puede superar los 8 MB.");
    campoImagen.value = "";
    return;
  }

  const lector = new FileReader();

  lector.onload = function (evento) {
    vistaPrevia.src = evento.target.result;
    vistaPreviaContenedor.hidden = false;
  };

  lector.readAsDataURL(archivo);
});

// QUITAR IMAGEN
quitarImagen.addEventListener("click", function () {
  campoImagen.value = "";
  vistaPrevia.src = "";
  vistaPreviaContenedor.hidden = true;
  imagenComprimida = "";
});

// COMPRIMIR IMAGEN
function comprimirImagen(archivo) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();

    lector.onload = function (evento) {
      const imagen = new Image();

      imagen.onload = function () {
        const canvas = document.createElement("canvas");
        const maximo = 1000;

        const escala = Math.min(
          1,
          maximo / Math.max(imagen.width, imagen.height)
        );

        canvas.width = Math.round(imagen.width * escala);
        canvas.height = Math.round(imagen.height * escala);

        const contexto = canvas.getContext("2d");

        contexto.drawImage(
          imagen,
          0,
          0,
          canvas.width,
          canvas.height
        );

        resolve(canvas.toDataURL("image/jpeg", 0.70));
      };

      imagen.onerror = reject;
      imagen.src = evento.target.result;
    };

    lector.onerror = reject;
    lector.readAsDataURL(archivo);
  });
}

// CONVERTIR IMAGEN A ARCHIVO
function dataURLaBlob(dataURL) {
  const partes = dataURL.split(",");
  const tipo = partes[0].match(/:(.*?);/)[1];
  const binario = atob(partes[1]);
  const datos = new Uint8Array(binario.length);

  for (let i = 0; i < binario.length; i++) {
    datos[i] = binario.charCodeAt(i);
  }

  return new Blob([datos], { type: tipo });
}

// PUBLICAR EN SUPABASE
formulario.addEventListener("submit", async function (evento) {
  evento.preventDefault();

  const boton = formulario.querySelector(".btn-publicar");

  boton.disabled = true;
  boton.textContent = "PUBLICANDO...";

  let rutaImagen = null;

  try {
    if (!cliente) {
      throw new Error("No se pudo conectar con Supabase.");
    }

    const { data: usuarioData, error: usuarioError } =
      await cliente.auth.getUser();

    if (usuarioError) throw usuarioError;

    const usuario = usuarioData.user;

    if (!usuario) {
      throw new Error("Tenés que iniciar sesión para publicar.");
    }

    const { data: perfil, error: perfilError } = await cliente
      .from("perfiles")
      .select("aprobado")
      .eq("id", usuario.id)
      .single();

    if (perfilError) throw perfilError;

    if (!perfil.aprobado) {
      throw new Error("Tu cuenta todavía no está habilitada para publicar.");
    }

    const nombre = document.getElementById("nombre").value.trim();
    const categoria = categoriaInput.value;
    const descripcion = document.getElementById("descripcion").value.trim();
    const vendedor = document.getElementById("vendedor").value.trim();
    const telefono = document.getElementById("telefono").value.replace(/\D/g, "");

    const esViaje = categoria === "Viajes compartidos";

    if (!nombre || !categoria || !descripcion || !vendedor || !telefono) {
      throw new Error("Completá todos los campos obligatorios.");
    }

    if (telefono.length < 10) {
      throw new Error("Revisá el número de WhatsApp.");
    }

    // DATOS DE LA PUBLICACIÓN
    let precio = 0;
    let ubicacion = "";
    let detalle = "";
    let datosViaje = {};

    if (esViaje) {
      const origen = origenInput.value.trim();
      const destino = destinoInput.value.trim();
      const fecha = fechaViajeInput.value;
      const hora = horaViajeInput.value;
      const asientos = Number(asientosInput.value);
      const modalidad = modalidadInput.value;
      const equipaje = equipajeInput.value;

      if (!origen || !destino || !fecha || !hora || !modalidad || !equipaje) {
        throw new Error("Completá todos los datos del viaje.");
      }

      if (origen.toLowerCase() === destino.toLowerCase()) {
        throw new Error("El origen y el destino no pueden ser iguales.");
      }

      if (fecha < hoyLocal) {
        throw new Error("La fecha del viaje no puede estar en el pasado.");
      }

      if (!Number.isInteger(asientos) || asientos < 1 || asientos > 20) {
        throw new Error("Ingresá una cantidad de asientos válida (1 a 20).");
      }

      let precioPorPersona = null;

      if (modalidad === "Precio establecido") {
        precioPorPersona = Number(precioPersonaInput.value);

        if (
          precioPersonaInput.value === "" ||
          !Number.isFinite(precioPorPersona) ||
          precioPorPersona <= 0
        ) {
          throw new Error("Ingresá un precio válido por persona.");
        }

        precio = precioPorPersona;
      }

      ubicacion = origen;
      detalle = `${origen} → ${destino} · ${asientos} asientos`;

      datosViaje = {
        origen,
        destino,
        fecha_viaje: fecha,
        hora_viaje: hora,
        asientos_disponibles: asientos,
        modalidad_pago: modalidad,
        precio_por_persona: precioPorPersona,
        equipaje,
        estado_viaje: "disponible"
      };

    } else {
      precio = Number(precioInput.value);
      ubicacion = document.getElementById("ubicacion").value.trim();
      detalle = document.getElementById("detalle").value.trim();

      if (!ubicacion || !detalle) {
        throw new Error("Completá la ubicación y la información breve.");
      }

      if (!Number.isFinite(precio) || precio < 0) {
        throw new Error("Ingresá un precio válido.");
      }
    }

    // ICONOS
    const iconos = {
      "Compra y venta": "🛍️",
      "Servicios": "🛠️",
      "Gastronomía": "🍔",
      "Empleos": "💼",
      "Ofertas": "🏷️",
      "Eventos": "🎉",
      "Comunidad": "🤝",
      "Comercios": "🏪",
      "Viajes compartidos": "🚗"
    };

    // SUBIR IMAGEN
    let imagenURL = null;
    const archivo = campoImagen.files[0];

    if (archivo) {
      imagenComprimida = await comprimirImagen(archivo);

      const blob = dataURLaBlob(imagenComprimida);

      rutaImagen = `${usuario.id}/${crypto.randomUUID()}.jpg`;

      const { error: subidaError } = await cliente.storage
        .from("publicaciones")
        .upload(rutaImagen, blob, {
          contentType: "image/jpeg",
          upsert: false
        });

      if (subidaError) throw subidaError;

      const { data: urlData } = cliente.storage
        .from("publicaciones")
        .getPublicUrl(rutaImagen);

      imagenURL = urlData.publicUrl;
    }

    // GUARDAR PUBLICACIÓN
    const publicacion = {
      usuario_id: usuario.id,
      nombre,
      categoria,
      precio,
      ubicacion,
      detalle,
      descripcion,
      vendedor,
      telefono,
      icono: iconos[categoria] || "📌",
      imagen_url: imagenURL,
      ...datosViaje
    };

    const { error: publicacionError } = await cliente
      .from("publicaciones")
      .insert(publicacion);

    if (publicacionError) throw publicacionError;

    alert(
      esViaje
        ? "¡Tu viaje fue enviado correctamente! Quedará pendiente de revisión."
        : "¡Anuncio enviado correctamente! Está pendiente de revisión."
    );

    window.location.href = "explorar.html";

  } catch (error) {
    console.error("Error al publicar:", error);

    if (rutaImagen) {
      await cliente.storage
        .from("publicaciones")
        .remove([rutaImagen]);
    }

    alert(error.message || "No se pudo publicar el anuncio.");

  } finally {
    boton.disabled = false;
    boton.textContent = "PUBLICAR ANUNCIO";
  }
});
