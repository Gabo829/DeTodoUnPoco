/* =====================================================
  carrito.js
  - Gestión de la vista del carrito, cálculo de totales y modal de pago
  ===================================================== */

/* Cargar y renderizar el carrito en la página */
function cargarCarrito() {
  const carrito = JSON.parse(localStorage.getItem('carrito')) || [];
  if (window.supabaseClient && typeof obtenerProductoPorNombre === "function") {
    carrito.forEach((producto, index) => {
      const productoActual = obtenerProductoPorNombre(producto.nombre);
      if (productoActual) {
        carrito[index] = { ...producto, ...productoActual, cantidad: producto.cantidad };
      } else {
        carrito[index].stock = 0;
      }
    });
    localStorage.setItem('carrito', JSON.stringify(carrito));
  }
  const contenedor = document.getElementById('lista-carrito');
  const totalDiv = document.getElementById('total');
  if (!contenedor || !totalDiv) return;
  contenedor.innerHTML = "";

  let subtotal = 0;
  let totalItems = 0;

  carrito.forEach((producto, index) => {
    const productoActual = (typeof obtenerProductoPorNombre === "function" && obtenerProductoPorNombre(producto.nombre)) || producto;
    const precio = Number(productoActual.precio) || 0;
    subtotal += precio * producto.cantidad;
    totalItems += producto.cantidad;
    const stock = Number(productoActual.stock) || 0;

    const div = document.createElement('div');
    div.classList.add('producto');
    div.innerHTML = `
      <div class="media-container">
        <img src="${escaparHTML(productoActual.img || 'img/Icono/Icono.png')}" alt="${escaparHTML(productoActual.nombre)}" loading="lazy" class="media">
        <button class="btn-eliminar-icon" onclick="eliminarCarrito(${index})" aria-label="Eliminar producto del carrito">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
            <path d="M9 3h6a1 1 0 0 1 1 1v1h3a1 1 0 0 1 0 2H3a1 1 0 0 1 0-2h3V4a1 1 0 0 1 1-1zm-4 6h14l-1 12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 9z"></path>
          </svg>
        </button>
      </div>
      <h2>${escaparHTML(productoActual.nombre)}</h2>
      <p>$${precio.toFixed(2)} x ${producto.cantidad} = $${(precio * producto.cantidad).toFixed(2)}</p>
      <p class="stock-producto">Stock: ${stock}</p>

      <div class="acciones">
        <button onclick="cambiarCantidad(${index}, -1)">➖</button>
        <span>${producto.cantidad}</span>
        <button onclick="cambiarCantidad(${index}, 1)" ${producto.cantidad >= stock ? "disabled" : ""}>➕</button>
      </div>
    `;
    contenedor.appendChild(div);
  });

  // calcular descuento automático del 10% si hay 3 o más items (suma de cantidades)
  let descuento = 0;
  let total = subtotal;
  if (totalItems >= 3) {
    descuento = Math.round(subtotal * 0.10 * 100) / 100; // redondeo a 2 decimales
    total = Math.round((subtotal - descuento) * 100) / 100;
    totalDiv.innerHTML = `Subtotal: <span class="monto-subtotal">$${subtotal.toFixed(2)}</span> | Descuento 10%: <span class="monto-descuento">-$${descuento.toFixed(2)}</span> | Total: <span class="monto-total">$${total.toFixed(2)}</span>`;
  } else {
    totalDiv.innerHTML = `Total: <span class="monto-total">$${subtotal.toFixed(2)}</span>`;
  }

  // botón comprar (asegúrate que tu carrito.html tenga id="btn-comprar")
  const btnComprar = document.getElementById("btn-comprar");
  if (btnComprar) {
    btnComprar.onclick = () => {
      if (carrito.length === 0) {
        alert("El carrito está vacío");
        return;
      }
      const sinStock = carrito.find((producto) => {
        const productoActual = typeof obtenerProductoPorNombre === "function"
          ? obtenerProductoPorNombre(producto.nombre)
          : null;
        return !productoActual || producto.cantidad > (Number(productoActual.stock) || 0);
      });
      if (sinStock) {
        alert(`No hay stock suficiente para ${sinStock.nombre}. Ajusta la cantidad antes de continuar.`);
        return;
      }
      // exponer carrito y total para el modal
      window.currentCart = carrito;
      window.currentTotal = total;
      openPaymentModal();
    };
  }

  // actualizar contador global
  if (typeof actualizarContadorCarrito === "function") actualizarContadorCarrito();
}

/* =====================================================
  Modal de pago (simulado)
  - Abrir/cerrar modal y preparar montos
  ===================================================== */
function openPaymentModal() {
  const modal = document.getElementById('payment-modal');
  if (!modal) return;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  const amountSpan = document.getElementById('pay-amount');
  if (amountSpan && typeof window.currentTotal === 'number') {
    const fee = Math.round(window.currentTotal * 0.05 * 100) / 100; // 5%
    const totalWithFee = Math.round((window.currentTotal + fee) * 100) / 100;
    window.currentTotalWithFee = totalWithFee;
    amountSpan.textContent = `$${totalWithFee.toFixed(2)}`;
  }
  // Reset terms checkbox and disable pay buttons until accepted
  const chk = document.getElementById('accept-terms');
  if (chk) chk.checked = false;
  setPaymentButtonsDisabled(true);
}

function closePaymentModal() {
  const modal = document.getElementById('payment-modal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  const result = document.getElementById('payment-result'); if (result) result.textContent = '';
}

// manejadores iniciales para el modal (se ejecutan una vez)
document.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('payment-modal');
  if (!modal) return;
  // cerrar
  document.getElementById('payment-close').addEventListener('click', closePaymentModal);
  // checkbox términos
  const chk = document.getElementById('accept-terms');
  if (chk) {
    // inicialmente deshabilitar botones
    setPaymentButtonsDisabled(!chk.checked);
    chk.addEventListener('change', (e) => {
      setPaymentButtonsDisabled(!e.target.checked);
    });
  } else {
    // si no existe la casilla, mantener deshabilitado por defecto
    setPaymentButtonsDisabled(true);
  }
  // cambiar método
  const radios = document.querySelectorAll('input[name="metodo-pago"]');
  radios.forEach(r => r.addEventListener('change', () => {
    const val = document.querySelector('input[name="metodo-pago"]:checked').value;
    const formCard = document.getElementById('form-card');
    const formTransfer = document.getElementById('form-transfer');
    if (formCard) formCard.style.display = (val === 'card') ? 'block' : 'none';
    if (formTransfer) formTransfer.style.display = (val === 'transfer') ? 'block' : 'none';
  }));

  // botones de pago
  document.getElementById('pay-card').addEventListener('click', (e) => {
    e.preventDefault();
    processSimulatedPayment('card');
  });
  document.getElementById('confirm-transfer').addEventListener('click', (e) => {
    e.preventDefault();
    processSimulatedPayment('transfer');
  });
  const sendProofBtn = document.getElementById('send-proof');
  if (sendProofBtn) sendProofBtn.addEventListener('click', (e) => {
    e.preventDefault();
    sendProofWhatsApp();
  });
});

function processSimulatedPayment(method) {
  const result = document.getElementById('payment-result');
  if (!result) return;
  // validar aceptación de términos
  const chk = document.getElementById('accept-terms');
  if (chk && !chk.checked) {
    result.textContent = 'Debes aceptar los términos y condiciones antes de pagar.';
    return;
  }
  const total = (typeof window.currentTotal === 'number') ? window.currentTotal : 0;
  // flujo para cada método
  if (method === 'transfer') {
    result.textContent = 'Preparando mensaje para transferencia...';
    setTimeout(() => {
      const carrito = window.currentCart || JSON.parse(localStorage.getItem('carrito')) || [];
      // generar o reutilizar ID de pedido
      if (!window.currentOrderId) {
        window.currentOrderId = 'PED-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 9000 + 1000);
      }
      let mensaje = `Hola, he realizado la transferencia.\n\nPedido ID: ${window.currentOrderId}\n\nDetalle:\n`;
      carrito.forEach(p => {
        mensaje += `- ${p.nombre} x${p.cantidad} ($${(p.precio * p.cantidad).toFixed(2)})\n`;
      });
      mensaje += `\nTotal: $${total.toFixed(2)}\n\nAdjunto comprobante, por favor confirmar. Gracias.`;
      const telefono = '593963210127';
      window.open(`https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`, '_blank');
      // limpiar carrito local (simulación de compra completada)
      localStorage.removeItem('carrito');
      if (typeof cargarCarrito === 'function') cargarCarrito();
      if (typeof actualizarContadorCarrito === 'function') actualizarContadorCarrito();
      setTimeout(() => closePaymentModal(), 1200);
    }, 500);
  } else if (method === 'card') {
    // abrir el link de PayPhone proporcionado por el usuario y pasar el monto total +5%
    const payphoneUrl = 'https://ppls.me/RYvQLg6Cr5ylI2EDUvsMQ';
    const totalWithFee = (typeof window.currentTotalWithFee === 'number')
      ? window.currentTotalWithFee
      : Math.round(((typeof window.currentTotal === 'number' ? window.currentTotal : total) * 1.05) * 100) / 100;
    result.textContent = `Abriendo PayPhone ($${totalWithFee.toFixed(2)}) para completar el pago...`;
    // construir URL con parámetro amount y nota informativa (si el destino lo soporta)
    const separator = payphoneUrl.includes('?') ? '&' : '?';
    const urlWithAmount = `${payphoneUrl}${separator}amount=${encodeURIComponent(totalWithFee.toFixed(2))}&note=${encodeURIComponent('Total con 5%: $' + totalWithFee.toFixed(2))}`;
    window.open(urlWithAmount, '_blank');
    setTimeout(() => closePaymentModal(), 1200);
  } else {
    result.textContent = `Pago procesado: $${total.toFixed(2)}.`;
    setTimeout(() => closePaymentModal(), 1200);
  }
}

function setPaymentButtonsDisabled(isDisabled) {
  const ids = ['pay-card', 'confirm-transfer', 'send-proof'];
  ids.forEach(id => {
    const b = document.getElementById(id);
    if (!b) return;
    b.disabled = isDisabled;
    if (isDisabled) b.classList.add('disabled'); else b.classList.remove('disabled');
  });
}

function sendProofWhatsApp() {
  const result = document.getElementById('payment-result');
  if (!result) return;
  // validar aceptación de términos
  const chk = document.getElementById('accept-terms');
  if (chk && !chk.checked) {
    result.textContent = 'Debes aceptar los términos y condiciones antes de enviar el comprobante.';
    return;
  }

  const carrito = window.currentCart || JSON.parse(localStorage.getItem('carrito')) || [];
  const total = (typeof window.currentTotal === 'number') ? window.currentTotal : 0;
  result.textContent = 'Preparando mensaje para enviar comprobante...';
  setTimeout(() => {
    // generar o reutilizar ID de pedido
    if (!window.currentOrderId) {
      window.currentOrderId = 'PED-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 9000 + 1000);
    }
    let mensaje = `Hola, adjunto comprobante de pago.\n\nPedido ID: ${window.currentOrderId}\n\nDetalle:\n`;
    carrito.forEach(p => {
      mensaje += `- ${p.nombre} x${p.cantidad} ($${(p.precio * p.cantidad).toFixed(2)})\n`;
    });
    mensaje += `\nTotal: $${total.toFixed(2)}\n\nPor favor confirmar. Gracias.`;
    const telefono = '593963210127';
    window.open(`https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`, '_blank');
    setTimeout(() => closePaymentModal(), 800);
  }, 300);
}

/* Cambiar cantidad por índice en el carrito (vista carrito) */
function cambiarCantidad(index, delta) {
  let carrito = JSON.parse(localStorage.getItem('carrito')) || [];
  if (!carrito[index]) return;
  const productoActual = typeof obtenerProductoPorNombre === "function"
    ? obtenerProductoPorNombre(carrito[index].nombre)
    : null;
  if (productoActual) carrito[index] = { ...carrito[index], ...productoActual, cantidad: carrito[index].cantidad };
  const stock = productoActual
    ? Number(productoActual.stock) || 0
    : window.supabaseClient
      ? 0
      : Number(carrito[index].stock) || 0;
  if (delta > 0 && !productoActual && window.supabaseClient) return;
  if (delta > 0 && carrito[index].cantidad + delta > stock) return;
  carrito[index].cantidad += delta;
  if (carrito[index].cantidad <= 0) carrito.splice(index, 1);
  localStorage.setItem('carrito', JSON.stringify(carrito));
  cargarCarrito();
  // refrescar otras vistas si existen
  if (typeof cargarFavoritos === "function") cargarFavoritos();
  const categoria = (typeof obtenerCategoriaActual === "function") ? obtenerCategoriaActual() : "";
  if (categoria && typeof generarProductos === "function") generarProductos(categoria);
}

/* Eliminar por índice */
function eliminarCarrito(index) {
  let carrito = JSON.parse(localStorage.getItem('carrito')) || [];
  carrito.splice(index, 1);
  localStorage.setItem('carrito', JSON.stringify(carrito));
  cargarCarrito();
  if (typeof cargarFavoritos === "function") cargarFavoritos();
  const categoria = (typeof obtenerCategoriaActual === "function") ? obtenerCategoriaActual() : "";
  if (categoria && typeof generarProductos === "function") generarProductos(categoria);
}

/* inicializar */
document.addEventListener("DOMContentLoaded", cargarCarrito);