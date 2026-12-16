const orderModel = require('../models/orderModel');
const cartModel = require('../models/cartModel');
const userModel = require('../models/userModel');
const promoModel = require('../models/promoModel');

exports.checkout = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      shippingAddress,
      paymentMethod = 'GoPay',
      notes = '',
<<<<<<< Updated upstream
      promoCode = null,
      discountAmount = 0,
      redeemedPoints = 0
=======
      items: bodyItems,
      totalAmount: bodyTotal,
      promoCode,
      promoDiscount
>>>>>>> Stashed changes
    } = req.body;

    if (!shippingAddress || !String(shippingAddress).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Alamat pengiriman wajib diisi!'
      });
    }

<<<<<<< Updated upstream
    const cartItems = await cartModel.getCart(userId);
    if (!cartItems || cartItems.length === 0) {
=======
    const db = storage.read();
    if (!db.carts) db.carts = {};
    const userCart = db.carts[userId] || [];

    // BUGFIX: frontend React menyimpan keranjang di localStorage dan mengirim
    // `items` pada body request. Versi lama hanya membaca cart server-side
    // (db.json) sehingga checkout selalu gagal "keranjang kosong".
    let items = [];
    if (Array.isArray(bodyItems) && bodyItems.length > 0) {
      items = bodyItems.map(it => {
        const pid = it.productId || it.id;
        const p = db.products.find(x => x.id === pid);
        const price = Number(it.price !== undefined && it.price !== null ? it.price : (p ? p.price : 0)) || 0;
        const quantity = Math.max(1, parseInt(it.quantity, 10) || 1);
        return {
          id: pid,
          name: it.name || (p ? p.name : 'Produk'),
          price,
          quantity,
          icon: (p && p.icon) || it.icon || 'bag',
          image: (p && p.image) || it.image || null,
          itemTotal: price * quantity
        };
      });
    } else if (userCart.length > 0) {
      items = userCart.map(it => {
        const p = db.products.find(x => x.id === it.productId);
        return {
          id: p ? p.id : it.productId,
          name: p ? p.name : 'Produk',
          price: p ? p.price : 0,
          quantity: it.quantity,
          icon: p ? p.icon : 'bag',
          image: p ? p.image : null,
          itemTotal: (p ? p.price : 0) * it.quantity
        };
      });
    }

    if (items.length === 0) {
>>>>>>> Stashed changes
      return res.status(400).json({
        success: false,
        message: 'Keranjang belanja Anda masih kosong.'
      });
    }

<<<<<<< Updated upstream
    const items = cartItems.map(it => ({
      id: it.productId,
      name: it.name,
      price: it.price,
      quantity: it.quantity,
      icon: it.icon || 'bag',
      image: it.image || null,
      itemTotal: it.itemTotal
    }));

    const subtotal = items.reduce((sum, it) => sum + it.itemTotal, 0);
    const disc = Number(discountAmount || 0);

    // Ambil saldo poin user saat ini dari Supabase
    const currentUser = await userModel.findById(userId);
    const currentBalance = currentUser ? Number(currentUser.points || 0) : 0;

    // 1 Poin = Rp1. Maksimal poin yang bisa ditukar tidak melebihi sisa tagihan (subtotal - disc) dan saldo user
    const requestedPoints = Math.max(0, parseInt(redeemedPoints, 10) || 0);
    const billBeforePoints = Math.max(0, subtotal - disc);
    const pointsToUse = Math.min(requestedPoints, currentBalance, billBeforePoints);

    // Total bayar akhir setelah potongan voucher dan koin/poin
    const totalAmount = Math.max(0, billBeforePoints - pointsToUse);
    // Dapatkan poin baru dari nilai rupiah yang dibayarkan (1 Poin tiap Rp1.000)
=======
    const subtotal = items.reduce((sum, it) => sum + it.itemTotal, 0);

    // Terapkan potongan promo (validasi ulang di server, jangan percaya angka client)
    let discountAmount = 0;
    let appliedPromo = null;
    if (promoCode && String(promoCode).trim()) {
      const promoModel = require('../models/promoModel');
      const promo = await promoModel.findByCode(String(promoCode).trim());
      if (promo && promo.isActive) {
        const okQuota = !(promo.quota > 0 && promo.usedCount >= promo.quota);
        const okMin = subtotal >= (promo.minSpend || 0);
        if (okQuota && okMin) {
          discountAmount = promo.discountType === 'percent'
            ? Math.round(subtotal * (promo.discountValue / 100))
            : Math.min(subtotal, promo.discountValue);
          if (promo.maxDiscount) discountAmount = Math.min(discountAmount, promo.maxDiscount);
          appliedPromo = promo.code;
          await promoModel.incrementUsage(promo.code);
        }
      }
    }

    const clientTotal = Number(bodyTotal);
    // Total final: pakai perhitungan server, hormati angka client hanya bila konsisten
    const totalAmount = Math.max(0, subtotal - discountAmount);
    if (Number.isFinite(clientTotal) && Math.abs(clientTotal - totalAmount) > 1000) {
      console.warn(`⚠️ [Checkout] Mismatch total client (${clientTotal}) vs server (${totalAmount}) — memakai nilai server.`);
    }

>>>>>>> Stashed changes
    const earnedPoints = Math.floor(totalAmount / 1000);

    const newOrder = await orderModel.create({
      id: 'ORD-' + Date.now().toString(36).toUpperCase(),
      userId,
      items,
      shippingAddress: String(shippingAddress).trim(),
      paymentMethod,
      notes: String(notes || '').trim(),
      subtotal,
      promoCode: appliedPromo,
      discountAmount,
      totalAmount,
      subtotal,
      promoCode,
      discountAmount: disc,
      redeemedPoints: pointsToUse,
      earnedPoints,
      status: 'Sedang Diproses'
    });

<<<<<<< Updated upstream
    // 1. Kurangi poin jika ada penukaran poin saat checkout (1 Poin = Rp1)
    if (pointsToUse > 0) {
      await userModel.deductPoints(userId, pointsToUse);
=======
    try {
      await Order.create({
        id: newOrder.id,
        userId: newOrder.userId,
        items: newOrder.items,
        shippingAddress: newOrder.shippingAddress,
        paymentMethod: newOrder.paymentMethod,
        notes: newOrder.notes,
        subtotal: newOrder.subtotal,
        promoCode: newOrder.promoCode,
        discountAmount: newOrder.discountAmount,
        totalAmount: newOrder.totalAmount,
        earnedPoints: newOrder.earnedPoints,
        status: newOrder.status
      });
    } catch (e) {
      console.warn('Sequelize Order create warning:', e.message);
>>>>>>> Stashed changes
    }

    // 2. Tambahkan poin baru yang diperoleh dari transaksi belanja (1 Poin / Rp1.000)
    let finalUserPoints = currentBalance - pointsToUse;
    if (earnedPoints > 0) {
      finalUserPoints = await userModel.addPoints(userId, earnedPoints);
    } else {
      const updatedUser = await userModel.findById(userId);
      finalUserPoints = updatedUser ? Number(updatedUser.points || 0) : finalUserPoints;
    }

    // Jika pesanan memakai voucher promo, tandai 1 voucher terpakai
    if (promoCode) {
      await promoModel.useVoucher(userId, promoCode);
    }

    // Bersihkan keranjang belanja di database
    await cartModel.clearCart(userId);

    return res.status(201).json({
      success: true,
      message: 'Pesanan berhasil dibuat! Terima kasih telah berbelanja di 168 Parts Surabaya.',
      order: newOrder,
      redeemedPoints: pointsToUse,
      earnedPoints,
      userPoints: finalUserPoints
    });
  } catch (error) {
    console.error('Error checkout:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memproses checkout pesanan ke database.'
    });
  }
};

exports.getMyOrders = async (req, res) => {
  try {
    const userId = req.user.id;
    const orders = await orderModel.findByUserId(userId);
    return res.json({
      success: true,
      total: orders.length,
      data: orders
    });
  } catch (error) {
    console.error('Error getMyOrders:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil riwayat pesanan dari database.'
    });
  }
};

exports.getAllOrders = async (req, res) => {
  try {
    const orders = await orderModel.findAll();
    return res.json({
      success: true,
      total: orders.length,
      data: orders
    });
  } catch (error) {
    console.error('Error getAllOrders:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data seluruh pesanan dari database.'
    });
  }
};

exports.updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Status pesanan wajib disertakan.'
      });
    }

    const updated = await orderModel.updateStatus(id, status);
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan di database.'
      });
    }

    return res.json({
      success: true,
      message: 'Status pesanan berhasil diperbarui di database.',
      order: updated
    });
  } catch (error) {
    console.error('Error updateOrderStatus:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status pesanan.'
    });
  }
};

/* ---------------- CONTROLLER PENGEMBALIAN BARANG ---------------- */
exports.submitOrderReturn = async (req, res) => {
  try {
    const { id: orderId } = req.params;
    const userId = req.user ? req.user.id : null;
    const userName = req.user ? (req.user.name || req.user.username || 'Pelanggan') : 'Pelanggan';
    const { reason, video, photos } = req.body;

    // 1. Cek Pesanan
    const order = await orderModel.findById(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Pesanan dengan nomor ${orderId} tidak ditemukan.`
      });
    }

    // 2. Validasi Video (Wajib 1 Video, Maksimal 100 MB)
    if (!video || (!video.data && !video.name && !video.url)) {
      return res.status(400).json({
        success: false,
        message: 'Wajib mengunggah 1 video bukti unboxing / kerusakan barang!'
      });
    }

    const videoSizeBytes = Number(video.size || 0);
    const maxVideoBytes = 100 * 1024 * 1024; // 100 MB
    if (videoSizeBytes > maxVideoBytes) {
      return res.status(400).json({
        success: false,
        message: 'Ukuran video melebihi batas maksimal 100 MB. Mohon kompres atau pilih video dengan durasi lebih ringkas.'
      });
    }

    // 3. Validasi Foto (Maksimal 5 Foto, Wajib Minimal 2 Foto, Maks 5 MB per foto)
    const photoList = Array.isArray(photos) ? photos : [];
    if (photoList.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Wajib mengunggah minimal 2 foto bukti kondisi fisik / kerusakan produk!'
      });
    }

    if (photoList.length > 5) {
      return res.status(400).json({
        success: false,
        message: 'Jumlah foto maksimal adalah 5 foto.'
      });
    }

    const maxPhotoBytes = 5 * 1024 * 1024; // 5 MB
    for (let i = 0; i < photoList.length; i++) {
      const p = photoList[i];
      const pSize = Number(p.size || 0);
      if (pSize > maxPhotoBytes) {
        return res.status(400).json({
          success: false,
          message: `Foto ke-${i + 1} (${p.name || ''}) melebihi batas maksimal 5 MB.`
        });
      }
    }

    // 4. Validasi Alasan Pengembalian
    if (!reason || !reason.trim() || reason.trim().length < 5) {
      return res.status(400).json({
        success: false,
        message: 'Mohon tuliskan alasan pengembalian barang secara jelas (minimal 5 karakter).'
      });
    }

    // 5. Simpan ke database Supabase
    const returnRecord = await orderModel.createReturn({
      orderId,
      userId: userId || order.userId,
      userName,
      reason: reason.trim(),
      videoData: video,
      photosData: photoList
    });

    return res.status(201).json({
      success: true,
      message: 'Pengajuan pengembalian barang berhasil dikirim ke database! Tim Admin 168 Parts akan segera meninjau bukti Anda.',
      data: returnRecord
    });
  } catch (error) {
    console.error('Error submitOrderReturn:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengirim pengajuan pengembalian barang ke database.'
    });
  }
};

exports.getOrderReturn = async (req, res) => {
  try {
    const { id: orderId } = req.params;
    const returnRecord = await orderModel.findReturnByOrderId(orderId);
    return res.json({
      success: true,
      data: returnRecord
    });
  } catch (error) {
    console.error('Error getOrderReturn:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data pengembalian pesanan.'
    });
  }
};

exports.getAllReturns = async (req, res) => {
  try {
    const returns = await orderModel.findAllReturns();
    return res.json({
      success: true,
      total: returns.length,
      data: returns
    });
  } catch (error) {
    console.error('Error getAllReturns:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data seluruh pengembalian barang.'
    });
  }
};

exports.reviewReturn = async (req, res) => {
  try {
    const { returnId } = req.params;
    const { status, adminNotes = '' } = req.body;

    if (!status || !['Disetujui', 'Ditolak', 'Menunggu Review Admin'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status review pengembalian harus "Disetujui" atau "Ditolak".'
      });
    }

    const updated = await orderModel.updateReturnReview(returnId, status, adminNotes);
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Data pengajuan pengembalian tidak ditemukan.'
      });
    }

    return res.json({
      success: true,
      message: `Pengajuan pengembalian berhasil di-${status.toLowerCase()}!`,
      data: updated
    });
  } catch (error) {
    console.error('Error reviewReturn:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status review pengembalian barang.'
    });
  }
};
