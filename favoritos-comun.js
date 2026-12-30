
// ======================================
// NEXO - FAVORITOS COMPARTIDOS
// ======================================

window.NexoFavoritos = {
  cliente: window.supabaseClient,

  async obtenerUsuario() {
    const { data, error } = await this.cliente.auth.getUser();

    if (error || !data.user) return null;
    return data.user;
  },

  async obtenerIds() {
    const usuario = await this.obtenerUsuario();

    if (!usuario) return [];

    const { data, error } = await this.cliente
      .from("favoritos")
      .select("publicacion_id")
      .eq("usuario_id", usuario.id);

    if (error) {
      console.error("Error al cargar favoritos:", error);
      return [];
    }

    return (data || []).map(item => item.publicacion_id);
  },

  async alternar(publicacionId) {
    const usuario = await this.obtenerUsuario();

    if (!usuario) {
      alert("Para guardar favoritos, primero iniciá sesión.");
      window.location.href = "cuenta.html";
      return null;
    }

    const { data: existente, error: errorBusqueda } = await this.cliente
      .from("favoritos")
      .select("id")
      .eq("usuario_id", usuario.id)
      .eq("publicacion_id", publicacionId)
      .maybeSingle();

    if (errorBusqueda) {
      console.error(errorBusqueda);
      alert("No se pudo comprobar el favorito.");
      return null;
    }

    if (existente) {
      const { error } = await this.cliente
        .from("favoritos")
        .delete()
        .eq("id", existente.id);

      if (error) {
        console.error(error);
        alert("No se pudo quitar de favoritos.");
        return null;
      }

      return false;
    }

    const { error } = await this.cliente
      .from("favoritos")
      .insert({
        usuario_id: usuario.id,
        publicacion_id: publicacionId
      });

    if (error) {
      console.error(error);
      alert("No se pudo guardar en favoritos.");
      return null;
    }

    return true;
  }
};
