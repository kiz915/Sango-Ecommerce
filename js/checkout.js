/**
 * Sango Fiora — order creation (used by /checkout/) and the cart page
 */
(function () {
  'use strict';

  // XSS protection: escape user-facing strings before inserting into innerHTML
  function escapeHTML(str) {
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str == null ? '' : String(str)));
    return div.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var ORDERS_KEY = 'sango-orders-v1';

  function readOrders() {
    try { return JSON.parse(localStorage.getItem(ORDERS_KEY)) || []; }
    catch (e) { return []; }
  }

  function writeOrders(orders) {
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    if (window.AppEvent) window.AppEvent.emit('orders:updated', orders);
  }

  function generateOrderId() {
    var rand = Math.floor(100000 + Math.random() * 900000);
    return 'SANGO-' + rand;
  }

  function formatCurrency(n) {
    return '₹' + Number(n || 0).toLocaleString('en-IN');
  }

  window.CheckoutEngine = {
    getOrders: readOrders,

    /**
     * Places the order through the database (place_order RPC). Prices, stock, coupon, delivery and GST are all
     * computed server-side from the live catalogue, so the browser can never set its own total.
     * Online orders stay "Pending" until the payment is verified on the payment page.
     */
    createOrderAsync: function (customerData, paymentData) {
      var items = window.CartEngine ? window.CartEngine.getItems() : [];
      var totals = window.CartEngine ? window.CartEngine.getTotals() : {};

      if (!items || !items.length) {
        return Promise.reject(new Error('Your cart is empty. Please add plants before checking out.'));
      }
      if (!customerData || !customerData.name || !customerData.address) {
        return Promise.reject(new Error('Please complete your delivery address details.'));
      }
      if (!window.SangoAuth || !window.SangoAuth.isLoggedIn()) {
        if (window.openAuthModal) window.openAuthModal('signin', 'Sign in to place your order and track it later.');
        return Promise.reject(new Error('Please sign in to place your order.'));
      }

      var method = (paymentData && paymentData.method === 'COD') ? 'COD' : 'ONLINE';
      return window.SangoAPI.createOrder({
        customerName: customerData.name,
        customerPhone: customerData.phone,
        customerEmail: customerData.email || (window.SangoAuth.getUser() || {}).email || '',
        shippingAddress: customerData.address,
        landmark: customerData.landmark || '',
        pincode: customerData.pincode,
        city: customerData.city,
        state: customerData.state,
        gstin: customerData.gstin || '',
        paymentMethod: method,
        couponCode: totals.couponCode || null,
        items: items.map(function (it) { return { productSlug: it.slug, qty: it.qty }; })
      }).then(function (res) {
        var now = new Date(res.createdAt || Date.now());
        var order = {
          orderId: res.orderId,
          createdAt: now.toISOString(),
          dateString: now.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
          estDeliveryDate: new Date(now.getTime() + 4 * 864e5).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
          status: res.status || (method === 'COD' ? 'Order Placed' : 'Pending Payment'),
          statusStep: method === 'COD' ? 1 : 0,
          items: JSON.parse(JSON.stringify(items)),
          customer: {
            name: customerData.name, phone: customerData.phone, email: customerData.email,
            address: customerData.address, landmark: customerData.landmark || '',
            pincode: customerData.pincode, city: customerData.city, state: customerData.state, gstin: customerData.gstin || ''
          },
          payment: { method: method, status: method === 'COD' ? 'Pending (COD)' : 'Pending' },
          netTotal: res.netTotal,
          totals: {
            subtotal: res.subtotal, couponCode: res.couponCode, couponDiscount: res.couponDiscount,
            volumeDiscount: res.volumeDiscount, deliveryFee: res.deliveryFee, gstAmount: res.gstAmount, netTotal: res.netTotal
          }
        };
        // COD is complete at this point. Online orders keep the cart until the payment is verified.
        if (method === 'COD' && window.CartEngine) window.CartEngine.clearCart();
        if (window.AppEvent) window.AppEvent.emit('order:created', order);
        return order;
      });
    },

    createOrder: function (customerData, paymentData) {
      return this.createOrderAsync(customerData, paymentData);
    }
  };

  // Cart page
  document.addEventListener('DOMContentLoaded', function () {
    if (!document.getElementById('cart-items-panel')) return;

    // Old links opened the address step inside the cart; that step now lives on /checkout/
    if (new URLSearchParams(location.search).get('step') === 'shipping') { location.replace('/checkout/'); return; }

    function renderCart() {
      var items = window.CartEngine.getItems();
      var totals = window.CartEngine.getTotals();

      var list = document.getElementById('checkout-items-list');
      var emptyBox = document.getElementById('checkout-empty-state');
      var wrap = document.getElementById('checkout-active-wrapper');

      if (!items.length) {
        if (emptyBox) emptyBox.classList.remove('hidden');
        if (wrap) wrap.classList.add('hidden');
        return;
      }

      if (emptyBox) emptyBox.classList.add('hidden');
      if (wrap) wrap.classList.remove('hidden');

      if (list) {
        list.innerHTML = items.map(function (i) {
          var safeName = escapeHTML(i.name);
          var safeSlug = escapeHTML(i.slug);
          var safeImage = escapeHTML(i.image);
          var safeSize = escapeHTML(i.size);
          return '<div class="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 border-b border-gray-100 last:border-0">' +
            '<img src="' + safeImage + '" alt="" class="w-20 h-20 rounded-xl object-cover bg-green-50 shrink-0">' +
            '<div class="flex-1 min-w-0 basis-1/2 sm:basis-0"><p class="font-bold text-gray-900 text-sm">' + safeName + '</p>' +
            '<p class="text-xs text-gray-600">' + (safeSize || 'Pot Included') + '</p>' +
            '<p class="text-xs font-bold text-plant-main mt-0.5">' + formatCurrency(i.price) + ' each</p></div>' +
            '<div class="flex items-center gap-2">' +
            '<button type="button" data-dec="' + safeSlug + '" aria-label="Decrease quantity of ' + safeName + '" class="w-10 h-10 rounded-xl border border-gray-200 hover:bg-green-50 font-bold text-sm">−</button>' +
            '<span class="w-8 text-center font-bold text-sm">' + i.qty + '</span>' +
            '<button type="button" data-inc="' + safeSlug + '" aria-label="Increase quantity of ' + safeName + '" class="w-10 h-10 rounded-xl border border-gray-200 hover:bg-green-50 font-bold text-sm">+</button>' +
            '</div>' +
            '<p class="font-bold text-base text-gray-900 ml-auto sm:ml-0 sm:w-24 text-right">' + formatCurrency(i.price * i.qty) + '</p>' +
            '<button type="button" data-remove="' + safeSlug + '" aria-label="Remove ' + safeName + '" class="w-10 h-10 text-gray-500 hover:text-red-500 font-bold text-xl leading-none">&times;</button>' +
            '</div>';
        }).join('');
      }

      // Update Summary Sidebar Boxes
      document.querySelectorAll('[data-summary-subtotal]').forEach(function (el) { el.textContent = formatCurrency(totals.subtotal); });
      var cartSavingsRow = document.getElementById('cart-savings-row');
      if (cartSavingsRow) {
        cartSavingsRow.classList.toggle('hidden', !totals.mrpSavings || totals.mrpSavings <= 0);
        cartSavingsRow.classList.toggle('flex', totals.mrpSavings > 0);
      }
      document.querySelectorAll('[data-summary-mrp-savings]').forEach(function (el) {
        el.textContent = totals.mrpSavings > 0 ? '-' + formatCurrency(totals.mrpSavings) : '';
      });
      document.querySelectorAll('[data-summary-discount]').forEach(function (el) {
        el.textContent = totals.couponDiscount > 0 ? '-' + formatCurrency(totals.couponDiscount) : formatCurrency(0);
      });
      document.querySelectorAll('[data-summary-delivery]').forEach(function (el) {
        el.textContent = totals.deliveryFee === 0 ? 'FREE' : formatCurrency(totals.deliveryFee);
      });
      document.querySelectorAll('[data-summary-total]').forEach(function (el) { el.textContent = formatCurrency(totals.netTotal); });

      var couponMsg = document.getElementById('checkout-coupon-msg');
      var couponRow = document.getElementById('cart-applied-coupon-row');
      var couponCodeText = document.getElementById('cart-applied-coupon-code');

      if (couponRow && couponCodeText) {
        if (totals.couponCode) {
          couponRow.classList.remove('hidden');
          couponRow.classList.add('flex');
          couponCodeText.textContent = totals.couponCode + (totals.couponLabel ? ' (' + totals.couponLabel + ')' : '');
        } else {
          couponRow.classList.add('hidden');
          couponRow.classList.remove('flex');
        }
      }

      if (couponMsg) {
        if (totals.couponCode) {
          couponMsg.textContent = '';
        } else if (/applied|verifying/i.test(couponMsg.textContent)) {
          couponMsg.textContent = '';
        }
      }
    }

    // Coupon Apply Button
    var applyCouponBtn = document.getElementById('btn-apply-coupon');
    var couponInput = document.getElementById('checkout-coupon-input');
    if (applyCouponBtn && couponInput) {
      applyCouponBtn.addEventListener('click', function () {
        var code = couponInput.value.trim();
        if (!code) return;
        applyCouponBtn.disabled = true;
        var res = window.CartEngine.applyCoupon(code, function (cbRes) {
          applyCouponBtn.disabled = false;
          if (cbRes.success && couponInput) couponInput.value = '';
          var cMsg = document.getElementById('checkout-coupon-msg');
          if (cMsg) {
            cMsg.textContent = cbRes.success ? '' : cbRes.message;
            cMsg.className = cbRes.success ? 'text-xs text-green-600 font-bold mt-1' : 'text-xs text-red-600 font-bold mt-1';
          }
          if (window.showToast) window.showToast(cbRes.message);
          renderCart();
        });
        if (window.showToast && res && res.message) window.showToast(res.message);
        renderCart();
      });
    }

    // Coupon Remove Button
    var removeCouponBtn = document.getElementById('btn-remove-coupon');
    if (removeCouponBtn) {
      removeCouponBtn.addEventListener('click', function () {
        if (window.CartEngine && window.CartEngine.removeCoupon) {
          window.CartEngine.removeCoupon(function (res) {
            if (window.showToast) window.showToast(res.message);
            if (couponInput) couponInput.value = '';
            renderCart();
          });
        }
      });
    }

    renderCart();
    if (window.AppEvent) {
      window.AppEvent.on('cart:updated', renderCart);
      window.AppEvent.on('auth:changed', function () {
        if (couponInput) couponInput.value = '';
        var cMsg = document.getElementById('checkout-coupon-msg');
        if (cMsg) cMsg.textContent = '';
        renderCart();
      });
    }
  });

})();
