document.addEventListener("DOMContentLoaded", () => {
  const client = window.supabaseClient;
  const loginView = document.getElementById("login-view");
  const dashboardView = document.getElementById("dashboard-view");
  const loginForm = document.getElementById("login-form");
  const productForm = document.getElementById("product-form");
  const productList = document.getElementById("product-list");
  const loginMessage = document.getElementById("login-message");
  const productMessage = document.getElementById("product-message");
  const catalogMessage = document.getElementById("catalog-message");
  const logoutButton = document.getElementById("logout-button");
  const searchInput = document.getElementById("product-search");
  const imageInput = document.getElementById("product-image-file");
  const imageUrlInput = document.getElementById("product-image");
  const imagePreview = document.getElementById("image-preview");
  const cancelEditButton = document.getElementById("cancel-edit-button");
  const saveButton = document.getElementById("save-product-button");
  let products = [];
  let previewUrl = "";

  function setMessage(element, message, state = "") {
    element.textContent = message;
    if (state) element.dataset.state = state;
    else delete element.dataset.state;
  }

  function showLogin(message = "") {
    dashboardView.hidden = true;
    loginView.hidden = false;
    logoutButton.hidden = true;
    setMessage(loginMessage, message, message ? "error" : "");
  }

  async function loadProducts() {
    setMessage(catalogMessage, "Cargando catálogo...");
    const { data, error } = await client
      .from("productos")
      .select("id, nombre, categoria, precio, stock, img, descripcion, activo")
      .order("categoria", { ascending: true })
      .order("nombre", { ascending: true });

    if (error) {
      setMessage(catalogMessage, `No se pudo cargar el catálogo: ${error.message}`, "error");
      return;
    }

    products = data || [];
    renderProducts();
  }

  function renderProducts() {
    const filter = searchInput.value.trim().toLocaleLowerCase();
    const visibleProducts = products.filter((product) =>
      `${product.nombre} ${product.categoria}`.toLocaleLowerCase().includes(filter)
    );
    productList.replaceChildren();

    if (visibleProducts.length === 0) {
      setMessage(catalogMessage, products.length ? "No hay productos que coincidan." : "Todavía no hay productos en la tabla.");
      return;
    }

    setMessage(catalogMessage, `${visibleProducts.length} producto${visibleProducts.length === 1 ? "" : "s"}`);
    visibleProducts.forEach((product) => {
      const row = document.createElement("article");
      row.className = "product-row";

      const details = document.createElement("div");
      const name = document.createElement("h3");
      name.className = "product-name";
      name.textContent = product.nombre;
      const meta = document.createElement("p");
      meta.className = "product-meta";
      meta.textContent = `${product.categoria} · $${Number(product.precio).toFixed(2)} · Stock ${Number(product.stock) || 0} · ${product.activo ? "Visible" : "Oculto"}`;
      details.append(name, meta);

      const actions = document.createElement("div");
      actions.className = "product-actions";
      const editButton = document.createElement("button");
      editButton.className = "button button-quiet";
      editButton.type = "button";
      editButton.textContent = "Editar";
      editButton.addEventListener("click", () => fillForm(product));
      const deleteButton = document.createElement("button");
      deleteButton.className = "button button-danger";
      deleteButton.type = "button";
      deleteButton.textContent = "Eliminar";
      deleteButton.addEventListener("click", () => deleteProduct(product));
      actions.append(editButton, deleteButton);
      row.append(details, actions);
      productList.append(row);
    });
  }

  function fillForm(product) {
    productForm.elements.id.value = product.id;
    productForm.elements.nombre.value = product.nombre;
    productForm.elements.categoria.value = product.categoria;
    productForm.elements.precio.value = product.precio;
    productForm.elements.stock.value = product.stock;
    productForm.elements.img.value = product.img || "";
    productForm.elements.descripcion.value = product.descripcion || "";
    productForm.elements.activo.checked = Boolean(product.activo);
    imageInput.value = "";
    saveButton.textContent = "Guardar cambios";
    cancelEditButton.hidden = false;
    document.getElementById("editor-title").textContent = "Editar producto";
    setPreview(product.img || "");
    setMessage(productMessage, `Editando: ${product.nombre}`);
    document.getElementById("product-name").focus();
  }

  function resetForm() {
    productForm.reset();
    productForm.elements.id.value = "";
    productForm.elements.stock.value = "0";
    productForm.elements.activo.checked = true;
    imageInput.value = "";
    saveButton.textContent = "Guardar producto";
    cancelEditButton.hidden = true;
    document.getElementById("editor-title").textContent = "Agregar producto";
    setPreview("");
    setMessage(productMessage, "");
  }

  function setPreview(source) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = "";
    imagePreview.hidden = !source;
    if (source) imagePreview.src = source;
    else imagePreview.removeAttribute("src");
  }

  async function uploadImage(file) {
    if (!file.type.startsWith("image/")) throw new Error("El archivo debe ser una imagen.");
    if (file.size > 5 * 1024 * 1024) throw new Error("La imagen no puede superar 5 MB.");
    const safeName = file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-");
    const filePath = `${crypto.randomUUID()}-${safeName}`;
    const { error } = await client.storage.from("product-images").upload(filePath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false
    });
    if (error) throw error;
    return client.storage.from("product-images").getPublicUrl(filePath).data.publicUrl;
  }

  async function deleteProduct(product) {
    if (!window.confirm(`¿Eliminar "${product.nombre}"? Esta acción no se puede deshacer.`)) return;
    setMessage(catalogMessage, "Eliminando producto...");
    const { error } = await client.from("productos").delete().eq("id", product.id);
    if (error) {
      setMessage(catalogMessage, `No se pudo eliminar: ${error.message}`, "error");
      return;
    }
    await loadProducts();
  }

  async function openDashboard() {
    const { data, error } = await client.rpc("is_admin");
    if (error || data !== true) {
      await client.auth.signOut();
      showLogin("La cuenta inició sesión, pero todavía no tiene permisos de administrador. Revisa admin-security.sql.");
      return;
    }
    loginView.hidden = true;
    dashboardView.hidden = false;
    logoutButton.hidden = false;
    await loadProducts();
  }

  if (!client) {
    showLogin("Completa URL y Publishable key en JS/supabase-config.js para conectar el panel.");
    loginForm.querySelector("button[type=submit]").disabled = true;
    productForm.querySelector("button[type=submit]").disabled = true;
    return;
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = loginForm.elements.email.value.trim();
    const password = loginForm.elements.password.value;
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      setMessage(loginMessage, `No se pudo iniciar sesión: ${error.message}`, "error");
      return;
    }
    await openDashboard();
  });

  productForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    saveButton.disabled = true;
    setMessage(productMessage, "Guardando producto...");

    try {
      let image = imageUrlInput.value.trim();
      if (imageInput.files[0]) image = await uploadImage(imageInput.files[0]);

      const record = {
        nombre: productForm.elements.nombre.value.trim(),
        categoria: productForm.elements.categoria.value,
        precio: Number(productForm.elements.precio.value),
        stock: Number(productForm.elements.stock.value),
        img: image || null,
        descripcion: productForm.elements.descripcion.value.trim() || null,
        activo: productForm.elements.activo.checked
      };
      const id = productForm.elements.id.value;
      const request = id
        ? client.from("productos").update(record).eq("id", id)
        : client.from("productos").insert(record);
      const { error } = await request;
      if (error) throw error;

      resetForm();
      setMessage(productMessage, "Producto guardado.", "success");
      await loadProducts();
    } catch (error) {
      setMessage(productMessage, `No se pudo guardar: ${error.message}`, "error");
    } finally {
      saveButton.disabled = false;
    }
  });

  searchInput.addEventListener("input", renderProducts);
  document.getElementById("new-product-button").addEventListener("click", () => {
    resetForm();
    document.getElementById("product-name").focus();
  });
  cancelEditButton.addEventListener("click", resetForm);
  imageUrlInput.addEventListener("input", () => setPreview(imageUrlInput.value.trim()));
  imageInput.addEventListener("change", () => {
    if (!imageInput.files[0]) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(imageInput.files[0]);
    imagePreview.src = previewUrl;
    imagePreview.hidden = false;
  });
  logoutButton.addEventListener("click", async () => {
    await client.auth.signOut();
    showLogin("Sesión cerrada.");
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) showLogin(`No se pudo validar la sesión: ${error.message}`);
    else if (data.session) openDashboard();
  });
});
