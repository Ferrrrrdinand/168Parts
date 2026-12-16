'use strict';
const { seedProducts } = require('../../data/seedProducts');

module.exports = {
  async up(queryInterface, Sequelize) {
    const now = new Date();
    if (seedProducts && seedProducts.length > 0) {
      const prodsToInsert = seedProducts.map(p => ({
        id: p.id,
        name: p.name,
        slug: p.slug || p.id,
        category: p.category || 'Sparepart HP',
        price: p.price || 0,
        original_price: p.original_price || null,
        discount_percent: p.discount_percent || 0,
        rating: p.rating || 5.0,
<<<<<<< Updated upstream
        sold_count: p.sold_count || 0,
        stock: p.stock || 25,
        location: p.location || 'Kota Surabaya',
        shop_name: p.shop_name || '168 Parts Surabaya',
        shop_type: p.shop_type || 'Star+',
        icon: p.icon || 'phone',
        image: p.image || 'images/product-placeholder.svg',
        bg_pattern: p.bg_pattern || '#f8fafc',
        is_flash_sale: p.is_flash_sale ? true : false,
        flash_sale_sold: p.flash_sale_sold || 0,
=======
        sold_count: p.soldCount || 0,
        stock: p.stock || 10,
        location: p.location || 'Indonesia',
        shop_name: p.shopName || 'Pasarin Store',
        shop_type: p.shopType || 'Star',
        icon: p.icon || 'bag',
        image: p.image || null,
        bg_pattern: p.bgPattern || '#f8fafc',
        is_flash_sale: Boolean(p.isFlashSale), // boolean agar kompatibel dgn kolom BOOLEAN di Postgres/Supabase
        flash_sale_sold: p.flashSaleSold || 0,
>>>>>>> Stashed changes
        description: p.description || '',
        created_at: now,
        updated_at: now
      }));
      await queryInterface.bulkInsert('products', prodsToInsert, { ignoreDuplicates: true });
    }
<<<<<<< Updated upstream
=======

    // 3. Seed Promos
    if (data.promos && data.promos.length > 0) {
      const promosToInsert = data.promos.map(pr => ({
        code: pr.code,
        title: pr.title,
        description: pr.description || '',
        discount_type: pr.discount_type || pr.discountType || 'diskon',
        discount_value: pr.discount_value !== undefined ? pr.discount_value : (pr.discountValue || 0),
        min_spend: pr.min_spend !== undefined ? pr.min_spend : (pr.minSpend || 0),
        max_discount: pr.max_discount !== undefined ? pr.max_discount : (pr.maxDiscount || null),
        quota: pr.quota || 100,
        used_count: pr.used_count || pr.usedCount || 0,
        category: pr.category || 'diskon',
        is_active: pr.is_active !== undefined ? Boolean(pr.is_active) : (pr.isActive !== undefined ? Boolean(pr.isActive) : true), // boolean utk Postgres/Supabase
        created_at: now,
        updated_at: now
      }));
      await queryInterface.bulkInsert('promos', promosToInsert, { ignoreDuplicates: true });
    }

    // 4. Seed Banners
    if (data.banners) {
      await queryInterface.bulkInsert('banners', [{
        id: 'main_banner',
        config_json: JSON.stringify(data.banners),
        created_at: now,
        updated_at: now
      }], { ignoreDuplicates: true });
    }

    // 5. Seed Orders
    if (data.orders && data.orders.length > 0) {
      const ordersToInsert = data.orders.map(o => ({
        id: o.id,
        user_id: o.userId || o.user_id,
        items: typeof o.items === 'string' ? o.items : JSON.stringify(o.items || []),
        shipping_address: typeof o.shippingAddress === 'string' ? o.shippingAddress : JSON.stringify(o.shippingAddress || ''),
        payment_method: o.paymentMethod || o.payment_method || 'COD',
        notes: o.notes || null,
        total_amount: o.totalAmount || o.total_amount || 0,
        status: o.status || 'Sedang Diproses',
        created_at: o.createdAt ? new Date(o.createdAt) : now,
        updated_at: now
      }));
      await queryInterface.bulkInsert('orders', ordersToInsert, { ignoreDuplicates: true });
    }
>>>>>>> Stashed changes
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('products', null, {});
  }
};
