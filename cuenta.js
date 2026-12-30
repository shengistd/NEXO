
// ======================================
// NEXO - SISTEMA DE CUENTAS Y PERFILES
// ======================================

const cliente = window.supabaseClient;

const pestanaLogin = document.getElementById("pestanaLogin");
const pestanaRegistro = document.getElementById("pestanaRegistro");

const formLogin = document.getElementById("formLogin");
const formRegistro = document.getElementById("formRegistro");

const loginFormulario = document.getElementById("loginFormulario");
const registroFormulario = document.getElementById("registroFormulario");

const mensajeCuenta = document.getElementById("mensajeCuenta");
const panelUsuario = document.getElementById("panelUsuario");

const usuarioEmail = document.getElementById("usuarioEmail");
const usuarioNombre = document.getElementById("usuarioNombre");
const estadoCuenta = document.getElementById("estadoCuenta");

const cerrarSesion = document.getElementById("cerrarSesion");

const formEditarPerfil = document.getElementById("formEditarPerfil");
const editarNombre = document.getElementById("editarNombre");
const editarTelefono = document.getElementById("editarTelefono");
const editarUbicacion = document.getElementById("editarUbicacion");

const archivoFotoPerfil = document.getElementById("archivoFotoPerfil");
const vistaFotoPerfil = document.getElementById("vistaFotoPerfil");
const inicialFotoPerfil = document.getElementById("inicialFotoPerfil");
const guardarPerfil = document.getElementById("guardarPerfil");
const misPublicacionesLista =
    document.getElementById("misPublicacionesLista");

const misPublicacionesResumen =
    document.getElementById("misPublicacionesResumen");

const verMiPerfil = document.getElementById("verMiPerfil");

let usuarioActual = null;
let fotoActual = null;

function mostrarMensaje(mensaje, tipo = "") {
    mensajeCuenta.textContent = mensaje;
    mensajeCuenta.className = "mensaje-cuenta " + tipo;
}

function cambiarPestana(pestana) {
    const loginActivo = pestana === "login";

    formLogin.hidden = !loginActivo;
    formRegistro.hidden = loginActivo;

    pestanaLogin.classList.toggle("activa", loginActivo);
    pestanaRegistro.classList.toggle("activa", !loginActivo);

    mostrarMensaje("");
}

pestanaLogin.addEventListener("click", () => cambiarPestana("login"));
pestanaRegistro.addEventListener("click", () => cambiarPestana("registro"));

function bloquearBoton(formulario, bloquear) {
    const boton = formulario.querySelector('button[type="submit"]');

    if (bloquear) {
        boton.dataset.textoOriginal = boton.textContent;
        boton.disabled = true;
        boton.textContent = "Procesando...";
    } else {
        boton.disabled = false;
        boton.textContent = boton.dataset.textoOriginal || "Continuar";
    }
}

// ======================================
// REGISTRO
// ======================================

registroFormulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const nombre = document.getElementById("registroNombre").value.trim();
    const email = document.getElementById("registroEmail").value.trim();
    const telefono = document.getElementById("registroTelefono").value.trim();
    const password = document.getElementById("registroPassword").value;

    if (nombre.length < 2) {
        mostrarMensaje("Ingresá un nombre válido.", "error");
        return;
    }

    if (password.length < 8) {
        mostrarMensaje("La contraseña debe tener al menos 8 caracteres.", "error");
        return;
    }

    bloquearBoton(registroFormulario, true);

    const { data, error } = await cliente.auth.signUp({
        email,
        password,
        options: {
            data: {
                nombre,
                telefono
            }
        }
    });

    bloquearBoton(registroFormulario, false);

    if (error) {
        mostrarMensaje(error.message, "error");
        return;
    }

    if (data.session) {
        mostrarMensaje("¡Tu cuenta fue creada correctamente!", "exito");
        await mostrarCuenta(data.user);
    } else {
        mostrarMensaje(
            "¡Registro recibido! Revisá tu correo y confirmá tu cuenta para iniciar sesión.",
            "exito"
        );
    }
});

// ======================================
// INICIAR SESIÓN
// ======================================

loginFormulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    bloquearBoton(loginFormulario, true);

    const { data, error } = await cliente.auth.signInWithPassword({
        email,
        password
    });

    bloquearBoton(loginFormulario, false);

    if (error) {
        mostrarMensaje("No se pudo iniciar sesión: " + error.message, "error");
        return;
    }

    mostrarMensaje("¡Bienvenido a NEXO!", "exito");
    await mostrarCuenta(data.user);
});

// ======================================
// MOSTRAR FOTO
// ======================================

function mostrarFoto(url) {
    fotoActual = url || null;

    if (url) {
        vistaFotoPerfil.src = url;
        vistaFotoPerfil.hidden = false;
        inicialFotoPerfil.hidden = true;
    } else {
        vistaFotoPerfil.removeAttribute("src");
        vistaFotoPerfil.hidden = true;
        inicialFotoPerfil.hidden = false;
    }
}

// ======================================
// CARGAR CUENTA Y PERFIL
// ======================================

async function mostrarCuenta(usuario) {
    if (!usuario) return;

    usuarioActual = usuario;

    const { data: perfil, error } = await cliente
        .from("perfiles")
        .select("nombre,telefono,ubicacion,avatar_url,aprobado,rol")
        .eq("id", usuario.id)
        .maybeSingle();

    if (error || !perfil) {
        mostrarMensaje("Iniciaste sesión, pero no se pudo cargar tu perfil.", "error");
        console.error(error);
        return;
    }

    formLogin.hidden = true;
    formRegistro.hidden = true;
    document.querySelector(".cuenta-pestanas").hidden = true;
    panelUsuario.hidden = false;

    usuarioEmail.textContent = "Correo: " + usuario.email;
    usuarioNombre.textContent = "Nombre: " + (perfil.nombre || "Sin nombre");
verMiPerfil.href = "perfil.html?id=" + encodeURIComponent(usuario.id);

    editarNombre.value = perfil.nombre || "";
    editarTelefono.value = perfil.telefono || "";
    editarUbicacion.value = perfil.ubicacion || "Jáchal";

    mostrarFoto(perfil.avatar_url);

    if (perfil.aprobado) {
        estadoCuenta.textContent = "Tu cuenta está aprobada. Ya podés publicar.";
    } else {
        estadoCuenta.textContent =
            "Tu cuenta está pendiente de aprobación. Por ahora podés explorar NEXO, pero todavía no publicar.";
    }
    await cargarMisPublicaciones();

    if (window.location.hash === "#editarPerfil") {
    setTimeout(() => {
        document.getElementById("editarPerfil").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }, 300);
}
}
// ======================================
// MIS PUBLICACIONES
// ======================================

async function cargarMisPublicaciones() {

    misPublicacionesLista.innerHTML =
        "<p>Cargando publicaciones...</p>";

    const { data, error } = await cliente
        .from("publicaciones")
        .select("id,nombre,categoria,precio,ubicacion,estado,creado_en,imagen_url")
        .eq("usuario_id", usuarioActual.id)
        .order("creado_en", { ascending: false });

    if (error) {
        console.error("Error al cargar mis publicaciones:", error);

        misPublicacionesResumen.textContent =
            "No se pudieron cargar tus anuncios.";

        misPublicacionesLista.innerHTML =
            "<p>Ocurrió un error al consultar tus publicaciones.</p>";

        return;
    }

    const publicaciones = data || [];

    misPublicacionesResumen.textContent =
        publicaciones.length +
        (publicaciones.length === 1
            ? " publicación registrada"
            : " publicaciones registradas");

    misPublicacionesLista.innerHTML = "";

    if (publicaciones.length === 0) {
        misPublicacionesLista.innerHTML = `
            <div class="mis-publicaciones-vacio">
                <span>📦</span>
                <p>Todavía no publicaste ningún anuncio.</p>
                <a href="publicar.html">Crear mi primera publicación</a>
            </div>
        `;
        return;
    }

    publicaciones.forEach(publicacion => {

        const tarjeta = document.createElement("article");
        tarjeta.className = "mi-publicacion";

        const imagen = document.createElement("div");
        imagen.className = "mi-publicacion-imagen";

        if (publicacion.imagen_url) {
            const foto = document.createElement("img");
            foto.src = publicacion.imagen_url;
            foto.alt = publicacion.nombre;
            imagen.appendChild(foto);
        } else {
            imagen.textContent = "📦";
        }

        const contenido = document.createElement("div");
        contenido.className = "mi-publicacion-contenido";

        const nombre = document.createElement("h4");
        nombre.textContent = publicacion.nombre;

        const categoria = document.createElement("p");
        categoria.textContent =
            publicacion.categoria || "Sin categoría";

        const precio = document.createElement("strong");
        precio.textContent =
            Number(publicacion.precio) > 0
                ? Number(publicacion.precio).toLocaleString("es-AR", {
                    style: "currency",
                    currency: "ARS",
                    maximumFractionDigits: 0
                })
                : "Consultar precio";

        const ubicacion = document.createElement("small");
        ubicacion.textContent =
            "📍 " + (publicacion.ubicacion || "Sin ubicación");

        const estado = document.createElement("span");
        estado.className =
            "mi-publicacion-estado " + publicacion.estado;

        const estados = {
            pendiente: "Pendiente de revisión",
            activa: "Publicación activa",
            rechazada: "Publicación rechazada"
        };

        estado.textContent =
            estados[publicacion.estado] || publicacion.estado;

        contenido.append(nombre, categoria, precio, ubicacion, estado);

        if (publicacion.estado === "activa") {
            const boton = document.createElement("a");

            boton.href =
                "detalle.html?id=" +
                encodeURIComponent(publicacion.id);

            boton.className = "mi-publicacion-ver";
            boton.textContent = "Ver publicación";

            contenido.appendChild(boton);
        }

        tarjeta.append(imagen, contenido);
        misPublicacionesLista.appendChild(tarjeta);
    });
}
// ======================================
// PREVISUALIZAR FOTO
// ======================================

archivoFotoPerfil.addEventListener("change", () => {
    const archivo = archivoFotoPerfil.files[0];

    if (!archivo) return;

    if (!archivo.type.startsWith("image/")) {
        mostrarMensaje("El archivo seleccionado no es una imagen.", "error");
        archivoFotoPerfil.value = "";
        return;
    }

    if (archivo.size > 5 * 1024 * 1024) {
        mostrarMensaje("La imagen no puede superar los 5 MB.", "error");
        archivoFotoPerfil.value = "";
        return;
    }

    const lector = new FileReader();

    lector.onload = () => {
        mostrarFoto(lector.result);
    };

    lector.readAsDataURL(archivo);
});

// ======================================
// GUARDAR PERFIL
// ======================================

formEditarPerfil.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    if (!usuarioActual) {
        mostrarMensaje("Iniciá sesión nuevamente.", "error");
        return;
    }

    const nombre = editarNombre.value.trim();
    const telefono = editarTelefono.value.trim();
    const ubicacion = editarUbicacion.value.trim();

    if (nombre.length < 2) {
        mostrarMensaje("El nombre debe tener al menos 2 caracteres.", "error");
        return;
    }

    if (!ubicacion) {
        mostrarMensaje("Ingresá una ubicación.", "error");
        return;
    }

    guardarPerfil.disabled = true;
    guardarPerfil.textContent = "Guardando...";

    let nuevaFotoUrl = fotoActual;
    const archivo = archivoFotoPerfil.files[0];

    try {
        // Subir foto si se seleccionó una nueva
        if (archivo) {
            const extension = archivo.name.split(".").pop().toLowerCase();
            const nombreArchivo =
                usuarioActual.id + "/perfil-" + Date.now() + "." + extension;

            const { error: errorSubida } = await cliente.storage
                .from("publicaciones")
                .upload(nombreArchivo, archivo, {
                    cacheControl: "3600",
                    upsert: false,
                    contentType: archivo.type
                });

            if (errorSubida) throw errorSubida;

            const { data: urlPublica } = cliente.storage
                .from("publicaciones")
                .getPublicUrl(nombreArchivo);

            nuevaFotoUrl = urlPublica.publicUrl;
        }

        // Actualizar datos del perfil
        const { error: errorActualizacion } = await cliente
            .from("perfiles")
            .update({
                nombre,
                telefono,
                ubicacion,
                avatar_url: nuevaFotoUrl
            })
            .eq("id", usuarioActual.id);

        if (errorActualizacion) throw errorActualizacion;

        usuarioNombre.textContent = "Nombre: " + nombre;
        mostrarFoto(nuevaFotoUrl);
        archivoFotoPerfil.value = "";

        mostrarMensaje("¡Tu perfil se actualizó correctamente!", "exito");

    } catch (error) {
        console.error("Error al guardar perfil:", error);
        mostrarMensaje(
            "No se pudieron guardar los cambios: " + error.message,
            "error"
        );
    } finally {
        guardarPerfil.disabled = false;
        guardarPerfil.textContent = "Guardar cambios";
    }
});

// ======================================
// CERRAR SESIÓN
// ======================================

cerrarSesion.addEventListener("click", async () => {
    const { error } = await cliente.auth.signOut();

    if (error) {
        mostrarMensaje("No se pudo cerrar sesión: " + error.message, "error");
        return;
    }

    usuarioActual = null;
    panelUsuario.hidden = true;
    document.querySelector(".cuenta-pestanas").hidden = false;

    loginFormulario.reset();
    registroFormulario.reset();
    formEditarPerfil.reset();
    mostrarFoto(null);

    cambiarPestana("login");
    mostrarMensaje("Cerraste sesión correctamente.", "exito");
});

// ======================================
// COMPROBAR SESIÓN EXISTENTE
// ======================================

async function comprobarSesion() {
    const { data, error } = await cliente.auth.getSession();

    if (error) {
        mostrarMensaje("No se pudo comprobar tu sesión.", "error");
        console.error(error);
        return;
    }

    if (data.session) {
        await mostrarCuenta(data.session.user);
    }
}

comprobarSesion();

cliente.auth.onAuthStateChange((evento, sesion) => {
    if (evento === "SIGNED_OUT") {
        usuarioActual = null;
        panelUsuario.hidden = true;
        document.querySelector(".cuenta-pestanas").hidden = false;
    }
});
