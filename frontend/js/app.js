/* =========================================================
   168 Parts Surabaya - Main Application Controller
   Modern, Vibrant, High-Resolution Product Showcase
   ========================================================= */

window.showToast = function (message, type = 'info') {
  let toastContainer = document.getElementById('pasarin-toast-container');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'pasarin-toast-container';
    toastContainer.className = 'toast-container';
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement('div');
  toast.className = `toast-item toast-${type}`;
  const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : type === 'warning' ? '⚠' : 'ℹ';
  toast.innerHTML = `<span class="toast-icon">${icon}</span><span class="toast-msg">${message}</span>`;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
};

const PasarinApp = {
  products: [],
  filteredProducts: [],
  categories: [],
  activeCategory: 'Semua',
  activeSort: 'relevance',
  searchQuery: '',
  priceRange: { min: null, max: null },
  selectedRating: null,
  selectedLocation: null,
  notifications: [],
  unreadNotificationsCount: 0,
  activeNotificationFilter: 'all',

  // Palet tema warna kategori 168 Parts
  categoryThemes: {
    "LCD & Layar": { bg: "#e0f2fe", color: "#0284c7" },
    "Baterai HP": { bg: "#dcfce7", color: "#16a34a" },
    "IC & Chipset": { bg: "#fef3c7", color: "#d97706" },
    "Alat Servis & Blower": { bg: "#fee2e2", color: "#dc2626" },
    "Solder & Timah": { bg: "#ffedd5", color: "#ea580c" },
    "Lem & Perekat": { bg: "#f3e8ff", color: "#9333ea" },
    "Backdoor & Kaca": { bg: "#e0e7ff", color: "#4f46e5" },
    "Alat Ukur & Tester": { bg: "#cffafe", color: "#0891b2" },
    "Pinset & Pembuka": { bg: "#ccfbf1", color: "#0d9488" },
    "Sparepart Fleksibel": { bg: "#fce7f3", color: "#db2777" }
  },

  async init() {
    // Garansi keselamatan: loader belanja wajib tertutup maksimal 1.5 detik
    setTimeout(() => {
      this.hideShoppingLoader();
    }, 1500);

    try {
      this.initTimer();
      this.bindGlobalEvents();
      if (window.PasarinSearchHistory) window.PasarinSearchHistory.init();
      await this.loadInitialData();
      this.initPromoSystem();
      await this.loadBanners();
      this.fetchNotifications();
      setInterval(() => this.fetchNotifications(), 25000);
      this.route();
      window.addEventListener('hashchange', () => this.route());
    } catch (e) {
      console.warn('Init error, gracefully showing interface:', e);
    } finally {
      this.hideShoppingLoader();
    }
  },

  hideShoppingLoader() {
    if (typeof window.dismissShoppingLoader === 'function') {
      window.dismissShoppingLoader();
    } else {
      const loader = document.getElementById('shopping-loader');
      if (loader && !loader.classList.contains('fade-out')) {
        loader.classList.add('fade-out');
        setTimeout(() => {
          if (loader && loader.parentNode) loader.parentNode.removeChild(loader);
        }, 500);
      }
    }
  },

  formatRupiah(num) {
    return 'Rp' + Number(num || 0).toLocaleString('id-ID');
  },

  formatSoldCount(count) {
    const n = Number(count) || 0;
    const isEn = window.PasarinI18n && window.PasarinI18n.currentLang === 'en';
    if (n <= 0) {
      return isEn ? 'Ready Stock' : 'Stok Ready';
    }
    if (n >= 1000) {
      const k = (n / 1000).toFixed(1).replace('.0', '').replace('.', isEn ? '.' : ',');
      return isEn ? `${k}k+ sold` : `${k}rb+ terjual`;
    }
    return isEn ? `${n} sold/mo` : `${n} terjual/bln`;
  },

  renderIcon(name, cls = 'i') {
    if (window.PasarinIcons) {
      return window.PasarinIcons.get(name, cls);
    }
    return '';
  },

  renderProductFallback(imgEl) {
    if (!imgEl) return;
    imgEl.src = 'images/product-placeholder.svg';
  },

  renderProductMedia(p, fallbackCls = 'i lg') {
    if (p && p.image) {
      const prodName = p.name ? p.name.replace(/"/g, '&quot;') : 'Produk 168 Parts';
      return `<img src="${p.image}" alt="${prodName}" class="prod-real-img" loading="lazy" onerror="this.onerror=null; this.src='images/product-placeholder.svg';">`;
    }
    return `
      <div class="no-img-placeholder">
        <svg class="no-img-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
          <circle cx="12" cy="13" r="4"></circle>
          <line x1="1" y1="1" x2="23" y2="23"></line>
        </svg>
        <span class="no-img-text">Foto Belum Tersedia</span>
      </div>
    `;
  },

  async loadInitialData() {
    const [prodRes, catRes, flashRes, promoRes] = await Promise.all([
      PasarinAPI.getProducts(),
      PasarinAPI.getCategories(),
      PasarinAPI.getFlashSale(),
      PasarinAPI.getPromos()
    ]);

    if (prodRes && prodRes.success && prodRes.data && prodRes.data.length > 0) {
      this.products = prodRes.data.filter(p => Boolean(p.image));
    } else {
      this.products = this.getFallbackProducts();
    }

    if (catRes && catRes.success && catRes.data && catRes.data.length > 0) {
      this.categories = catRes.data;
    } else {
      this.categories = this.getFallbackCategories();
    }

    if (promoRes && promoRes.success && promoRes.data && promoRes.data.length > 0) {
      this.promos = promoRes.data.map(p => {
        const remaining = p.remainingQuota !== undefined ? Number(p.remainingQuota) : Math.max(0, (p.quota || 100) - (p.usedCount || 0));
        const userClaims = Number(p.userClaimCount || 0);
        return {
          code: p.code,
          category: p.category || 'diskon',
          title: p.title,
          desc: p.description || p.title,
          valText: p.discountType === 'percent' ? `${p.discountValue}% OFF` : `Rp${Math.round(p.discountValue / 1000)}RB`,
          typeText: p.discountType === 'percent' ? `Diskon ${p.discountValue}%` : 'Potongan Langsung',
          icon: p.category === 'ongkir' ? '🚚' : (p.category === 'cashback' ? '💰' : (p.category === 'lokal' ? '🏬' : '🎁')),
          minSpend: p.minSpend > 0 ? `Min. Belanja Rp${p.minSpend.toLocaleString('id-ID')}` : 'Min. Belanja Rp0',
          validUntil: 'Berlaku s.d akhir bulan',
          quota: `Sisa ${remaining} voucher`,
          remainingQuota: remaining,
          userClaimCount: userClaims,
          userAvailableCount: Number(p.userAvailableCount || 0),
          maxClaimPerUser: Number(p.maxClaimPerUser || 3),
          isSoldOut: Boolean(p.isSoldOut || remaining <= 0),
          isMaxClaimed: Boolean(p.isMaxClaimed || userClaims >= 3),
          canClaim: Boolean(p.canClaim !== undefined ? p.canClaim : (remaining > 0 && userClaims < 3))
        };
      });
      this.renderPromoTickets();
      this.updatePromoBadgeCount();
    }

    this.renderHomeQuickNav();
    this.renderHomeCategories();
    this.renderFlashSale(flashRes && flashRes.data && flashRes.data.length > 0 ? flashRes.data : this.products.filter(p => p.isFlashSale));
    this.renderHomeGrid();
  },

  getFallbackCategories() {
    return [
      { id: 'lcd', name: 'LCD & Layar', icon: 'phone', image: 'images/categories/cat-lcd.svg' },
      { id: 'baterai', name: 'Baterai HP', icon: 'battery', image: 'images/categories/cat-baterai.svg' },
      { id: 'ic', name: 'IC & Chipset', icon: 'cpu', image: 'images/categories/cat-ic.svg' },
      { id: 'tools', name: 'Alat Servis & Blower', icon: 'tool', image: 'images/categories/cat-tools.svg' },
      { id: 'solder', name: 'Solder & Timah', icon: 'flame', image: 'images/categories/cat-solder.svg' },
      { id: 'lem', name: 'Lem & Perekat', icon: 'bottle', image: 'images/categories/cat-lem.svg' },
      { id: 'backdoor', name: 'Backdoor & Kaca', icon: 'shield', image: 'images/categories/cat-backdoor.svg' },
      { id: 'tester', name: 'Alat Ukur & Tester', icon: 'gauge', image: 'images/categories/cat-tester.svg' },
      { id: 'pinset', name: 'Pinset & Pembuka', icon: 'scissors', image: 'images/categories/cat-pinset.svg' },
      { id: 'fleksibel', name: 'Sparepart Fleksibel', icon: 'zap', image: 'images/categories/cat-sparepart.svg' }
    ];
  },

  getFallbackProducts() {
    return [
  // --- KATEGORI 1: LCD & Layar ---
  {
    id: '168-lcd-ip11',
    name: 'LCD Touchscreen iPhone 11 Incell True Tone Grade A+ Fullset',
    category: 'LCD & Layar',
    price: 245000,
    originalPrice: 350000,
    discountPercent: 30,
    rating: 4.9,
    soldCount: 1420,
    stock: 45,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 38,
    image: 'images/white-product.svg',
    description: 'LCD Touchscreen iPhone 11 kualitas Incell High Quality. Support True Tone (bisa dipindah via programmer JC V1SE), sensitivitas sentuhan 100% responsif, kontras warna mendekati original bawaan. Garansi tes 7 hari sebelum dipasang lem.',
    specs: ['Kompatibilitas: Apple iPhone 11 (6.1 inch)', 'Tipe Layar: Incell HD Multi-Touch', 'Fitur: Support True Tone Transfer & 3D Touch', 'Garansi: Garansi Tes 7 Hari (Segel Utuh)']
  },
  {
    id: '168-lcd-ipx',
    name: 'LCD iPhone X / XS OLED Hard GX Original Touchscreen Fullset',
    category: 'LCD & Layar',
    price: 365000,
    originalPrice: 480000,
    discountPercent: 24,
    rating: 4.8,
    soldCount: 980,
    stock: 30,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'LCD OLED GX iPhone X / XS. Warna pekat OLED, bezel tipis presisi, hemat daya baterai. Pilihan terbaik teknisi HP untuk pergantian layar pecah.',
    specs: ['Tipe: Hard OLED GX Display', 'Ukuran: 5.8 inch Super Retina', 'Support: True Tone & Face ID Aktif', 'Garansi: Garansi Tes 7 Hari']
  },
  {
    id: '168-lcd-ip12',
    name: 'LCD iPhone 12 / 12 Pro OLED JK Incell Assembly Replacement',
    category: 'LCD & Layar',
    price: 520000,
    originalPrice: 650000,
    discountPercent: 20,
    rating: 4.9,
    soldCount: 640,
    stock: 25,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 21,
    image: 'images/white-product.svg',
    description: 'LCD iPhone 12 dan 12 Pro JK OLED. Presisi sudut frame dan konektor soket 100% pas. Layar tajam dan respons multi sentuh sangat stabil.',
    specs: ['Kompatibel: iPhone 12 / 12 Pro (6.1 inch)', 'Resolusi: 2532 x 1170 pixels', 'Garansi: Garansi Tes 7 Hari']
  },
  {
    id: '168-lcd-a50',
    name: 'LCD Touchscreen Samsung Galaxy A50 A505 OLED 2 / Incell',
    category: 'LCD & Layar',
    price: 185000,
    originalPrice: 240000,
    discountPercent: 23,
    rating: 4.8,
    soldCount: 1850,
    stock: 60,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 52,
    image: 'images/white-product.svg',
    description: 'LCD Samsung A50 (A505F / A505G). Kualitas kontras bagus, pengaturan kecerahan (brightness) berfungsi normal. Sudah satu set touchscreen.',
    specs: ['Model: Samsung Galaxy A50 SM-A505F', 'Tipe: Incell Display With Touch', 'Kecerahan: Adjustable Brightness', 'Garansi: Garansi Tes 7 Hari']
  },
  {
    id: '168-lcd-a51',
    name: 'LCD Samsung Galaxy A51 A515 Incell OLED 2 Kontras Mantap',
    category: 'LCD & Layar',
    price: 195000,
    originalPrice: 260000,
    discountPercent: 25,
    rating: 4.8,
    soldCount: 1220,
    stock: 40,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Layar LCD Samsung A51 A515F fullset touchscreen. Presisi lubang kamera tengah (punch hole), bezel tipis rapi.',
    specs: ['Model: Samsung Galaxy A51 (SM-A515)', 'Layar: 6.5 inch FHD+', 'Garansi: Garansi Tes 7 Hari']
  },
  {
    id: '168-lcd-rn8',
    name: 'LCD Touchscreen Xiaomi Redmi Note 8 Original OEM Fullset',
    category: 'LCD & Layar',
    price: 145000,
    originalPrice: 195000,
    discountPercent: 26,
    rating: 4.9,
    soldCount: 2340,
    stock: 75,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 67,
    image: 'images/white-product.svg',
    description: 'LCD Xiaomi Redmi Note 8 kualitas OEM. Warna jernih tajam, respon sentuhan lancar tanpa ghost touch. Sangat diminati teknisi servis.',
    specs: ['Model: Redmi Note 8 (M1908C3JH)', 'Resolusi: Full HD 1080 x 2340', 'Garansi: Garansi Tes 7 Hari']
  },
  {
    id: '168-lcd-rn9',
    name: 'LCD Touchscreen Xiaomi Redmi Note 9 Incell Crown / Diamond',
    category: 'LCD & Layar',
    price: 155000,
    originalPrice: 210000,
    discountPercent: 26,
    rating: 4.8,
    soldCount: 1530,
    stock: 50,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'LCD Fullset Redmi Note 9. Presisi lubang kamera depan samping, flexibel tebal tidak mudah sobek saat pemasangan.',
    specs: ['Model: Redmi Note 9', 'Ukuran: 6.53 inch IPS LCD', 'Garansi: Garansi Tes 7 Hari']
  },
  {
    id: '168-lcd-a3s',
    name: 'LCD Touchscreen Oppo A3s / Realme C1 / A5 Fullset Original OEM',
    category: 'LCD & Layar',
    price: 125000,
    originalPrice: 175000,
    discountPercent: 28,
    rating: 4.8,
    soldCount: 2900,
    stock: 90,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 85,
    image: 'images/white-product.svg',
    description: 'LCD Oppo A3s / A5 / Realme C1. Produk terlaris di Shopee 168part. Kaca tebal anti gores, frame presisi.',
    specs: ['Kompatibel: Oppo A3s (CPH1803, CPH1853), Realme C1', 'Ukuran: 6.2 inch notch display', 'Garansi: Garansi Tes 7 Hari']
  },
  {
    id: '168-lcd-y12',
    name: 'LCD Touchscreen Vivo Y12 / Y15 / Y17 Fullset Presisi Tinggi',
    category: 'LCD & Layar',
    price: 130000,
    originalPrice: 180000,
    discountPercent: 27,
    rating: 4.9,
    soldCount: 2100,
    stock: 80,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Layar LCD Vivo Y12 / Y15 / Y17 / Y11 / Y3. Kualitas OEM Diamond/Crown, kontras warna tajam dan sentuhan responsif.',
    specs: ['Kompatibel: Vivo Y12, Y15, Y17, Y11 2019', 'Layar: Halo FullView Display', 'Garansi: Garansi Tes 7 Hari']
  },

  // --- KATEGORI 2: Baterai HP ---
  {
    id: '168-bat-ip11',
    name: 'Baterai iPhone 11 Battery Original Foxconn 3110mAh Zero Cycle',
    category: 'Baterai HP',
    price: 145000,
    originalPrice: 200000,
    discountPercent: 27,
    rating: 4.9,
    soldCount: 1650,
    stock: 55,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 49,
    image: 'images/white-product.svg',
    description: 'Baterai iPhone 11 kapasitas 3110mAh Original Foxconn OEM. Kondisi baru 0 cycle count, cell baterai padat anti kembung, daya tahan awet seharian.',
    specs: ['Kapasitas: 3110 mAh', 'Tegangan: 3.83V Li-ion Polymer', 'Kondisi: 100% Health 0 Cycle', 'Garansi: 1 Bulan Tukar Baru']
  },
  {
    id: '168-bat-ipx',
    name: 'Baterai iPhone X Battery Foxconn 2716mAh High Capacity',
    category: 'Baterai HP',
    price: 125000,
    originalPrice: 170000,
    discountPercent: 26,
    rating: 4.8,
    soldCount: 1120,
    stock: 40,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Baterai cadangan iPhone X kapasitas standar original 2716mAh. Dilengkapi IC proteksi ganda mencegah overheat dan overcharge.',
    specs: ['Kapasitas: 2716 mAh', 'Model: APN 616-00351', 'Garansi: 1 Bulan']
  },
  {
    id: '168-bat-bn53',
    name: 'Baterai Xiaomi Redmi Note 9 Pro / Poco X3 BN53 Original 5020mAh',
    category: 'Baterai HP',
    price: 85000,
    originalPrice: 120000,
    discountPercent: 29,
    rating: 4.9,
    soldCount: 2200,
    stock: 85,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 78,
    image: 'images/white-product.svg',
    description: 'Baterai Xiaomi BN53 untuk Redmi Note 9 Pro dan Note 9S. Kapasitas murni 5020 mAh mendukung Fast Charging 33W.',
    specs: ['Kode Baterai: BN53', 'Kapasitas: 5020 mAh', 'Support: Fast Charging 30W/33W', 'Garansi: 1 Bulan']
  },
  {
    id: '168-bat-eb-a50',
    name: 'Baterai Samsung Galaxy A50 / A30s EB-BA505ABU Original 4000mAh',
    category: 'Baterai HP',
    price: 78000,
    originalPrice: 110000,
    discountPercent: 29,
    rating: 4.8,
    soldCount: 1980,
    stock: 70,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Baterai Samsung Galaxy A50, A30, A30s, A20. Kapasitas 4000mAh original equipment manufacturer. Awet dan stabil.',
    specs: ['Kode: EB-BA505ABU', 'Kapasitas: 4000 mAh', 'Tegangan: 3.85V', 'Garansi: 1 Bulan']
  },
  {
    id: '168-bat-blp673',
    name: 'Baterai Oppo A3s / Realme C1 BLP673 Original 4230mAh',
    category: 'Baterai HP',
    price: 68000,
    originalPrice: 95000,
    discountPercent: 28,
    rating: 4.9,
    soldCount: 3100,
    stock: 95,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 90,
    image: 'images/white-product.svg',
    description: 'Baterai Oppo A3s BLP673. Paling laris untuk servis pergantian baterai drop atau kembung. Daya simpan stabil.',
    specs: ['Kode: BLP673', 'Kapasitas: 4230 mAh', 'Garansi: 1 Bulan']
  },
  {
    id: '168-bat-bk3',
    name: 'Baterai Vivo Y12 / Y15 / Y17 B-K3 Original 5000mAh Jumbo',
    category: 'Baterai HP',
    price: 75000,
    originalPrice: 105000,
    discountPercent: 28,
    rating: 4.8,
    soldCount: 1870,
    stock: 65,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Baterai Vivo B-K3 kapasitas jumbo 5000mAh. Untuk Vivo Y12, Y15, Y17. Plug and play presisi tanpa modifikasi soket.',
    specs: ['Kode: B-K3', 'Kapasitas: 5000 mAh', 'Garansi: 1 Bulan']
  },

  // --- KATEGORI 3: IC & Chipset ---
  {
    id: '168-ic-wtr2965',
    name: 'IC WTR2965 Sinyal RF Transceiver Original Qualcomm Baru',
    category: 'IC & Chipset',
    price: 42000,
    originalPrice: 60000,
    discountPercent: 30,
    rating: 4.9,
    soldCount: 1780,
    stock: 120,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 110,
    image: 'images/white-product.svg',
    description: 'IC WTR2965 solusi utama masalah sinyal bulat (no service), searching, atau no baseband pada Xiaomi Redmi Note 5, Note 7, Oppo A3s, Vivo Y91, Samsung.',
    specs: ['Tipe: RF Intermediate Frequency Transceiver', 'Pabrikan: Qualcomm Asli', 'Kondisi: 100% Baru Kaki Bola Timah Rapi', 'Garansi: Non-garansi pasang solder']
  },
  {
    id: '168-ic-pm8953',
    name: 'IC Power PM8953 0VV Qualcomm Original Xiaomi / Oppo / Vivo',
    category: 'IC & Chipset',
    price: 48000,
    originalPrice: 70000,
    discountPercent: 31,
    rating: 4.8,
    soldCount: 1450,
    stock: 90,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'IC Power Management PM8953. Digunakan untuk mengatasi HP mati total (matot), konsumsi arus boros, short vph pwr.',
    specs: ['Model: PM8953 (0VV)', 'Fungsi: Power Management IC', 'Kondisi: Baru (Lead-Free BGA)']
  },
  {
    id: '168-ic-smb1351',
    name: 'IC Charger SMB1351 Qualcomm Quick Charge IC Original',
    category: 'IC & Chipset',
    price: 35000,
    originalPrice: 50000,
    discountPercent: 30,
    rating: 4.9,
    soldCount: 920,
    stock: 80,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'IC Cas / Charger SMB1351. Solusi HP tidak bisa dicas, suhu baterai terlalu tinggi/rendah, fake charging.',
    specs: ['Model: SMB1351', 'Fungsi: Battery Charging Controller IC', 'Kondisi: Baru']
  },
  {
    id: '168-ic-wcd9335',
    name: 'IC Audio Codec WCD9335 Qualcomm Audio Chipset Original',
    category: 'IC & Chipset',
    price: 55000,
    originalPrice: 75000,
    discountPercent: 26,
    rating: 4.8,
    soldCount: 540,
    stock: 50,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'IC Audio WCD9335 untuk memperbaiki masalah speaker mati, mic tidak berfungsi, nada dering hening pada HP chipset Snapdragon.',
    specs: ['Model: WCD9335', 'Fungsi: Hi-Fi Audio Codec', 'Kondisi: Baru']
  },

  // --- KATEGORI 4: Alat Servis & Blower ---
  {
    id: '168-blower-857dw',
    name: 'Blower Uap Panas Quick 857DW+ Original Digital Lead Free Rework',
    category: 'Alat Servis & Blower',
    price: 875000,
    originalPrice: 1150000,
    discountPercent: 24,
    rating: 5.0,
    soldCount: 430,
    stock: 18,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 16,
    image: 'images/white-product.svg',
    description: 'Blower Quick 857DW+ merupakan standar emas teknisi HP profesional. Aliran angin spiral helikopter lembut, suhu stabil akurat, elemen pemanas awet.',
    specs: ['Konsumsi Daya: 580 Watt', 'Rentang Suhu: 100°C - 450°C', 'Tipe Angin: Pompa Udara Diafragma Spiral', 'Garansi: Garansi Toko 1 Bulan']
  },
  {
    id: '168-solder-wemon',
    name: 'Solder Station WEMON 936A ESD Safe Ceramic Fast Heating 60W',
    category: 'Alat Servis & Blower',
    price: 185000,
    originalPrice: 250000,
    discountPercent: 26,
    rating: 4.9,
    soldCount: 890,
    stock: 35,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Solder station WEMON 936A anti-statis ESD Safe. Panas super cepat, mata solder runcing presisi untuk jumper komponen mikro HP.',
    specs: ['Daya: 60 Watt', 'Rentang Suhu: 200°C - 480°C', 'Elemen: Keramik A1321 Awet', 'Fitur: ESD Safe']
  },
  {
    id: '168-multi-dt17n',
    name: 'Multimeter Digital Sunshine DT-17N True RMS Auto Range Teknisi',
    category: 'Alat Servis & Blower',
    price: 265000,
    originalPrice: 350000,
    discountPercent: 24,
    rating: 4.9,
    soldCount: 670,
    stock: 28,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 25,
    image: 'images/white-product.svg',
    description: 'Sunshine DT-17N Multimeter digital otomatis terbaik untuk teknisi HP. Ukur buzzer short sangat responsif tanpa delay, ukur tegangan DC volt & diode presisi.',
    specs: ['Tipe: True RMS Auto Range Multitester', 'Display: 6000 Counts Backlight LCD', 'Fungsi: Volt, Hambatan, Kapasitor, Diode, Buzzer Cepat', 'Bonus: Jarum Probe Tajam + Baterai']
  },
  {
    id: '168-cpb-separator',
    name: 'Pemanas Pembuka Layar LCD CPB 998 Heating Pad Silicone Mat',
    category: 'Alat Servis & Blower',
    price: 215000,
    originalPrice: 280000,
    discountPercent: 23,
    rating: 4.8,
    soldCount: 510,
    stock: 22,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Matras pemanas CPB 998 untuk melunakkan lem LCD dan touchscreen HP atau iPad/tablet tanpa merusak frame atau polarizer.',
    specs: ['Ukuran: 30 x 17 cm (Bisa untuk iPad mini)', 'Suhu: 30°C - 120°C Digital Control', 'Bahan: Silikon Tahan Panas Fleksibel']
  },

  // --- KATEGORI 5: Solder & Timah ---
  {
    id: '168-flux-2uul',
    name: 'Cairan Flux Solder MR.FLUX 01 2UUL High Grade No-Clean 10cc',
    category: 'Solder & Timah',
    price: 66000,
    originalPrice: 85000,
    discountPercent: 22,
    rating: 5.0,
    soldCount: 1650,
    stock: 80,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Pasta flux premium 2UUL Mr.Flux 01. Bebas asap pekat, daya lekat timah sempurna, no-clean (tidak meninggalkan kerak gosong di papan PCB).',
    specs: ['Isi: 10cc Spuit Jarum', 'Karakter: Bening Halus No-Clean', 'Kegunaan: BGA Reballing & Komponen Mikro']
  },
  {
    id: '168-timah-xg50',
    name: 'Timah Pasta Solder Mechanic XG-50 Sn63/Pb37 35g Original',
    category: 'Solder & Timah',
    price: 38000,
    originalPrice: 55000,
    discountPercent: 30,
    rating: 4.9,
    soldCount: 2800,
    stock: 110,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 98,
    image: 'images/white-product.svg',
    description: 'Timah pasta Mechanic XG-50 titik leleh 183°C. Sangat disukai teknisi untuk cetak kaki IC BGA CPU EMMC dan soket baterai.',
    specs: ['Kandungan: Sn63% Pb37%', 'Titik Leleh: 183°C', 'Berat Bersih: 35 gram', 'Kualitas: Halus tidak berpasir']
  },
  {
    id: '168-timah-gulung',
    name: 'Timah Gulung Mechanic HX-T100 0.3mm Rosin Core Super Halus',
    category: 'Solder & Timah',
    price: 32000,
    originalPrice: 45000,
    discountPercent: 28,
    rating: 4.8,
    soldCount: 1950,
    stock: 75,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Kawat timah solder super halus diameter 0.3mm khusus untuk jumper jalur HP putus, pasang konektor LCD, dan jumper IC.',
    specs: ['Diameter: 0.3 mm', 'Fluks: 2.0% Rosin Core Aktif', 'Hasil Solderan: Mengkilap dan kuat']
  },
  {
    id: '168-gootwick',
    name: 'Pita Pembersih Timah Gootwick Original CP-2015 Japan 2.0mm',
    category: 'Solder & Timah',
    price: 24000,
    originalPrice: 35000,
    discountPercent: 31,
    rating: 4.9,
    soldCount: 3200,
    stock: 130,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 120,
    image: 'images/white-product.svg',
    description: 'Gootwick CP-2015 asli Jepang. Menyerap sisa timah di papan motherboard HP dengan bersih tanpa merusak jalur tembaga pad.',
    specs: ['Lebar Pita: 2.0 mm', 'Panjang: 1.5 meter', 'Origin: Made in Japan Asli']
  },

  // --- KATEGORI 6: Lem & Perekat ---
  {
    id: '168-lem-i9',
    name: 'Lem LCD LANRUI I9 Black High Adhesive Glue 50ml Kuat Elastis',
    category: 'Lem & Perekat',
    price: 22000,
    originalPrice: 32000,
    discountPercent: 31,
    rating: 4.9,
    soldCount: 4500,
    stock: 160,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 155,
    image: 'images/white-product.svg',
    description: 'Lem LANRUI I9 warna hitam pekat 50ml. Lem andalan teknisi HP Surabaya. Kering elastis, anti bocor cahaya backlight LCD, daya rekat kuat tahan lama.',
    specs: ['Warna: Hitam Pekat (Black)', 'Isi: 50 ml', 'Waktu Kering: 15 - 30 menit (Solid 24 Jam)', 'Nozzle: Jarum Presisi Anti Mampet']
  },
  {
    id: '168-lem-t7000',
    name: 'Lem LCD Touchscreen Zhanlida T7000 Hitam 50ml Multi Purpose',
    category: 'Lem & Perekat',
    price: 18000,
    originalPrice: 28000,
    discountPercent: 35,
    rating: 4.8,
    soldCount: 3800,
    stock: 140,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Lem T-7000 Zhanlida hitam 50ml. Cocok untuk lem backdoor kaca, frame LCD, dan touch screen handphone.',
    specs: ['Warna: Hitam', 'Isi: 50 ml', 'Fitur: Waterproof & Shockproof']
  },
  {
    id: '168-lem-b7000',
    name: 'Lem B7000 Bening Transparan 50ml Lem Kaca Touchscreen',
    category: 'Lem & Perekat',
    price: 17000,
    originalPrice: 26000,
    discountPercent: 34,
    rating: 4.8,
    soldCount: 2900,
    stock: 120,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Lem B-7000 bening transparan. Sangat cocok untuk pemasangan LCD putih atau kaca kamera agar tidak meninggalkan noda warna.',
    specs: ['Warna: Bening / Transparan', 'Isi: 50 ml', 'Kelebihan: Tidak merusak cat housing']
  },
  {
    id: '168-falcon-530',
    name: 'Cairan Pembersih Kontak Falcon 530 Electronic Cleaner 550ml',
    category: 'Lem & Perekat',
    price: 36000,
    originalPrice: 50000,
    discountPercent: 28,
    rating: 4.9,
    soldCount: 2600,
    stock: 90,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 82,
    image: 'images/white-product.svg',
    description: 'Falcon 530 spray pembersih PCB mesin HP, soket cas, dan kotoran debu. Cepat mengering tanpa meninggalkan residu basah.',
    specs: ['Isi: 550 ml Botol Kaleng Semprot', 'Sifat: Cepat Menguap Non-Konduktif', 'Aman untuk komponen elektronik sensitif']
  },

  // --- KATEGORI 7: Backdoor & Kaca ---
  {
    id: '168-bd-ip11',
    name: 'Kaca Belakang Backdoor iPhone 11 Big Hole Full Glass Replacement',
    category: 'Backdoor & Kaca',
    price: 32000,
    originalPrice: 50000,
    discountPercent: 36,
    rating: 4.9,
    soldCount: 1420,
    stock: 65,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 58,
    image: 'images/white-product.svg',
    description: 'Kaca tutup belakang iPhone 11 model Big Hole (lubang kamera besar). Pemasangan mudah tidak perlu bongkar lensa kamera ataupun mesin.',
    specs: ['Tipe: Big Hole (Lubang Kamera Besar)', 'Bahan: Kaca Tempered Asli Berlogo', 'Pilihan Warna: Hitam, Putih, Merah, Ungu, Hijau, Kuning']
  },
  {
    id: '168-bd-ip12',
    name: 'Kaca Belakang Backdoor iPhone 12 / 12 Pro Big Hole Tempered Glass',
    category: 'Backdoor & Kaca',
    price: 38000,
    originalPrice: 55000,
    discountPercent: 30,
    rating: 4.8,
    soldCount: 950,
    stock: 50,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Backdoor kaca iPhone 12/12 Pro Big Hole. Kaca presisi dengan finishing matte frosted tahan sidik jari.',
    specs: ['Model: iPhone 12 / 12 Pro', 'Tipe: Big Hole Glass', 'Presisi: 100% Pas dengan Frame Stainless/Aluminium']
  },
  {
    id: '168-bd-a50',
    name: 'Backdoor Casing Belakang Samsung Galaxy A50 A505 Original OEM',
    category: 'Backdoor & Kaca',
    price: 19000,
    originalPrice: 30000,
    discountPercent: 36,
    rating: 4.8,
    soldCount: 2400,
    stock: 90,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 85,
    image: 'images/white-product.svg',
    description: 'Tutup casing belakang Samsung Galaxy A50 SM-A505. Sudah termasuk kaca lensa kamera dan perekat adhesive bawaan siap pasang.',
    specs: ['Kompatibel: Samsung Galaxy A50', 'Kelengkapan: Sudah ada Kaca Lensa Kamera + Lem Perekat', 'Warna: Hitam, Biru, Putih']
  },
  {
    id: '168-bd-rn8',
    name: 'Backdoor Kaca Belakang Redmi Note 8 Original + Lem Double Tape',
    category: 'Backdoor & Kaca',
    price: 22000,
    originalPrice: 35000,
    discountPercent: 37,
    rating: 4.9,
    soldCount: 1850,
    stock: 70,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Backdoor kaca Xiaomi Redmi Note 8. Kaca mengkilap gradasi hologram persis aslinya. Sudah ada lem sekeliling frame.',
    specs: ['Model: Redmi Note 8', 'Bahan: Kaca Glass Asli', 'Warna: Neptune Blue, Space Black, Moonlight White']
  },

  // --- KATEGORI 8: Alat Ukur & Tester ---
  {
    id: '168-jc-v1se',
    name: 'JC V1SE Programmer Full Set True Tone Battery Fingerprint FaceID',
    category: 'Alat Ukur & Tester',
    price: 1250000,
    originalPrice: 1550000,
    discountPercent: 19,
    rating: 5.0,
    soldCount: 220,
    stock: 12,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Alat programmer teknisi iPhone JCID V1SE WiFi. Untuk memindahkan data True Tone layar tanpa LCD lama, reset battery health 100%, dan perbaikan Face ID.',
    specs: ['Merk: JCID V1SE WiFi Edition', 'Board Termasuk: Screen Board (7-11 Pro Max, 12-14), Battery Board, Receiver FPC Board', 'Fungsi: True Tone, Battery Cycle Reset, Vibration']
  },
  {
    id: '168-iboot-cable',
    name: 'Kabel Power Supply iBoot Mekanic Kabel Nyalakan Mesin iPhone Android',
    category: 'Alat Ukur & Tester',
    price: 135000,
    originalPrice: 180000,
    discountPercent: 25,
    rating: 4.9,
    soldCount: 780,
    stock: 35,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 28,
    image: 'images/white-product.svg',
    description: 'Kabel konektor power supply iBoot box. Menyalakan mesin iPhone (6 s.d. 14 Pro Max) dan berbagai HP Android tanpa baterai terpasang.',
    specs: ['Kompatibel: iPhone 6 - 14 Pro Max + Android Multi Soket', 'Proteksi: Overvoltage & Overcurrent Protection', 'Bahan Kabel: Silikon Tahan Panas']
  },
  {
    id: '168-shortkiller',
    name: 'Shortkiller Sunshine P-3005A Alat Deteksi Jalur Konslet HP PCB',
    category: 'Alat Ukur & Tester',
    price: 195000,
    originalPrice: 260000,
    discountPercent: 25,
    rating: 4.8,
    soldCount: 390,
    stock: 20,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Alat pelacak kapasitor short / konsleting pada papan PCB handphone. Menghancurkan kapasitor konslet dalam hitungan 1 detik.',
    specs: ['Tipe: Short Circuit Detector Power Box', 'Output: 30A Max Peak', 'Indikator: LED Volt & Current']
  },

  // --- KATEGORI 9: Pinset & Pembuka ---
  {
    id: '168-pinset-rt11c',
    name: 'Pinset Titanium Relife RT-11C Non-Magnetik Ultra Runcing Presisi',
    category: 'Pinset & Pembuka',
    price: 48000,
    originalPrice: 65000,
    discountPercent: 26,
    rating: 4.9,
    soldCount: 1620,
    stock: 65,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 60,
    image: 'images/white-product.svg',
    description: 'Pinset paduan titanium Relife RT-11C. Anti karat, non-magnetik, ujung 0.15mm sanggup menjepit kawat jumper super halus atau IC kecil tanpa slip.',
    specs: ['Bahan: Titanium Alloy Super Ringan', 'Karakter: Non-Magnetik & Anti Asam', 'Ketajaman Ujung: 0.15 mm Super Pointy']
  },
  {
    id: '168-obeng-qianli',
    name: 'Set Obeng Servis HP QianLi Mega-Idea 2D Precision Screwdriver 5in1',
    category: 'Pinset & Pembuka',
    price: 165000,
    originalPrice: 220000,
    discountPercent: 25,
    rating: 5.0,
    soldCount: 840,
    stock: 30,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Set obeng QianLi Mega-Idea kepala baja S2 magnetic kuat. Mata obeng presisi anti slek pada baut iPhone bintang 0.8, Y 0.6, plus 1.5, dan standoff.',
    specs: ['Isi: 5 Pcs Obeng (Pentalobe 0.8, Tri-wing Y0.6, Phillips +1.5, Standoff 2.5, Torx T2)', 'Bahan: S2 Steel + Aluminium Alloy Rotating Cap']
  },
  {
    id: '168-suction-tang',
    name: 'Tang Suction Cup Pembuka Layar LCD Relife RL-004A Heavy Duty',
    category: 'Pinset & Pembuka',
    price: 35000,
    originalPrice: 50000,
    discountPercent: 30,
    rating: 4.8,
    soldCount: 1100,
    stock: 45,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Tang kop karet penyedot LCD handphone. Membuka layar LCD iPhone dan Android dengan aman tanpa resiko flek pada LCD.',
    specs: ['Tipe: Dual Suction Plier Grip', 'Karet: Karet Vakum Silikon Daya Hisap Kuat']
  },

  // --- KATEGORI 10: Sparepart Fleksibel ---
  {
    id: '168-flex-cas-a50',
    name: 'Papan Fleksibel Cas Board Charger Samsung Galaxy A50 A505 Original',
    category: 'Sparepart Fleksibel',
    price: 28000,
    originalPrice: 40000,
    discountPercent: 30,
    rating: 4.9,
    soldCount: 1950,
    stock: 80,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 75,
    image: 'images/white-product.svg',
    description: 'Papan konektor cas Type-C Samsung A50 (A505F). Komplit dengan mic telepon dan jack audio 3.5mm. Support Fast Charging Original.',
    specs: ['Kompatibel: Samsung Galaxy A50', 'Fitur: Support Fast Charging & Mic Jernih', 'Kondisi: Baru Original OEM']
  },
  {
    id: '168-flex-cas-rn8',
    name: 'Fleksibel Board Charger Cas Xiaomi Redmi Note 8 Fast Charging',
    category: 'Sparepart Fleksibel',
    price: 25000,
    originalPrice: 38000,
    discountPercent: 34,
    rating: 4.8,
    soldCount: 1720,
    stock: 75,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Board charger Redmi Note 8. Solusi port USB longgar, tidak bisa cas, atau suara mikrofon kresek-kresek.',
    specs: ['Model: Redmi Note 8', 'Konektor: USB Type-C + Mic', 'Garansi: Garansi Tes']
  },
  {
    id: '168-flex-cas-ip11',
    name: 'Fleksibel Port Charger Lightning iPhone 11 + Dual Mic Original',
    category: 'Sparepart Fleksibel',
    price: 58000,
    originalPrice: 85000,
    discountPercent: 31,
    rating: 4.9,
    soldCount: 890,
    stock: 40,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Fleksibel dock charging port iPhone 11. Sudah include mic bawah dan konektor antena sinyal seluler.',
    specs: ['Model: iPhone 11', 'Warna: Hitam / Putih / Merah / Hijau', 'Kualitas: Original Equipment Manufacturer']
  },
  {
    id: '168-flex-onoff-a3s',
    name: 'Fleksibel Tombol On Off Power Volume Oppo A3s / Realme C1',
    category: 'Sparepart Fleksibel',
    price: 12000,
    originalPrice: 20000,
    discountPercent: 40,
    rating: 4.8,
    soldCount: 2200,
    stock: 90,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Fleksibel switch tombol daya dan volume Oppo A3s. Memperbaiki tombol mendem, keras ditekan, atau tidak merespon.',
    specs: ['Kompatibel: Oppo A3s & Realme C1', 'Tipe: Flexible Key Power + Volume']
  },
  {
    id: '168-bga-amaoe',
    name: 'Plat Cetak BGA Stencil AMAOE Universal CPU Snapdragon EMMC',
    category: 'Solder & Timah',
    price: 35000,
    originalPrice: 50000,
    discountPercent: 30,
    rating: 5.0,
    soldCount: 1980,
    stock: 70,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 65,
    image: 'images/white-product.svg',
    description: 'Plat BGA Stencil AMAOE lubang persegi anti melengkung saat dipanasi blower uap. Presisi tinggi untuk reballing CPU Qualcomm & EMMC.',
    specs: ['Merk: AMAOE Original', 'Ketebalan: 0.12 mm High Precision', 'Tahan Panas: Anti Gelembung / Melengkung']
  },
  {
    id: '168-paste-k9',
    name: 'Pasta Solder LANRUI K9 Thixotropic Desoldering Paste Mikro 168part',
    category: 'Solder & Timah',
    price: 45000,
    originalPrice: 60000,
    discountPercent: 25,
    rating: 4.9,
    soldCount: 1250,
    stock: 60,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Pasta solder flux thixotropic LANRUI K9 original 168part Surabaya. Sangat efektif untuk penyolderan mikro PCB HP, perbaikan jalur jumper fingerprint, soket baterai, port charger tail plug, dan kaki IC BGA.',
    specs: ['Merk: LANRUI K9 Original', 'Fungsi: Thixotropic Desoldering & Soldering Paste', 'Aplikasi: Jumper Flying Wire, Konektor FPC, BGA Pad', 'Kelebihan: No-Clean, Bebas Asap Berlebih']
  },
  {
    id: '168-knife-ck2',
    name: 'Pisau Penghilang Lem CPU JTXTOOLS CK-2 Pisau Kerik Lem CPU IC eMMC',
    category: 'Alat Servis & Blower',
    price: 28000,
    originalPrice: 40000,
    discountPercent: 30,
    rating: 5.0,
    soldCount: 890,
    stock: 45,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 38,
    image: 'images/white-product.svg',
    description: 'Mata pisau scraper JTXTOOLS CK-2 khusus pembersih lem hitam/lem keras di sekeliling IC CPU dan eMMC HP. Mata pisau ultra tipis dan lentur, aman tidak merusak lapisan jalur motherboard.',
    specs: ['Merk: JTXTOOLS CK-2 Original 168part', 'Material: High Carbon Spring Steel Lentur', 'Aplikasi: Kerik Lem CPU, Underfill Glue Removal', 'Ketebalan: 0.1mm Ultra Thin']
  },
  {
    id: '168-fp-a50',
    name: 'Fleksibel Sensor Fingerprint Sidik Jari Samsung Galaxy A50 A505 Original',
    category: 'Sparepart Fleksibel',
    price: 17000,
    originalPrice: 25000,
    discountPercent: 32,
    rating: 4.8,
    soldCount: 1650,
    stock: 75,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Sensor sidik jari under-display optical fingerprint sensor Samsung Galaxy A50 SM-A505F. Baca sidik jari cepat akurat, 100% presisi bawaan pabrik.',
    specs: ['Kompatibilitas: Samsung Galaxy A50 (SM-A505)', 'Tipe: Optical In-Display Fingerprint Sensor', 'Kondisi: 100% Baru Original OEM', 'Garansi: Garansi Tes 7 Hari']
  },
  {
    id: '168-bd-y12',
    name: 'Backdoor Casing Belakang Vivo Y12 / Y15 / Y17 Original + Tombol Samping',
    category: 'Backdoor & Kaca',
    price: 20000,
    originalPrice: 32000,
    discountPercent: 37,
    rating: 4.9,
    soldCount: 2150,
    stock: 80,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 75,
    image: 'images/white-product.svg',
    description: 'Casing tutup belakang Vivo Y12, Y15, Y17. Sudah include tombol volume on/off dan kaca pelindung kamera belakang. Presisi rapat tanpa celah.',
    specs: ['Kompatibel: Vivo Y12 / Y15 / Y17 / Y11 2019', 'Kelengkapan: Backdoor + Tombol Volume + Kaca Kamera', 'Pilihan Warna: Mineral Blue, Burgundy Red, Aqua Blue']
  },
  {
    id: '168-lens-a50',
    name: 'Kaca Lensa Kamera Belakang Samsung Galaxy A50 A505 Original + Ring',
    category: 'Backdoor & Kaca',
    price: 12000,
    originalPrice: 20000,
    discountPercent: 40,
    rating: 4.9,
    soldCount: 1980,
    stock: 90,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Kaca pelindung lensa kamera belakang Samsung Galaxy A50 lengkap dengan ring frame dan lem perekat adhesive. Mengatasi hasil foto buram akibat kaca kamera retak/baret.',
    specs: ['Bahan: Real Tempered Glass Bening', 'Model: Samsung Galaxy A50', 'Isi: Kaca Lensa 3 Kamera + Lem Perekat']
  },
  {
    id: '168-lens-ip11',
    name: 'Kaca Lensa Kamera Belakang iPhone 11 Set 2 Pcs Kaca Sapphire Original',
    category: 'Backdoor & Kaca',
    price: 18000,
    originalPrice: 28000,
    discountPercent: 35,
    rating: 5.0,
    soldCount: 1420,
    stock: 65,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 55,
    image: 'images/white-product.svg',
    description: 'Set 2 pcs kaca lensa kamera belakang iPhone 11. Kaca kristal sapphire bening anti gores, tidak menimbulkan pantulan flare saat memotret dengan flash.',
    specs: ['Kompatibilitas: Apple iPhone 11 (Dual Camera)', 'Bahan: Sapphire Glass Crystal Clear', 'Sudah termasuk perekat double tape presisi']
  },
  {
    id: '168-buzzer-a50',
    name: 'Buzzer Speaker Musik Bawah Loudspeaker Samsung Galaxy A50 A505 Original',
    category: 'Sparepart Fleksibel',
    price: 18000,
    originalPrice: 28000,
    discountPercent: 35,
    rating: 4.8,
    soldCount: 1290,
    stock: 55,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Modul buzzer speaker musik bawah (loudspeaker / ringer) Samsung Galaxy A50. Suara nyaring, bass bulat, mengatasi speaker kresek atau mati suara total.',
    specs: ['Kompatibel: Samsung Galaxy A50 A505F', 'Fungsi: Speaker Nada Dering & Musik Bawah', 'Kondisi: 100% Baru Kualitas Suara Standar Pabrik']
  },
  {
    id: '168-earpiece-ip11',
    name: 'Earpiece Speaker Atas Telepon iPhone 11 + Sensor Proximity Flex',
    category: 'Sparepart Fleksibel',
    price: 45000,
    originalPrice: 65000,
    discountPercent: 30,
    rating: 4.9,
    soldCount: 780,
    stock: 35,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Modul speaker telinga atas (earpiece) iPhone 11 komplit dengan flex kabel sensor kedekatan (proximity sensor) dan microphone depan.',
    specs: ['Model: iPhone 11', 'Fungsi: Suara Telepon Masuk & Sensor Layar Padam', 'Kualitas: Original Equipment Manufacturer']
  },
  {
    id: '168-sim-a50',
    name: 'Sim Tray Slot Tempat Kartu SIM Samsung Galaxy A50 Dual SIM + Micro SD',
    category: 'Backdoor & Kaca',
    price: 15000,
    originalPrice: 22000,
    discountPercent: 31,
    rating: 4.8,
    soldCount: 1550,
    stock: 70,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Tempat kartu SIM card tray Samsung Galaxy A50 A505. Triple slot (Dual Nano SIM + 1 Slot Micro SD). Presisi rapat dengan warna frame housing.',
    specs: ['Kompatibel: Samsung Galaxy A50', 'Slot: 2 SIM + 1 MicroSD', 'Pilihan Warna: Hitam, Biru, Putih']
  },
  {
    id: '168-sim-ip11',
    name: 'Sim Tray Slot Kartu SIM iPhone 11 Single SIM Original Presisi Karet Seal',
    category: 'Backdoor & Kaca',
    price: 18000,
    originalPrice: 25000,
    discountPercent: 28,
    rating: 4.9,
    soldCount: 1100,
    stock: 50,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Baki kartu SIM tray iPhone 11 single slot. Dilengkapi karet seal pelindung debu dan air (waterproof rubber ring) seperti bawaan aslinya.',
    specs: ['Model: Apple iPhone 11', 'Material: Aluminium CNC Presisi', 'Varian Warna: Black, White, Red, Purple, Green, Yellow']
  },
  {
    id: '168-ic-pmi632',
    name: 'IC Power PMI632 502 Qualcomm Original Xiaomi Redmi 7 / 8 / Note 7',
    category: 'IC & Chipset',
    price: 45000,
    originalPrice: 65000,
    discountPercent: 30,
    rating: 4.9,
    soldCount: 1420,
    stock: 65,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 42,
    image: 'images/white-product.svg',
    description: 'IC Power PMI632-502-00 Qualcomm. Mengatasi kendala HP mati total, konsumsi arus gantung 0.05A saat dinyalakan, dan masalah pengisian daya.',
    specs: ['Model: PMI632 502 00 Qualcomm', 'Fungsi: Sub-PMIC Power Management & Charging', 'Kondisi: Baru dengan Kaki Timah BGA Rapi']
  },
  {
    id: '168-flex-onoff-a50',
    name: 'Fleksibel Tombol On Off Power Volume Samsung Galaxy A50 A505 Original',
    category: 'Sparepart Fleksibel',
    price: 14000,
    originalPrice: 22000,
    discountPercent: 36,
    rating: 4.8,
    soldCount: 1750,
    stock: 80,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: false,
    image: 'images/white-product.svg',
    description: 'Kabel fleksibel tombol switch power daya dan volume Samsung Galaxy A50. Saklar klik empuk dan responsif mengembalikan fungsi tombol yang rusak/robek.',
    specs: ['Kompatibel: Samsung Galaxy A50 (A505F, A505G)', 'Fungsi: Switch Tombol Power & Volume +/-', 'Kondisi: Baru Siap Pasang']
  },
  {
    id: '168-flex-onoff-y12',
    name: 'Fleksibel Tombol Power Volume Vivo Y12 / Y15 / Y17 Original Presisi',
    category: 'Sparepart Fleksibel',
    price: 14000,
    originalPrice: 22000,
    discountPercent: 36,
    rating: 4.9,
    soldCount: 1880,
    stock: 85,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 70,
    image: 'images/white-product.svg',
    description: 'Fleksibel saklar switch tombol power dan volume Vivo Y12 / Y15 / Y17 / Y11. Bahan tembaga lentur berkualitas tidak mudah patah saat ditekuk.',
    specs: ['Model: Vivo Y12 / Y15 / Y17', 'Fitur: Switch Power & Volume Up/Down', 'Kualitas: Original OEM']
  },
  {
    id: '168-lcd-poco-x3',
    name: 'LCD Touchscreen Xiaomi Poco X3 Pro / Poco X3 NFC Incell 120Hz Fullset',
    category: 'LCD & Layar',
    price: 210000,
    originalPrice: 290000,
    discountPercent: 27,
    rating: 4.9,
    soldCount: 1350,
    stock: 45,
    location: 'Kota Surabaya',
    shopName: '168 Parts Surabaya',
    shopType: 'Star+',
    isFlashSale: true,
    flashSaleSold: 35,
    image: 'images/white-product.svg',
    description: 'LCD Touchscreen Xiaomi Poco X3 Pro & Poco X3 NFC kualitas Incell High Refresh Rate 120Hz. Layar tajam, bezel bawah tipis, lubang kamera punch hole pas di tengah.',
    specs: ['Kompatibilitas: Xiaomi Poco X3 NFC / Poco X3 Pro', 'Ukuran: 6.67 inch Full HD+ 120Hz', 'Garansi: Garansi Tes 7 Hari (Segel Utuh)']
  }
    ];
  },

  renderHomeQuickNav() {
    const qkEl = document.getElementById('qk');
    if (!qkEl) return;

    const quickServices = [
      { icon: "phone", label: "LCD & Layar", cat: "LCD & Layar", color: "#ee4d2d", bg: "#ffece6" },
      { icon: "bolt", label: "Baterai HP", cat: "Baterai HP", color: "#ff6633", bg: "#fff5f1" },
      { icon: "cpu", label: "IC & Chipset", cat: "IC & Chipset", color: "#0284c7", bg: "#e0f2fe" },
      { icon: "tool", label: "Alat Servis", cat: "Alat Servis & Blower", color: "#ea580c", bg: "#fff7ed" },
      { icon: "flame", label: "Solder Station", cat: "Solder & Timah", color: "#d97706", bg: "#fef3c7" },
      { icon: "bottle", label: "Lem LCD I9", cat: "Lem & Perekat", color: "#16a34a", bg: "#f0fdf4" },
      { icon: "shield", label: "Backdoor Kaca", cat: "Backdoor & Kaca", color: "#7c3aed", bg: "#f3e8ff" },
      { icon: "gauge", label: "Tester & Multitester", cat: "Alat Ukur & Tester", color: "#0d9488", bg: "#f0fdfa" },
      { icon: "scissors", label: "Pinset Presisi", cat: "Pinset & Pembuka", color: "#059669", bg: "#ecfdf5" },
      { icon: "tag", label: "Semua Promo", cat: null, color: "#ee4d2d", bg: "#ffece6" }
    ];

    const lang = window.PasarinI18n ? window.PasarinI18n.currentLang : 'id';
    const labelMap = {
      'LCD & Layar': { id: 'LCD & Layar', en: 'LCD & Screens' },
      'Baterai HP': { id: 'Baterai HP', en: 'Phone Batteries' },
      'IC & Chipset': { id: 'IC & Chipset', en: 'IC & Chipsets' },
      'Alat Servis': { id: 'Alat Servis', en: 'Service Tools' },
      'Solder Station': { id: 'Solder Station', en: 'Solder Station' },
      'Lem LCD I9': { id: 'Lem LCD I9', en: 'LCD Glue I9' },
      'Backdoor Kaca': { id: 'Backdoor Kaca', en: 'Backdoor Glass' },
      'Tester & Multitester': { id: 'Tester & Multitester', en: 'Multitesters' },
      'Pinset Presisi': { id: 'Pinset Presisi', en: 'Precision Tweezers' },
      'Semua Promo': { id: 'Semua Promo', en: 'All Promos' }
    };

    qkEl.innerHTML = quickServices.map(item => {
      const isPromo = item.label === 'Semua Promo';
      const hrefAttr = isPromo ? 'javascript:void(0)' : `#/search?category=${encodeURIComponent(item.cat || item.label)}`;
      const clickAttr = isPromo ? 'onclick="PasarinApp.openPromoModal()"' : '';
      const displayLabel = (labelMap[item.label] && labelMap[item.label][lang]) || item.label;

      return `
        <a href="${hrefAttr}" ${clickAttr} class="qk-item">
          <div class="qk-circle" style="background: ${item.bg}; color: ${item.color};">
            ${this.renderIcon(item.icon, 'i')}
          </div>
          <span class="qk-label">${displayLabel}</span>
        </a>
      `;
    }).join('');
  },

  renderHomeCategories() {
    const catsEl = document.getElementById('cats');
    if (!catsEl) return;

    catsEl.innerHTML = this.categories.map(c => {
      const imgHtml = c.image ? `
        <div class="cat-img-wrap">
          <img src="${c.image}" alt="${c.name}" loading="lazy" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
          <div class="cat-icon-fallback" style="display: none;">
            ${this.renderIcon(c.icon || 'bag', 'i')}
          </div>
        </div>
      ` : `
        <div class="cat-img-wrap">
          <div class="cat-icon-fallback">
            ${this.renderIcon(c.icon || 'bag', 'i')}
          </div>
        </div>
      `;

      return `
        <a href="#/search?category=${encodeURIComponent(c.name)}" class="cat-tile" title="${c.name}">
          ${imgHtml}
          <div class="cat-name">${c.name}</div>
        </a>
      `;
    }).join('');
  },

  renderFlashSale(items) {
    const fsEl = document.getElementById('fs');
    if (!fsEl) return;

    const rawList = Array.isArray(items) && items.length > 0 ? items : this.products.filter(p => p.isFlashSale);
    const list = [...rawList].sort((a, b) => (b.image ? 1 : 0) - (a.image ? 1 : 0));

    fsEl.innerHTML = list.slice(0, 6).map(p => `
      <div class="fc" onclick="PasarinApp.openProductDetail('${p.id}')">
        ${p.discountPercent ? `<span class="fc-discount-tag">-${p.discountPercent}%</span>` : ''}
        <div class="pic">
          ${this.renderProductMedia(p, 'i lg')}
          <button class="btn-quick-cart" onclick="event.stopPropagation(); if(window.PasarinCart) window.PasarinCart.addToCart('${p.id}', 1, null, this);" title="Tambah ke Keranjang" aria-label="Tambah ke Keranjang">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="9" cy="21" r="1"></circle>
              <circle cx="20" cy="21" r="1"></circle>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
            </svg>
          </button>
        </div>
        <div class="fc-title">${p.name}</div>
        <div class="pr">${this.formatRupiah(p.price)}</div>
        ${p.originalPrice ? `<div class="original-pr">${this.formatRupiah(p.originalPrice)}</div>` : ''}
        <div class="bar" style="--p:${p.flashSaleSold || 80}%">
          <i></i>
          <em>${p.flashSaleSold >= 85 ? '🔥 Segera Habis' : 'Terjual ' + (p.flashSaleSoldUnits || p.flashSaleSold || 10) + ' pcs'}</em>
        </div>
      </div>
    `).join('');
  },

  setHomeSort(sortKey, btnEl) {
    this.homeSort = sortKey || 'top_sales';
    document.querySelectorAll('.home-sort-tab').forEach((b) => b.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    this.renderHomeGrid(48);
  },

  renderHomeGrid(limit = 48) {
    const gridEl = document.getElementById('grid');
    if (!gridEl) return;

    this._homeGridLimit = limit;
    const statProdEl = document.getElementById('shop-stat-products');
    if (statProdEl && this.products) {
      statProdEl.textContent = this.products.length.toLocaleString('id-ID');
    }

    const sortMode = this.homeSort || 'top_sales';
    const sorted = [...this.products].sort((a, b) => {
      if (sortMode === 'price_asc') return (Number(a.price) || 0) - (Number(b.price) || 0);
      if (sortMode === 'price_desc') return (Number(b.price) || 0) - (Number(a.price) || 0);
      if (sortMode === 'latest') return String(b.id || '').localeCompare(String(a.id || ''));
      if (sortMode === 'popular') {
        const rd = (Number(b.rating) || 0) - (Number(a.rating) || 0);
        if (rd !== 0) return rd;
      }
      return (Number(b.soldCount) || 0) - (Number(a.soldCount) || 0);
    });
    const visibleItems = sorted.slice(0, limit);

    gridEl.innerHTML = visibleItems.map((p, i) => {
      const badgeClass = p.shopType === 'Mall' ? 'badge-mall' : p.shopType === 'Star+' ? 'badge-star-plus' : 'badge-star';
      const rankLabel = i === 0 ? '👑 TOP 1' : i === 1 ? '🥈 TOP 2' : i === 2 ? '🥉 TOP 3' : 'TOP ' + (i + 1);

      return `
        <div class="cd" onclick="PasarinApp.openProductDetail('${p.id}')">
          <!-- Top Badges Overlay -->
          <div class="cd-badges-top">
            ${i < 4 && sortMode === 'top_sales' ? `<span class="badge-top-rank">${rankLabel}</span>` : (p.isFlashSale ? '<span class="badge-hot">⚡ HOT</span>' : '')}
            ${p.discountPercent ? `<span class="badge-discount">-${p.discountPercent}%</span>` : ''}
          </div>

          <!-- Product Image Container -->
          <div class="pic">
            ${this.renderProductMedia(p, 'i lg')}
            <button class="btn-quick-cart" onclick="event.stopPropagation(); if(window.PasarinCart) window.PasarinCart.addToCart('${p.id}', 1, null, this);" title="Tambah ke Keranjang" aria-label="Tambah ke Keranjang">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="9" cy="21" r="1"></circle>
                <circle cx="20" cy="21" r="1"></circle>
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
              </svg>
            </button>
          </div>

          <!-- Content Body -->
          <div class="in">
            <h4 title="${p.name}">
              <span class="shop-badge ${badgeClass}">${p.shopType || 'Star+'}</span>
              ${p.name}
            </h4>

            <div class="trust-tags">
              <span class="trust-tag gratis-ongkir">🚚 Bebas Ongkir</span>
              ${p.price < 5000000 ? '<span class="trust-tag cod">COD</span>' : ''}
            </div>

            <div class="price-container">
              <div class="pr"><span class="currency">Rp</span>${Number(p.price).toLocaleString('id-ID')}</div>
              ${p.originalPrice && p.originalPrice > p.price ? `
                <div class="price-original-row">
                  <span class="original-price">Rp${Number(p.originalPrice).toLocaleString('id-ID')}</span>
                  <span class="disc-pill">-${p.discountPercent || Math.round((1 - p.price / p.originalPrice) * 100)}%</span>
                </div>
              ` : ''}
            </div>

            <div class="ft">
              <div class="rating-sold">
                <span class="star-rating">★ ${p.rating || 4.9}</span>
                <span class="sold-dot">•</span>
                <span class="sold-count">${this.formatSoldCount(p.soldCount || 0)}</span>
              </div>
              <div class="location-tag">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                  <circle cx="12" cy="10" r="3"></circle>
                </svg>
                <span class="loc-text">${p.location || 'Kota Bekasi'}</span>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    let moreBtn = document.getElementById('btn-load-more-home');
    if (!moreBtn && gridEl.parentNode) {
      moreBtn = document.createElement('button');
      moreBtn.id = 'btn-load-more-home';
      moreBtn.type = 'button';
      moreBtn.className = 'more';
      moreBtn.style.cssText = 'display:block; width:100%; max-width:380px; margin:18px auto 8px; cursor:pointer; background:#fff; border:1px solid #cbd5e1; color:#334155; font-weight:700;';
      gridEl.parentNode.insertBefore(moreBtn, gridEl.nextSibling);
    }
    if (moreBtn) {
      if (limit < sorted.length) {
        moreBtn.style.display = 'block';
        moreBtn.textContent = `Muat Lebih Banyak Produk (${visibleItems.length} / ${sorted.length.toLocaleString('id-ID')})`;
        moreBtn.onclick = () => this.renderHomeGrid((this._homeGridLimit || 48) + 48);
      } else {
        moreBtn.style.display = 'none';
      }
    }
  },

  initTimer() {
    const tm = document.getElementById('tm');
    if (!tm) return;

    let hasResetToday = false;

    const tick = () => {
      const now = new Date();
      // Waktu tengah malam berikutnya (jam 24:00:00 / 00:00:00)
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
      let diffSec = Math.max(0, Math.floor((nextMidnight.getTime() - now.getTime()) / 1000));

      // Jika tepat menyentuh 00:00:00 (12 malam), reset siklus baru & muat ulang data Flash Sale
      if (diffSec <= 0) {
        if (!hasResetToday) {
          hasResetToday = true;
          setTimeout(() => {
            hasResetToday = false;
            if (typeof this.loadInitialData === 'function') {
              this.loadInitialData();
            }
          }, 1500);
        }
        diffSec = 86400; // 24 jam penuh untuk hari berikutnya
      }

      const pad = n => String(n).padStart(2, '0');
      const h = Math.floor(diffSec / 3600);
      const m = Math.floor((diffSec % 3600) / 60);
      const s = diffSec % 60;

      tm.innerHTML = `
        <span class="tm-digit" title="Sisa Jam">${pad(h)}</span>
        <span class="tm-colon">:</span>
        <span class="tm-digit" title="Sisa Menit">${pad(m)}</span>
        <span class="tm-colon">:</span>
        <span class="tm-digit" title="Sisa Detik">${pad(s)}</span>
      `;
    };

    tick();
    if (this._timerInterval) clearInterval(this._timerInterval);
    this._timerInterval = setInterval(tick, 1000);
  },

  /* ---------- ROUTER ---------- */
  route() {
    const hash = window.location.hash || '#/';
    const isSearch = hash.startsWith('#/search');
    const isCart = hash === '#/cart';
    const isCheckout = hash === '#/checkout';
    const isOrders = hash === '#/orders';
    const isOrderReturn = hash.startsWith('#/order/return') || hash.startsWith('#/user/return');
    const isProfile = hash.startsWith('#/user/profile') || hash === '#/profile';
    const isChangePassword = hash.startsWith('#/user/password') || hash === '#/password';
    const isSell = hash === '#/jual-barang' || hash === '#/sell' || hash.startsWith('#/jual-barang');

    const homeView = document.getElementById('view-home');
    const searchView = document.getElementById('view-search');
    const cartView = document.getElementById('view-cart');
    const checkoutView = document.getElementById('view-checkout');
    const profileView = document.getElementById('view-profile');
    const returnView = document.getElementById('view-order-return');
    const sellView = document.getElementById('view-sell-item');
    const headerEl = document.querySelector('.hd');
    const cartHeaderTitle = document.getElementById('cart-header-title');
    const cartIconBtn = document.querySelector('.hd .cart');
    const searchSuggestions = document.querySelector('.hd .sb .sg');

    if (isSell) {
      if (homeView) homeView.classList.remove('active');
      if (searchView) searchView.classList.remove('active');
      if (cartView) cartView.classList.remove('active');
      if (checkoutView) checkoutView.classList.remove('active');
      if (profileView) profileView.classList.remove('active');
      if (returnView) returnView.classList.remove('active');
      if (sellView) sellView.classList.add('active');
      if (headerEl) headerEl.classList.remove('hd-cart-mode');
      if (cartHeaderTitle) cartHeaderTitle.style.display = 'none';
      if (cartIconBtn) cartIconBtn.style.display = 'flex';
      if (searchSuggestions) searchSuggestions.style.display = 'flex';
      document.title = 'Jual Barang & Titip Jual QC | 168 Part';

      if (window.PasarinConsignment) {
        window.PasarinConsignment.renderSellPage();
      }
    } else if (isOrderReturn) {
      if (sellView) sellView.classList.remove('active');
      if (homeView) homeView.classList.remove('active');
      if (searchView) searchView.classList.remove('active');
      if (cartView) cartView.classList.remove('active');
      if (checkoutView) checkoutView.classList.remove('active');
      if (profileView) profileView.classList.remove('active');
      if (returnView) returnView.classList.add('active');
      if (headerEl) headerEl.classList.remove('hd-cart-mode');
      if (cartHeaderTitle) cartHeaderTitle.style.display = 'none';
      if (cartIconBtn) cartIconBtn.style.display = 'flex';
      if (searchSuggestions) searchSuggestions.style.display = 'flex';
      document.title = 'Pengajuan Pengembalian Barang | 168 Parts Surabaya';

      const urlParams = new URLSearchParams(hash.includes('?') ? hash.split('?')[1] : '');
      const orderId = urlParams.get('id') || hash.replace('#/order/return', '').replace('#/user/return', '').replace(/[\/\?]/g, '').trim();
      this.renderReturnLandingPage(orderId);
    } else if (isProfile || isChangePassword) {
      if (sellView) sellView.classList.remove('active');
      if (returnView) returnView.classList.remove('active');
      if (homeView) homeView.classList.remove('active');
      if (searchView) searchView.classList.remove('active');
      if (cartView) cartView.classList.remove('active');
      if (checkoutView) checkoutView.classList.remove('active');
      if (profileView) profileView.classList.add('active');
      if (headerEl) headerEl.classList.remove('hd-cart-mode');
      if (cartHeaderTitle) cartHeaderTitle.style.display = 'none';
      if (cartIconBtn) cartIconBtn.style.display = 'flex';
      if (searchSuggestions) searchSuggestions.style.display = 'flex';

      const panelProfile = document.getElementById('profile-subpanel-profile');
      const panelPassword = document.getElementById('profile-subpanel-password');
      const navProfile = document.getElementById('prof-subnav-profile');
      const navPassword = document.getElementById('prof-subnav-password');

      if (isChangePassword) {
        document.title = 'Ubah Password | 168 Parts Surabaya';
        if (panelProfile) panelProfile.style.display = 'none';
        if (panelPassword) panelPassword.style.display = 'block';
        if (navProfile) navProfile.classList.remove('active');
        if (navPassword) navPassword.classList.add('active');
        this.generateCaptcha();
      } else {
        document.title = 'Profil Saya | 168 Parts Surabaya';
        if (panelProfile) panelProfile.style.display = 'block';
        if (panelPassword) panelPassword.style.display = 'none';
        if (navProfile) navProfile.classList.add('active');
        if (navPassword) navPassword.classList.remove('active');
        this.renderUserProfileView();
      }
    } else if (isCart) {
      if (sellView) sellView.classList.remove('active');
      if (returnView) returnView.classList.remove('active');
      if (homeView) homeView.classList.remove('active');
      if (searchView) searchView.classList.remove('active');
      if (checkoutView) checkoutView.classList.remove('active');
      if (profileView) profileView.classList.remove('active');
      if (cartView) cartView.classList.add('active');
      if (headerEl) headerEl.classList.add('hd-cart-mode');
      if (cartHeaderTitle) {
        cartHeaderTitle.style.display = 'flex';
        const txt = cartHeaderTitle.querySelector('.cart-header-text');
        if (txt) txt.textContent = 'Keranjang Saya';
      }
      if (cartIconBtn) cartIconBtn.style.display = 'none';
      if (searchSuggestions) searchSuggestions.style.display = 'none';
      document.title = 'Keranjang Belanja | 168 Parts';
      if (window.PasarinCart) window.PasarinCart.renderCartPage();
    } else if (isCheckout) {
      if (sellView) sellView.classList.remove('active');
      if (returnView) returnView.classList.remove('active');
      if (homeView) homeView.classList.remove('active');
      if (searchView) searchView.classList.remove('active');
      if (cartView) cartView.classList.remove('active');
      if (profileView) profileView.classList.remove('active');
      if (checkoutView) checkoutView.classList.add('active');
      if (headerEl) headerEl.classList.add('hd-cart-mode');
      if (cartHeaderTitle) {
        cartHeaderTitle.style.display = 'flex';
        const txt = cartHeaderTitle.querySelector('.cart-header-text');
        if (txt) txt.textContent = 'Checkout';
      }
      if (cartIconBtn) cartIconBtn.style.display = 'none';
      if (searchSuggestions) searchSuggestions.style.display = 'none';
      document.title = 'Checkout | 168 Parts';
      if (window.PasarinCart) window.PasarinCart.renderCheckoutPage();
    } else if (isSearch) {
      if (sellView) sellView.classList.remove('active');
      if (returnView) returnView.classList.remove('active');
      if (homeView) homeView.classList.remove('active');
      if (cartView) cartView.classList.remove('active');
      if (checkoutView) checkoutView.classList.remove('active');
      if (profileView) profileView.classList.remove('active');
      if (searchView) searchView.classList.add('active');
      if (headerEl) headerEl.classList.remove('hd-cart-mode');
      if (cartHeaderTitle) cartHeaderTitle.style.display = 'none';
      if (cartIconBtn) cartIconBtn.style.display = 'flex';
      if (searchSuggestions) searchSuggestions.style.display = 'flex';
      document.title = 'Hasil Pencarian | 168 Parts';
      this.handleSearchRoute();
    } else {
      if (sellView) sellView.classList.remove('active');
      if (returnView) returnView.classList.remove('active');
      if (searchView) searchView.classList.remove('active');
      if (cartView) cartView.classList.remove('active');
      if (checkoutView) checkoutView.classList.remove('active');
      if (profileView) profileView.classList.remove('active');
      if (homeView) homeView.classList.add('active');
      if (headerEl) headerEl.classList.remove('hd-cart-mode');
      if (cartHeaderTitle) cartHeaderTitle.style.display = 'none';
      if (cartIconBtn) cartIconBtn.style.display = 'flex';
      if (searchSuggestions) searchSuggestions.style.display = 'flex';
      document.title = '168 Parts Surabaya | Pusat Sparepart & Alat Servis HP Terlengkap';
    }

    const isCartOrCheckout = isCart || isCheckout;
    if (isCartOrCheckout) {
      document.body.classList.add('viewing-cart-checkout');
    } else {
      document.body.classList.remove('viewing-cart-checkout');
    }

    const appbar = document.getElementById('mobile-bottom-appbar');
    if (appbar) {
      appbar.style.display = isCartOrCheckout ? 'none' : 'flex';
    }

    if (isOrders) {
      this.openOrdersModal();
    }

    if (hash === '#promo') {
      this.openPromoModal();
    }

    if (hash.startsWith('#/product/')) {
      const pid = hash.replace('#/product/', '').split('?')[0].trim();
      if (pid) {
        setTimeout(() => this.openProductDetail(pid), 50);
      }
    }

    window.scrollTo({ top: 0, behavior: 'instant' });
  },

  handleSearchRoute() {
    const hash = window.location.hash;
    const queryIdx = hash.indexOf('?');
    let q = '';
    let cat = null;

    if (queryIdx > -1) {
      const params = new URLSearchParams(hash.substring(queryIdx));
      q = params.get('q') || '';
      cat = params.get('category') || null;
    }

    this.searchQuery = q;
    this.activeCategory = cat || 'Semua';
    this.selectedLocation = null;
    this.selectedRating = null;
    this.priceRange = { min: null, max: null };

    if (q && window.PasarinSearchHistory) {
      window.PasarinSearchHistory.recordSearch(q);
    }

    const searchInput = document.querySelector('#form-home input');
    if (searchInput) searchInput.value = q;

    const querySpan = document.getElementById('search-query-text');
    if (querySpan) querySpan.textContent = q ? `'${q}'` : (cat ? `Kategori '${cat}'` : 'Semua Produk');

    this.applySearchFilter();
  },

  selectSidebarCategory(cat) {
    this.activeCategory = cat || 'Semua';
    this.searchQuery = '';
    const searchInput = document.querySelector('#form-home input');
    if (searchInput) searchInput.value = '';
    const querySpan = document.getElementById('search-query-text');
    if (querySpan) querySpan.textContent = (cat && cat !== 'Semua') ? `Kategori '${cat}'` : 'Semua Produk';
    this.applySearchFilter();
  },

  applySearchFilter() {
    let list = [...this.products];

    // Filter keyword
    if (this.searchQuery && this.searchQuery.trim()) {
      const kw = this.searchQuery.toLowerCase().trim();
      if (kw === 'flash' || kw === 'flash sale') {
        list = list.filter(p => p.isFlashSale);
      } else {
        const tokens = kw.split(/\s+/).filter(Boolean);
        list = list.filter(p => {
          const hay = `${p.name || ''} ${p.category || ''} ${p.description || ''}`.toLowerCase();
          return tokens.every(t => hay.includes(t));
        });
      }
    }

    // Filter Kategori
    if (this.activeCategory && this.activeCategory !== 'Semua') {
      list = list.filter(p => p.category && p.category.toLowerCase() === this.activeCategory.toLowerCase());
    }

    // Filter Rentang Harga
    if (this.priceRange.min !== null) {
      list = list.filter(p => p.price >= this.priceRange.min);
    }
    if (this.priceRange.max !== null) {
      list = list.filter(p => p.price <= this.priceRange.max);
    }

    // Filter Rating
    if (this.selectedRating !== null) {
      list = list.filter(p => (p.rating || 0) >= this.selectedRating);
    }

    // Filter Lokasi
    if (this.selectedLocation) {
      list = list.filter(p => p.location && p.location.toLowerCase().includes(this.selectedLocation.toLowerCase()));
    }

    // Pengurutan
    if (this.activeSort === 'price_asc') {
      list.sort((a, b) => a.price - b.price);
    } else if (this.activeSort === 'price_desc') {
      list.sort((a, b) => b.price - a.price);
    } else if (this.activeSort === 'top_sales') {
      list.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
    } else if (this.activeSort === 'latest') {
      list.sort((a, b) => b.id.localeCompare(a.id));
    }

    this.renderSearchResults(list);
  },

  renderSearchResults(items, limit = 60) {
    const grid = document.getElementById('search-results-grid');
    if (!grid) return;

    this._lastSearchItems = items;
    this._searchGridLimit = limit;

    if (items.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; background: #fff; border-radius: 12px; border: 1px solid #e2e8f0;">
          <div style="font-size: 54px; margin-bottom: 16px;">🔍</div>
          <h3 style="font-size: 18px; font-weight: 800; color: #1e293b;">Tidak ada produk yang cocok</h3>
          <p style="color: #64748b; margin-top: 6px;">Coba gunakan kata kunci lain atau ubah filter harga dan kategori.</p>
          <button class="btn-primary" style="margin-top: 20px;" onclick="PasarinApp.resetFilters()">Reset Semua Filter</button>
        </div>
      `;
      return;
    }

    const sortedItems = [...items].sort((a, b) => (b.image ? 1 : 0) - (a.image ? 1 : 0));
    const visible = sortedItems.slice(0, limit);

    grid.innerHTML = visible.map(p => {
      const badgeClass = p.shopType === 'Mall' ? 'badge-mall' : p.shopType === 'Star+' ? 'badge-star-plus' : 'badge-star';
      return `
        <div class="c" onclick="PasarinApp.openProductDetail('${p.id}')">
          <div class="cd-badges-top">
            ${p.discountPercent ? `<span class="badge-discount">-${p.discountPercent}%</span>` : ''}
          </div>
          <div class="im">
            ${this.renderProductMedia(p, 'i lg')}
            <button class="btn-quick-cart" onclick="event.stopPropagation(); if(window.PasarinCart) window.PasarinCart.addToCart('${p.id}', 1, null, this);" title="Tambah ke Keranjang" aria-label="Tambah ke Keranjang">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="9" cy="21" r="1"></circle>
                <circle cx="20" cy="21" r="1"></circle>
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
              </svg>
            </button>
          </div>
          <div class="in">
            <div class="tt" title="${p.name}">
              ${p.isConsignment ? '<span class="shop-badge" style="background:linear-gradient(135deg, #0284c7, #0369a1); color:#fff; font-weight:800; padding:1px 5px; border-radius:3px;">🛡️ QC 168</span>' : `<span class="shop-badge ${badgeClass}">${p.shopType || 'Mall'}</span>`}
              ${p.name}
            </div>
            <div class="trust-tags">
              ${p.isConsignment ? '<span class="trust-tag" style="background:#fef3c7; color:#92400e; border:1px solid #fde68a;">🏷️ Titip Jual Member</span>' : ''}
              <span class="trust-tag gratis-ongkir">🚚 Bebas Ongkir</span>
            </div>
            <div class="price-container">
              <div class="p"><small>Rp</small>${Number(p.price).toLocaleString('id-ID')}</div>
              ${p.originalPrice && p.originalPrice > p.price ? `
                <div class="price-original-row">
                  <span class="original-price">Rp${Number(p.originalPrice).toLocaleString('id-ID')}</span>
                  <span class="disc-pill">-${p.discountPercent || Math.round((1 - p.price / p.originalPrice) * 100)}%</span>
                </div>
              ` : ''}
            </div>
            <div class="ft">
              <div class="rating-sold">
                <span class="star-rating">★ ${p.rating || 4.9}</span>
                <span class="sold-dot">•</span>
                <span class="sold-count">${this.formatSoldCount(p.soldCount || 10)}</span>
              </div>
              <div class="location-tag">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                  <circle cx="12" cy="10" r="3"></circle>
                </svg>
                <span class="loc-text">${p.location || 'Indonesia'}</span>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('') + (limit < sortedItems.length ? `
      <div style="grid-column: 1/-1; text-align: center; padding: 20px 0;">
        <button type="button" onclick="PasarinApp.renderSearchResults(PasarinApp._lastSearchItems, (PasarinApp._searchGridLimit || 60) + 60)" style="background:#ee4d2d; color:#fff; border:none; padding:11px 28px; border-radius:6px; font-weight:700; font-size:13.5px; cursor:pointer; box-shadow:0 3px 10px rgba(238, 77, 45,0.2);">
          Tampilkan 60 Produk Berikutnya (${visible.length} / ${sortedItems.length.toLocaleString('id-ID')})
        </button>
      </div>
    ` : '');
  },

  resetFilters() {
    this.priceRange = { min: null, max: null };
    this.selectedRating = null;
    this.selectedLocation = null;
    this.activeCategory = 'Semua';
    this.activeSort = 'relevance';

    const minInput = document.getElementById('price-min-input');
    const maxInput = document.getElementById('price-max-input');
    if (minInput) minInput.value = '';
    if (maxInput) maxInput.value = '';

    this.applySearchFilter();
  },

  /* ---------- MODAL DETAIL PRODUK PERSIS SHOPEE (VARIANT & SPEC SYSTEM) ---------- */
  extractProductVariants(product) {
    let variants = product.variants;
    if (typeof variants === 'string') {
      try { variants = JSON.parse(variants); } catch (e) { variants = []; }
    }
    
    const basePrice = Number(product.price) || 0;
    const baseStock = Number(product.stock) || 49;
    const origPrice = product.originalPrice ? Number(product.originalPrice) : Math.round(basePrice * 1.25);
    const nameUpper = (product.name || '').toUpperCase();

    // Gunakan varian asli dari database terlebih dahulu jika tersedia
    if (Array.isArray(variants) && variants.length > 1) {
      return variants.map(v => {
        const vName = String(v.name || 'STANDAR').trim();
        const vUpper = vName.toUpperCase();
        let colorCode = null;
        let swatchType = null;
        if (vUpper.includes('HITAM') || vUpper.includes('BLACK')) {
          colorCode = '#18181b';
          swatchType = 'dark';
        } else if (vUpper.includes('TRANSPARAN') || vUpper.includes('TRANSPARANT') || vUpper.includes('BENING') || vUpper.includes('CLEAR')) {
          colorCode = '#e2e8f0';
          swatchType = 'transparan';
        } else if (vUpper.includes('PUTIH') || vUpper.includes('WHITE')) {
          colorCode = '#ffffff';
          swatchType = 'white';
        } else if (vUpper.includes('BIRU') || vUpper.includes('BLUE')) {
          colorCode = '#2563eb';
        } else if (vUpper.includes('MERAH') || vUpper.includes('RED')) {
          colorCode = '#dc2626';
        } else if (vUpper.includes('KUNING') || vUpper.includes('YELLOW')) {
          colorCode = '#eab308';
        } else if (vUpper.includes('HIJAU') || vUpper.includes('GREEN')) {
          colorCode = '#16a34a';
        } else if (vUpper.includes('GOLD')) {
          colorCode = '#d97706';
        }

        return {
          name: vName,
          price: Number(v.price) || basePrice,
          originalPrice: v.originalPrice ? Number(v.originalPrice) : origPrice,
          stock: Number(v.stock) || baseStock,
          image: v.image || product.image || null,
          colorCode,
          swatchType
        };
      });
    }

    // Fallback LanRui I9 jika DB belum punya variants
    if (nameUpper.includes('LANRUI') && nameUpper.includes('I9')) {
      return [
        {
          name: 'LANRUI HITAM',
          price: 25000,
          originalPrice: 35000,
          stock: baseStock,
          image: product.image || null,
          colorCode: '#18181b',
          swatchType: 'dark'
        },
        {
          name: 'LANRUI TRANSPARANT',
          price: 25000,
          originalPrice: 35000,
          stock: baseStock,
          image: product.image || null,
          colorCode: '#e2e8f0',
          swatchType: 'transparan'
        }
      ];
    }

    // Deteksi jika judul produk mengindikasikan varian warna
    const colorDictionary = [
      { key: 'HITAM', name: 'HITAM', colorCode: '#18181b', swatchType: 'dark' },
      { key: 'BLACK', name: 'BLACK', colorCode: '#18181b', swatchType: 'dark' },
      { key: 'TRANSPARAN', name: 'TRANSPARANT', colorCode: '#e2e8f0', swatchType: 'transparan' },
      { key: 'TRANSPARANT', name: 'TRANSPARANT', colorCode: '#e2e8f0', swatchType: 'transparan' },
      { key: 'BENING', name: 'BENING', colorCode: '#e2e8f0', swatchType: 'transparan' },
      { key: 'CLEAR', name: 'CLEAR', colorCode: '#e2e8f0', swatchType: 'transparan' },
      { key: 'PUTIH', name: 'PUTIH', colorCode: '#ffffff', swatchType: 'white' },
      { key: 'WHITE', name: 'WHITE', colorCode: '#ffffff', swatchType: 'white' },
      { key: 'BIRU', name: 'BIRU', colorCode: '#2563eb' },
      { key: 'BLUE', name: 'BLUE', colorCode: '#2563eb' },
      { key: 'MERAH', name: 'MERAH', colorCode: '#dc2626' },
      { key: 'RED', name: 'RED', colorCode: '#dc2626' },
      { key: 'HIJAU', name: 'HIJAU', colorCode: '#16a34a' },
      { key: 'GREEN', name: 'GREEN', colorCode: '#16a34a' },
      { key: 'KUNING', name: 'KUNING', colorCode: '#eab308' },
      { key: 'YELLOW', name: 'YELLOW', colorCode: '#eab308' },
      { key: 'GOLD', name: 'GOLD', colorCode: '#d97706' }
    ];

    const foundColors = [];
    for (const c of colorDictionary) {
      const reg = new RegExp(`\\b${c.key}\\b`, 'i');
      if (reg.test(nameUpper) && !foundColors.some(x => x.name === c.name)) {
        foundColors.push(c);
      }
    }

    if (foundColors.length >= 2) {
      return foundColors.map(c => ({
        name: c.name,
        price: basePrice,
        originalPrice: origPrice,
        stock: Math.max(15, Math.floor(baseStock / foundColors.length)),
        image: product.image || null,
        colorCode: c.colorCode,
        swatchType: c.swatchType
      }));
    }

    if (Array.isArray(variants) && variants.length === 1 && variants[0].name) {
      const vName = variants[0].name;
      const vUpper = vName.toUpperCase();
      let colorCode = null;
      let swatchType = null;
      if (vUpper.includes('HITAM') || vUpper.includes('BLACK')) { colorCode = '#18181b'; swatchType = 'dark'; }
      else if (vUpper.includes('TRANSPARAN') || vUpper.includes('TRANSPARANT') || vUpper.includes('BENING')) { colorCode = '#e2e8f0'; swatchType = 'transparan'; }
      else if (vUpper.includes('PUTIH') || vUpper.includes('WHITE')) { colorCode = '#ffffff'; swatchType = 'white'; }

      return [{
        name: vName,
        price: Number(variants[0].price) || basePrice,
        originalPrice: variants[0].originalPrice || origPrice,
        stock: Number(variants[0].stock) || baseStock,
        image: variants[0].image || product.image || null,
        colorCode,
        swatchType
      }];
    }

    return [{
      name: 'STANDAR ORIGINAL',
      price: basePrice,
      originalPrice: origPrice,
      stock: baseStock,
      image: product.image || null,
      colorCode: '#0284c7'
    }];
  },

  async openProductDetail(productId) {
    let product = this.products.find(p => p.id === productId);
    if (!product && window.PasarinAPI) {
      try {
        const res = await PasarinAPI.getProductById(productId);
        if (res && res.success && res.data) product = res.data;
      } catch (e) {}
    }
    if (!product) {
      if (this.showToast) this.showToast('Produk tidak ditemukan atau sedang nonaktif.', 'error');
      return;
    }

    try {
      const targetHash = `#/product/${encodeURIComponent(product.id)}`;
      if (window.location.hash !== targetHash) {
        history.replaceState(null, '', targetHash);
      }
    } catch (e) {}

    this._activeDetailProduct = product;
    this._activeDetailQty = 1;

    // Normalisasi & Ekstraksi Variasi Produk
    const variants = this.extractProductVariants(product);
    product.variants = variants;

    // Hitung range harga jika varian memiliki rentang harga berbeda (Dideklarasikan sebelum digunakan!)
    const variantPrices = variants.map(v => Number(v.price) || Number(product.price));
    const minPrice = Math.min(...variantPrices);
    const maxPrice = Math.max(...variantPrices);
    const hasPriceRange = minPrice !== maxPrice;

    // Default pilih varian pertama jika tidak ada variasi ganda dengan harga berbeda
    const firstVariant = variants[0];
    this._activeDetailVariant = hasPriceRange ? null : firstVariant;

    const priceDisplay = hasPriceRange 
      ? `${this.formatRupiah(minPrice)} - ${this.formatRupiah(maxPrice)}`
      : this.formatRupiah(firstVariant.price || product.price);

    const origPriceDisplay = firstVariant.originalPrice 
      ? this.formatRupiah(firstVariant.originalPrice)
      : (product.originalPrice ? this.formatRupiah(product.originalPrice) : '');

    // State ketersediaan foto produk
    const hasPhoto = Boolean(product.image);
    const gallery = (product.images && product.images.length > 0) ? product.images : (hasPhoto ? [product.image] : []);

    const modalId = 'product-detail-modal';
    let modal = document.getElementById(modalId);
    if (!modal) {
      modal = document.createElement('div');
      modal.id = modalId;
      modal.className = 'pasarin-modal-overlay';
      modal.onclick = (e) => {
        if (e.target === modal) PasarinApp.closeProductDetail();
      };
      document.body.appendChild(modal);
    }

    // Format jumlah terjual
    const soldNum = Number(product.soldCount) || 0;
    const soldFormatted = soldNum > 0
      ? (soldNum >= 1000 ? (soldNum / 1000).toFixed(1).replace('.0', '') + 'RB+' : `${soldNum}/bln`)
      : '0';

    // Label Variasi (Warna, Model, Ukuran, dll)
    let variantLabel = 'Pilihan Varian';
    const allVarNames = variants.map(v => (v.name || '').toUpperCase()).join(' ');
    if (allVarNames.includes('HITAM') || allVarNames.includes('PUTIH') || allVarNames.includes('TRANSPARAN') || allVarNames.includes('TRANSPARANT') || allVarNames.includes('BIRU') || allVarNames.includes('KUNING') || allVarNames.includes('MERAH') || allVarNames.includes('HIJAU') || allVarNames.includes('GOLD')) {
      variantLabel = 'Warna';
    } else if (allVarNames.includes('GB') || allVarNames.includes('ML') || allVarNames.includes('GR') || allVarNames.includes('MM') || allVarNames.includes('CM')) {
      variantLabel = 'Ukuran';
    } else if (allVarNames.includes('SAMSUNG') || allVarNames.includes('IPHONE') || allVarNames.includes('XIAOMI') || allVarNames.includes('OPPO') || allVarNames.includes('REALME') || allVarNames.includes('VIVO')) {
      variantLabel = 'Model HP';
    }

    modal.innerHTML = `
      <div class="pasarin-modal-card modal-detail-card-shopee">
        <!-- Close Button -->
        <button class="pasarin-modal-close" onclick="PasarinApp.closeProductDetail()" aria-label="Tutup Detail Produk">&times;</button>

        <!-- Breadcrumb Bar (168 Part) -->
        <div class="shopee-breadcrumb-bar">
          <a href="#/" onclick="PasarinApp.closeProductDetail()">168 Part</a>
          <span class="bc-sep">&gt;</span>
          <a href="#/search?category=${encodeURIComponent(product.category || 'Alat Servis & Blower')}" onclick="PasarinApp.closeProductDetail()">Handphone &amp; Aksesoris</a>
          <span class="bc-sep">&gt;</span>
          <a href="#/search?category=${encodeURIComponent(product.category || 'Alat Servis & Blower')}" onclick="PasarinApp.closeProductDetail()">${product.category || 'Handphone &amp; Aksesoris Lainnya'}</a>
          <span class="bc-sep">&gt;</span>
          <span class="bc-current" title="${product.name}">${product.name}</span>
        </div>

        <!-- Shopee Main Product Layout -->
        <div class="shopee-main-product-layout">
          <!-- Kiri: Galeri Foto Produk -->
          <div class="shopee-gallery-col">
            <div class="shopee-main-media-wrap">
              <img id="shopee-main-product-img" src="${hasPhoto ? product.image : 'images/product-placeholder.svg'}" alt="${product.name}" onerror="this.onerror=null; this.src='images/product-placeholder.svg';">
            </div>

            <!-- Thumbnail Strip (Foto Utama & Varian Unik) -->
            <div class="shopee-thumbnail-strip">
              ${hasPhoto ? `
                <button type="button" class="shopee-thumb-btn active" title="Foto Utama: ${product.name}" onclick="const img=document.getElementById('shopee-main-product-img'); if(img) img.src='${product.image}';" style="background:#f8fafc; border:1px solid #ee4d2d;">
                  <img src="${product.image}" alt="${product.name}" style="width:100%; height:100%; object-fit:cover;">
                </button>
              ` : ''}
              ${variants.filter(v => v.image && v.image !== product.image).map((v) => `
                <button type="button" class="shopee-thumb-btn" 
                  title="Lihat Varian: ${v.name}"
                  onclick="PasarinApp.selectVariantByName('${v.name.replace(/'/g, "\\'")}')"
                  style="display:flex; flex-direction:column; align-items:center; justify-content:center; background:#f8fafc; border:1px solid #e2e8f0; position:relative;">
                  <img src="${v.image}" alt="${v.name}" style="width:100%; height:100%; object-fit:cover;">
                  <span class="thumb-variant-label" style="font-size:8.5px; max-width:60px;">${v.name}</span>
                </button>
              `).join('')}
            </div>

            <!-- Share & Favorit Row -->
            <div class="shopee-share-fav-row">
              <div class="shopee-share-group">
                <span style="font-size:12px; color:#666;">Share:</span>
                <span class="shopee-social-icon" title="Bagikan ke WhatsApp" style="background:#25d366; color:#fff; cursor:pointer;" onclick="PasarinApp.shareProduct('whatsapp')">💬</span>
                <span class="shopee-social-icon" title="Bagikan ke Facebook" style="background:#1877f2; color:#fff; cursor:pointer;" onclick="PasarinApp.shareProduct('facebook')">f</span>
                <span class="shopee-social-icon" title="Bagikan ke Twitter / X" style="background:#000000; color:#fff; cursor:pointer;" onclick="PasarinApp.shareProduct('twitter')">𝕏</span>
                <button type="button" onclick="PasarinApp.shareProduct('copy')" title="Salin Link Produk" style="background:#fff5f1; color:#ee4d2d; border:1px solid #fecdd3; border-radius:999px; padding:3px 10px; font-size:11.5px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:4px; margin-left:4px;">
                  🔗 Salin Link
                </button>
              </div>
              <button type="button" class="shopee-btn-favorite" onclick="PasarinApp.toggleDetailFavorite(this)">
                <span class="fav-icon">🤍</span>
                <span class="fav-text">Favorit (${product.favoriteCount || 189})</span>
              </button>
            </div>
          </div>

          <!-- Kanan: Info Produk & Variasi -->
          <div class="shopee-info-col">
            <!-- Badge Star & Title -->
            <div class="shopee-prod-badge-title">
              ${product.isConsignment ? '<span class="badge-shopee-star-plus" style="background:#0284c7; padding:2px 8px; border-radius:2px; font-weight:700;">🛡️ QC Pass 168 Parts</span>' : '<span class="badge-shopee-star-plus" style="background:#ee4d2d; padding:2px 8px; border-radius:2px; font-weight:700;">Star</span>'}
              <h1 class="shopee-product-heading">${product.name}</h1>
            </div>
            ${product.isConsignment ? `
              <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:6px; padding:8px 12px; margin:8px 0 12px; display:flex; align-items:center; gap:8px;">
                <span style="font-size:20px;">🛡️</span>
                <div style="font-size:12px; color:#166534; line-height:1.4;">
                  <b>Titip Jual Resmi Member 168 Parts (Terverifikasi QC Toko Offline Surabaya)</b><br>
                  Fisik & fungsional diperiksa teknisi 168 Parts sebelum dikirim ke pembeli.
                </div>
              </div>
            ` : ''}

            <!-- Ratings, Reviews, Sold Count (Persis Screenshot: 4.9 ★★★★★ 672 Penilaian 2RB+ Terjual) -->
            <div class="shopee-meta-stats-row">
              <div class="meta-rating-box">
                <span class="meta-rating-num" style="color:#ee4d2d; font-size:16px; font-weight:700; border-bottom:1px solid #ee4d2d;">${product.rating || '4.9'}</span>
                <span class="meta-rating-stars" style="color:#ee4d2d; font-size:14px; margin-left:4px;">★★★★★</span>
              </div>
              <span class="meta-stat-sep">|</span>
              <div class="meta-stat-item">
                <strong style="border-bottom:1px solid #222; padding-bottom:1px;">${product.reviewCount || (soldNum > 0 ? Math.max(1, Math.round(soldNum * 0.7)) : 0)}</strong> Penilaian
              </div>
              <span class="meta-stat-sep">|</span>
              <div class="meta-stat-item">
                <strong style="border-bottom:1px solid #222; padding-bottom:1px;">${soldFormatted}</strong> Terjual
              </div>
              <button type="button" class="btn-report-link" onclick="PasarinApp.showReportToast()">Laporkan</button>
            </div>

            <!-- Shopee Price Banner (Persis Screenshot) -->
            <div class="shopee-price-banner" style="background:#fafafa; border-radius:3px; padding:18px 20px;">
              ${origPriceDisplay ? `<span class="price-strikethrough-shopee" id="detail-original-price">${origPriceDisplay}</span>` : '<span class="price-strikethrough-shopee" id="detail-original-price" style="display:none;"></span>'}
              <span class="price-main-shopee" id="detail-current-price" style="color:#ee4d2d; font-size:30px; font-weight:600;">${priceDisplay}</span>
              ${product.discountPercent ? `<span class="price-discount-pill-shopee" id="detail-discount-tag" style="background:#ee4d2d;">${product.discountPercent}% OFF</span>` : '<span class="price-discount-pill-shopee" id="detail-discount-tag" style="display:none;"></span>'}
            </div>

            <!-- Field: Pengiriman (Persis Screenshot) -->
            <div class="shopee-row-field">
              <div class="field-label-shopee">Pengiriman</div>
              <div class="field-value-shopee">
                <div style="display:flex; align-items:center; gap:8px; font-weight:600; color:#059669;">
                  <span>🚚 Besok (Pesan sebelum 09:00)</span>
                  <span style="color:#94a3b8; font-size:12px;">&rsaquo;</span>
                </div>
                <div style="font-size:12px; color:#64748b; margin-top:3px;">
                  Dapatkan Voucher s/d Rp10.000 jika pesanan terlambat
                </div>
                <div style="font-size:12px; color:#0f172a; margin-top:4px;">
                  Ongkos Kirim: <strong style="color:#059669;">Rp0 (Gratis Ongkir 168 Part)</strong>
                </div>
              </div>
            </div>

            <!-- Field: Jaminan 168 Part -->
            <div class="shopee-row-field">
              <div class="field-label-shopee">Jaminan 168 Part</div>
              <div class="field-value-shopee" style="display:flex; align-items:center; gap:6px; color:#475569;">
                <span style="color:#ee4d2d;">🛡️</span>
                <span>Bebas Pengembalian / Garansi Resmi 168 Part</span>
                <span style="color:#94a3b8; font-size:11px;">▾</span>
              </div>
            </div>

            <!-- Field: Varian / Warna (PERSIS SHOPEE SCREENSHOT) -->
            <div class="shopee-row-field" style="margin-top:6px;">
              <div class="field-label-shopee">${variantLabel}</div>
              <div class="field-value-shopee variant-chips-grid" id="shopee-variants-list">
                ${variants.map((v, idx) => {
                  const vImg = v.image || product.image || 'images/product-placeholder.svg';
                  const fallbackImg = product.image || 'images/product-placeholder.svg';
                  const safeNameAttr = String(v.name || 'STANDAR').replace(/"/g, '&quot;');
                  const swatchEl = `<img src="${vImg}" class="chip-thumb-mini" alt="${safeNameAttr}" onerror="this.onerror=null; this.src='${fallbackImg}';">`;

                  return `
                    <button type="button" 
                      class="shopee-variant-chip ${(!hasPriceRange && idx === 0) ? 'active' : ''}" 
                      data-variant-idx="${idx}"
                      data-name="${safeNameAttr}" 
                      data-price="${v.price || product.price}" 
                      data-original-price="${v.originalPrice || ''}"
                      data-stock="${v.stock || 49}"
                      data-image="${String(vImg).replace(/"/g, '&quot;')}"
                      onclick="PasarinApp.selectProductVariant(this)">
                      ${swatchEl}
                      <span>${v.name}</span>
                      <span class="chip-check-corner">✓</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- Field: Kuantitas (Persis Screenshot) -->
            <div class="shopee-row-field" style="margin-top:8px;">
              <div class="field-label-shopee">Kuantitas</div>
              <div class="field-value-shopee">
                <div class="shopee-qty-group">
                  <div class="shopee-stepper-box">
                    <button type="button" onclick="PasarinApp.changeDetailQty(-1)" aria-label="Kurang">&minus;</button>
                    <input type="text" id="detail-qty-input" value="1" readonly>
                    <button type="button" onclick="PasarinApp.changeDetailQty(1)" aria-label="Tambah">&plus;</button>
                  </div>
                  <span class="shopee-stock-note" id="detail-stock-count">Tersedia ${firstVariant.stock || product.stock || 49}</span>
                </div>
              </div>
            </div>

            <!-- Tombol Aksi Shopee CTA (Persis Screenshot) -->
            <div class="shopee-cta-buttons" style="margin-top:28px;">
              <button type="button" class="btn-shopee-cart-outline" onclick="PasarinApp.handleAddCartFromDetail(this)" style="background:#ffefe9; border-color:#ee4d2d; color:#ee4d2d;">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="9" cy="21" r="1"></circle>
                  <circle cx="20" cy="21" r="1"></circle>
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                </svg>
                Masukkan Keranjang
              </button>
              <button type="button" class="btn-shopee-buy-solid" onclick="PasarinApp.handleBuyNowFromDetail(this)" style="background:#ee4d2d;">
                Beli Sekarang
              </button>
            </div>
          </div>
        </div>

        <!-- Spesifikasi & Deskripsi Produk (Shopee Bottom Section) -->
        <div class="shopee-tabs-card">
          <h3 class="shopee-section-title">SPESIFIKASI PRODUK</h3>
          <div class="shopee-specs-grid">
            <div class="spec-key">Kategori</div>
            <div class="spec-val">168 Part &gt; Handphone &amp; Aksesoris &gt; ${product.category || 'Sparepart &amp; Alat Servis'}</div>

            <div class="spec-key">Merek / Seri</div>
            <div class="spec-val">${product.brand || (product.name.toUpperCase().includes('LANRUI') ? 'LanRui Official' : '168 Part Original')}</div>

            <div class="spec-key">Kondisi</div>
            <div class="spec-val">Baru (100% Brand New Grade Original)</div>

            <div class="spec-key">Masa Garansi</div>
            <div class="spec-val">Garansi Tes 7 Hari (Segel Utuh &amp; Tidak Cacat Fisik)</div>

            <div class="spec-key">Dikirim Dari</div>
            <div class="spec-val">Kota Surabaya, Jawa Timur, Indonesia</div>

            <div class="spec-key">Stok Gudang</div>
            <div class="spec-val" id="spec-stock-val">${product.stock || 500} unit</div>
          </div>

          <h3 class="shopee-section-title" style="border-top:1px solid #f0f0f0;">DESKRIPSI PRODUK</h3>
          <div class="shopee-desc-content" id="detail-desc-content">${(product.description || 'Memuat deskripsi lengkap produk...').replace(/\n/g, '<br>')}</div>
        </div>
      </div>
    `;

    modal.classList.add('active');

    if (!product.description && window.PasarinAPI) {
      window.PasarinAPI.request(`/products/${encodeURIComponent(product.id)}`).then(res => {
        if (res && res.success && res.data && res.data.description) {
          product.description = res.data.description;
          const descEl = document.getElementById('detail-desc-content');
          if (descEl && this._activeDetailProduct && this._activeDetailProduct.id === product.id) {
            descEl.innerHTML = res.data.description.replace(/\n/g, '<br>');
          }
        } else {
          const descEl = document.getElementById('detail-desc-content');
          if (descEl && !product.description) {
            descEl.textContent = 'Produk kualitas terbaik dengan jaminan original dan garansi terpercaya di 168 Parts Surabaya.';
          }
        }
      }).catch(() => {});
    }
  },

  closeProductDetail() {
    const modal = document.getElementById('product-detail-modal');
    if (modal) modal.classList.remove('active');
  },

  selectVariantByName(varName) {
    if (!varName) return;
    const chips = document.querySelectorAll('.shopee-variant-chip');
    for (const c of chips) {
      if (c.getAttribute('data-name') === varName) {
        this.selectProductVariant(c);
        break;
      }
    }
  },

  getProductShareUrl(product) {
    const p = product || this._activeDetailProduct;
    if (!p || !p.id) return window.location.href;
    return `${window.location.origin}/#/product/${encodeURIComponent(p.id)}`;
  },

  shareProduct(platform) {
    const url = this.getProductShareUrl();
    const title = this._activeDetailProduct?.name || 'Produk 168 Parts';
    const text = `${title} - 168 Part Official Store\n${url}`;

    if (platform === 'whatsapp') {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
      return;
    }
    if (platform === 'facebook') {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank', 'noopener');
      return;
    }
    if (platform === 'twitter') {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`, '_blank', 'noopener');
      return;
    }
    if (platform === 'native' && navigator.share) {
      navigator.share({ title, text: title, url }).catch(() => {});
      return;
    }

    const copyDone = () => {
      if (this.showToast) {
        this.showToast('🔗 Link produk berhasil disalin! Siap dibagikan.', 'success');
      }
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(copyDone).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = url;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        copyDone();
      });
    } else {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      copyDone();
    }
  },

  selectProductVariant(chipEl) {
    if (!chipEl || !this._activeDetailProduct) return;

    // Set class active
    const parent = chipEl.parentElement;
    if (parent) {
      parent.querySelectorAll('.shopee-variant-chip').forEach(c => c.classList.remove('active'));
    }
    chipEl.classList.add('active');

    // Baca data varian
    const name = chipEl.getAttribute('data-name');
    const price = Number(chipEl.getAttribute('data-price')) || this._activeDetailProduct.price;
    const origPrice = Number(chipEl.getAttribute('data-original-price')) || 0;
    const stock = Number(chipEl.getAttribute('data-stock')) || 49;
    const vImage = chipEl.getAttribute('data-image');

    this._activeDetailVariant = { name, price, originalPrice: origPrice, stock, image: vImage };

    // Update foto utama produk jika varian memiliki foto
    const mainImgEl = document.getElementById('shopee-main-product-img');
    if (mainImgEl && vImage) {
      mainImgEl.onerror = () => {
        mainImgEl.onerror = null;
        mainImgEl.src = this._activeDetailProduct.image || 'images/product-placeholder.svg';
      };
      mainImgEl.src = vImage;
    }

    // Update harga yang tampil seketika
    const currentPriceEl = document.getElementById('detail-current-price');
    if (currentPriceEl) {
      currentPriceEl.textContent = this.formatRupiah(price);
    }

    // Update harga coret
    const origPriceEl = document.getElementById('detail-original-price');
    if (origPriceEl) {
      if (origPrice && origPrice > price) {
        origPriceEl.textContent = this.formatRupiah(origPrice);
        origPriceEl.style.display = 'inline';
      } else {
        origPriceEl.style.display = 'none';
      }
    }

    // Update stok
    const stockEl = document.getElementById('detail-stock-count');
    if (stockEl) {
      stockEl.textContent = `Tersedia ${stock}`;
    }

    // Clamp quantity jika kuantitas saat ini melebihi stok
    const qtyInput = document.getElementById('detail-qty-input');
    if (qtyInput) {
      let curQty = parseInt(qtyInput.value, 10) || 1;
      if (curQty > stock) {
        curQty = stock;
        qtyInput.value = curQty;
        this._activeDetailQty = curQty;
      }
    }

    // Update thumbnail strip jika ada
    const strip = document.querySelector('.shopee-thumbnail-strip');
    if (strip) {
      strip.querySelectorAll('.shopee-thumb-btn').forEach(btn => {
        const title = btn.getAttribute('title') || '';
        if (title.includes(name)) {
          btn.classList.add('active');
          btn.style.borderColor = '#ee4d2d';
        } else {
          btn.classList.remove('active');
          btn.style.borderColor = '#e2e8f0';
        }
      });
    }
  },

  changeDetailQty(delta) {
    const qtyInput = document.getElementById('detail-qty-input');
    if (!qtyInput) return;

    let cur = parseInt(qtyInput.value, 10) || 1;
    const maxStock = this._activeDetailVariant?.stock || this._activeDetailProduct?.stock || 49;

    cur += delta;
    if (cur < 1) cur = 1;
    if (cur > maxStock) cur = maxStock;

    qtyInput.value = cur;
    this._activeDetailQty = cur;
  },

  switchDetailThumb(imgUrl, btnEl) {
    const mainImg = document.getElementById('shopee-main-product-img');
    if (mainImg) mainImg.src = imgUrl;

    if (btnEl && btnEl.parentElement) {
      btnEl.parentElement.querySelectorAll('.shopee-thumb-btn').forEach(b => b.classList.remove('active'));
      btnEl.classList.add('active');
    }
  },

  toggleDetailFavorite(btnEl) {
    if (!btnEl) return;
    const isFav = btnEl.classList.toggle('active');
    const icon = btnEl.querySelector('.fav-icon');
    const text = btnEl.querySelector('.fav-text');
    let count = (this._activeDetailProduct?.favoriteCount || 189);

    if (isFav) {
      count++;
      if (icon) icon.textContent = '❤️';
      if (text) text.textContent = `Favorit (${count})`;
      if (window.PasarinApp?.showToast) {
        window.PasarinApp.showToast('❤️ Dimasukkan ke daftar Favorit Anda');
      }
    } else {
      if (icon) icon.textContent = '🤍';
      if (text) text.textContent = `Favorit (${count})`;
    }
  },

  handleAddCartFromDetail(btnEl) {
    if (!this._activeDetailProduct) return;
    const product = this._activeDetailProduct;
    const variants = product.variants || [];

    if (!this._activeDetailVariant && variants.length > 1) {
      if (window.PasarinApp?.showToast) {
        window.PasarinApp.showToast('Silakan pilih salah satu variasi produk terlebih dahulu');
      } else {
        alert('Silakan pilih salah satu variasi produk terlebih dahulu');
      }
      const chipsBox = document.getElementById('shopee-variants-list');
      if (chipsBox) {
        chipsBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    const qty = this._activeDetailQty || 1;
    const variantName = this._activeDetailVariant?.name || (variants[0]?.name) || 'STANDAR ORIGINAL';

    // 0. Wajib Masuk atau Daftar Member Terlebih Dahulu
    if (!window.PasarinAuth?.isLoggedIn()) {
      if (window.showToast) {
        window.showToast('Silakan masuk atau daftar sebagai member terlebih dahulu!', 'warning');
      }
      window.PasarinAuth?.openAuthModal('cart', {
        action: 'add_to_cart',
        productId: product.id,
        quantity: qty,
        variation: variantName,
        originEl: btnEl
      });
      return;
    }

    if (window.PasarinCart) {
      window.PasarinCart.addToCart(product.id, qty, variantName, btnEl);
    }
  },

  async handleBuyNowFromDetail(btnEl) {
    if (!this._activeDetailProduct) return;
    const product = this._activeDetailProduct;
    const variants = product.variants || [];

    if (!this._activeDetailVariant && variants.length > 1) {
      if (window.PasarinApp?.showToast) {
        window.PasarinApp.showToast('Silakan pilih salah satu variasi produk terlebih dahulu');
      } else {
        alert('Silakan pilih salah satu variasi produk terlebih dahulu');
      }
      const chipsBox = document.getElementById('shopee-variants-list');
      if (chipsBox) {
        chipsBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    const qty = this._activeDetailQty || 1;
    const variantName = this._activeDetailVariant?.name || (variants[0]?.name) || 'STANDAR ORIGINAL';

    // 0. Wajib Masuk atau Daftar Member Terlebih Dahulu
    if (!window.PasarinAuth?.isLoggedIn()) {
      if (window.showToast) {
        window.showToast('Silakan masuk atau daftar sebagai member terlebih dahulu!', 'warning');
      }
      window.PasarinAuth?.openAuthModal('buy_now', {
        action: 'buy_now',
        productId: product.id,
        quantity: qty,
        variation: variantName,
        originEl: btnEl
      });
      return;
    }

    if (window.PasarinCart) {
      await window.PasarinCart.addToCart(product.id, qty, variantName, btnEl);
      this.closeProductDetail();
      window.PasarinCart.handleCheckoutClick();
    }
  },

  showReportToast() {
    alert('Terima kasih. Laporan Anda telah dicatat oleh sistem moderasi 168 Parts.');
  },


  /* ---------- MODAL RIWAYAT PESANAN ---------- */
  async openOrdersModal() {
    const modalId = 'orders-history-modal';
    let modal = document.getElementById(modalId);
    if (!modal) {
      modal = document.createElement('div');
      modal.id = modalId;
      modal.className = 'pasarin-modal-overlay';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="pasarin-modal-card" style="max-width: 650px;">
        <div class="pasarin-modal-header">
          <h3>Riwayat Pesanan Saya</h3>
          <button class="pasarin-modal-close" onclick="document.getElementById('${modalId}').classList.remove('active')">&times;</button>
        </div>
        <div class="pasarin-modal-body" id="orders-modal-body">
          <div style="text-align: center; padding: 30px;">Memuat riwayat pesanan...</div>
        </div>
      </div>
    `;
    modal.classList.add('active');

    const res = await PasarinAPI.getMyOrders();
    const body = modal.querySelector('#orders-modal-body');

    if (res && res.success && res.data && res.data.length > 0) {
      body.innerHTML = res.data.map(ord => {
        const isArrived = (ord.status === 'Sampai di Tujuan' || ord.status === 'Selesai');
        const arrivedDateText = ord.arrivedAt 
          ? new Date(ord.arrivedAt).toLocaleDateString('id-ID', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })
          : new Date(ord.updatedAt || ord.createdAt).toLocaleDateString('id-ID', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });

        let returnButtonHtml = '';
        if (isArrived) {
          if (ord.returnStatus === 'pending') {
            returnButtonHtml = `
              <button type="button" onclick="document.getElementById('${modalId}').classList.remove('active'); window.location.hash='#/order/return?id=${ord.id}';" style="background:#fef3c7; color:#b45309; border:1px solid #fde68a; padding:6px 12px; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
                <span>⏳</span>
                <span>Retur Sedang Ditinjau Admin &rsaquo;</span>
              </button>
            `;
          } else if (ord.returnStatus === 'approved') {
            returnButtonHtml = `
              <button type="button" onclick="document.getElementById('${modalId}').classList.remove('active'); window.location.hash='#/order/return?id=${ord.id}';" style="background:#ecfdf5; color:#047857; border:1px solid #a7f3d0; padding:6px 12px; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
                <span>✅</span>
                <span>Retur Disetujui (Lihat Detail) &rsaquo;</span>
              </button>
            `;
          } else if (ord.returnStatus === 'rejected') {
            returnButtonHtml = `
              <button type="button" onclick="document.getElementById('${modalId}').classList.remove('active'); window.location.hash='#/order/return?id=${ord.id}';" style="background:#fff5f1; color:#ee4d2d; border:1px solid #fecdd3; padding:6px 12px; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
                <span>❌</span>
                <span>Retur Ditolak (Lihat Alasan) &rsaquo;</span>
              </button>
            `;
          } else {
            returnButtonHtml = `
              <button type="button" onclick="document.getElementById('${modalId}').classList.remove('active'); window.location.hash='#/order/return?id=${ord.id}';" style="background:#ee4d2d; color:#ffffff; border:none; padding:7px 14px; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:6px; box-shadow:0 2px 6px rgba(238, 77, 45,0.25);">
                <span>🔄</span>
                <span>Ajukan Pengembalian Barang</span>
              </button>
            `;
          }
        }

        return `
          <div class="order-history-card" style="background:#ffffff; border:1px solid #e2e8f0; border-radius:10px; padding:16px; margin-bottom:14px; box-shadow:0 1px 3px rgba(0,0,0,0.05);">
            <div class="order-header-line" style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; padding-bottom:8px; border-bottom:1px solid #f1f5f9;">
              <div>
                <span style="font-weight:800; color:#1e293b;">No. Pesanan:</span>
                <span style="font-weight:700; color:#ee4d2d;">${ord.id}</span>
              </div>
              <span class="badge-status" style="background:${isArrived ? '#ecfdf5' : '#eff6ff'}; color:${isArrived ? '#047857' : '#1d4ed8'}; border:1px solid ${isArrived ? '#a7f3d0' : '#bfdbfe'}; padding:3px 10px; border-radius:12px; font-size:11.5px; font-weight:700;">
                ${isArrived ? '📦 ' + ord.status : '🚚 ' + ord.status}
              </span>
            </div>

            <div class="order-items-list" style="margin-bottom:12px;">
              ${(ord.items || []).map(it => `
                <div class="order-item-row" style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:6px; color:#334155;">
                  <span>${it.name} <span style="color:#64748b;">(x${it.quantity})</span></span>
                  <strong>${this.formatRupiah(it.price * it.quantity)}</strong>
                </div>
              `).join('')}
            </div>

            <!-- Panel Pelacakan Status & Tanggal Sampai -->
            ${isArrived ? `
              <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:8px; padding:10px 14px; margin-bottom:12px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
                <div>
                  <div style="font-size:12.5px; font-weight:800; color:#15803d; display:flex; align-items:center; gap:6px;">
                    <span>✅</span>
                    <span>Pesanan Sudah Sampai di Tujuan</span>
                  </div>
                  <div style="font-size:11.5px; color:#166534; margin-top:2px;">
                    Tiba pada: <b>${arrivedDateText} WIB</b>
                  </div>
                </div>
                <div>
                  ${returnButtonHtml}
                </div>
              </div>
            ` : `
              <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:8px 12px; margin-bottom:12px; font-size:11.5px; color:#64748b; display:flex; align-items:center; gap:6px;">
                <span>🚚</span>
                <span>Paket sedang dalam perjalanan ekspedisi ke alamat tujuan.</span>
              </div>
            `}

            <div class="order-footer-line" style="display:flex; align-items:center; justify-content:space-between; pt:8px; border-top:1px dashed #e2e8f0; font-size:12px; color:#64748b;">
              <small>Metode: <b>${ord.paymentMethod || 'Transfer'}</b> • ${new Date(ord.createdAt).toLocaleDateString('id-ID')}</small>
              <div>Total: <strong style="color:#ee4d2d; font-size:15px; font-weight:800;">${this.formatRupiah(ord.totalAmount)}</strong></div>
            </div>
          </div>
        `;
      }).join('');
    } else {
      body.innerHTML = `
        <div style="text-align: center; padding: 40px 20px;">
          <div style="font-size: 40px; margin-bottom: 12px;">📦</div>
          <h4>Belum Ada Pesanan</h4>
          <p style="color: #64748b;">Pesanan yang Anda buat akan muncul di sini.</p>
        </div>
      `;
    }
  },

  /* =========================================================
     LANDING PAGE PENGEMBALIAN BARANG (#/order/return)
     Syarat: 1 Video Wajib (Max 100MB), Min. 2 Foto Wajib (Max 5 Foto, Max 5MB/foto), Alasan
     ========================================================= */
  returnState: {
    orderId: null,
    video: null,
    photos: [null, null, null, null, null],
    reason: ''
  },

  async renderReturnLandingPage(orderId) {
    const container = document.getElementById('return-view-content');
    if (!container) return;

    container.innerHTML = `
      <div style="text-align:center; padding:50px 20px; background:#ffffff; border-radius:12px; border:1px solid #e2e8f0;">
        <div style="font-size:32px; margin-bottom:10px;">⏳</div>
        <h3 style="color:#0f172a; font-size:16px;">Memeriksa status pesanan & pengembalian...</h3>
      </div>
    `;

    const ordersRes = await PasarinAPI.getMyOrders();
    const orders = (ordersRes && ordersRes.success && ordersRes.data) ? ordersRes.data : [];
    const order = orders.find(o => o.id === orderId) || (orders.length > 0 ? orders[0] : null);

    if (!order) {
      container.innerHTML = `
        <div style="text-align:center; padding:50px 20px; background:#ffffff; border-radius:14px; border:1px solid #e2e8f0; box-shadow:0 2px 8px rgba(0,0,0,0.05);">
          <div style="font-size:48px; margin-bottom:14px;">📦</div>
          <h2 style="font-size:18px; font-weight:800; color:#0f172a; margin-bottom:8px;">Pesanan Tidak Ditemukan</h2>
          <p style="font-size:13px; color:#64748b; margin-bottom:20px; max-width:440px; margin-left:auto; margin-right:auto;">
            Pilih pesanan yang sudah berstatus <b>Sampai di Tujuan</b> dari riwayat pesanan Anda untuk mengajukan garansi retur sparepart.
          </p>
          <button type="button" onclick="PasarinApp.openOrdersModal()" style="background:#ee4d2d; color:#ffffff; border:none; padding:10px 22px; border-radius:8px; font-weight:700; font-size:13px; cursor:pointer;">
            Buka Riwayat Pesanan Saya
          </button>
        </div>
      `;
      return;
    }

    this.returnState.orderId = order.id;
    this.returnState.video = null;
    this.returnState.photos = [null, null, null, null, null];
    this.returnState.reason = '';

    const returnCheck = await PasarinAPI.getOrderReturn(order.id);
    const existingReturn = (returnCheck && returnCheck.success && returnCheck.data) ? returnCheck.data : null;

    if (existingReturn) {
      this.renderReturnStatusCard(container, order, existingReturn);
      return;
    }

    this.renderReturnForm(container, order);
  },

  renderReturnStatusCard(container, order, ret) {
    const statusColor = ret.status === 'Disetujui' ? '#059669' : (ret.status === 'Ditolak' ? '#ee4d2d' : '#d97706');
    const statusBg = ret.status === 'Disetujui' ? '#ecfdf5' : (ret.status === 'Ditolak' ? '#fff5f1' : '#fef3c7');
    const statusBorder = ret.status === 'Disetujui' ? '#a7f3d0' : (ret.status === 'Ditolak' ? '#fecdd3' : '#fde68a');

    const photoList = Array.isArray(ret.photos) ? ret.photos : [];
    const dateFormatted = new Date(ret.createdAt || Date.now()).toLocaleDateString('id-ID', {
      day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    container.innerHTML = `
      <div style="background:#ffffff; border-radius:14px; border:1px solid #e2e8f0; padding:28px; box-shadow:0 4px 16px rgba(0,0,0,0.05); margin-bottom:24px;">
        
        <!-- Status Banner -->
        <div style="background:${statusBg}; border:1px solid ${statusBorder}; border-radius:10px; padding:18px 20px; margin-bottom:24px; display:flex; align-items:flex-start; gap:14px;">
          <div style="font-size:28px; line-height:1;">
            ${ret.status === 'Disetujui' ? '✅' : (ret.status === 'Ditolak' ? '❌' : '⏳')}
          </div>
          <div>
            <div style="font-size:16px; font-weight:800; color:${statusColor}; margin-bottom:4px;">
              Status Pengajuan: ${ret.status}
            </div>
            <div style="font-size:13px; color:#475569; line-height:1.5;">
              ${ret.status === 'Disetujui' 
                ? 'Pengajuan pengembalian barang Anda telah disetujui oleh Admin. Silakan kemas sparepart dengan aman dan kirimkan ke pusat retur 168 Parts Surabaya.' 
                : (ret.status === 'Ditolak'
                  ? 'Pengajuan pengembalian belum dapat disetujui. Silakan periksa catatan dari tim verifikator garansi di bawah ini.'
                  : 'Pengajuan pengembalian barang Anda telah masuk ke sistem database dan sedang diverifikasi oleh Tim Garansi 168 Parts.')}
            </div>
            ${ret.adminNotes ? `
              <div style="margin-top:10px; background:#ffffff; border:1px dashed ${statusBorder}; border-radius:6px; padding:10px 14px; font-size:12.5px; color:#1e293b;">
                <b>Catatan Admin 168 Parts:</b> ${ret.adminNotes}
              </div>
            ` : ''}
          </div>
        </div>

        <!-- Rincian Pesanan -->
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:16px 20px; margin-bottom:24px;">
          <h4 style="font-size:14px; font-weight:800; color:#0f172a; margin:0 0 10px 0;">Informasi Pesanan</h4>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:12px; font-size:12.5px; color:#475569;">
            <div>No. Pesanan: <b style="color:#0f172a;">${order.id}</b></div>
            <div>Waktu Pengajuan: <b style="color:#0f172a;">${dateFormatted} WIB</b></div>
            <div>Total Belanja: <b style="color:#ee4d2d;">Rp${Number(order.totalAmount || 0).toLocaleString('id-ID')}</b></div>
          </div>
        </div>

        <!-- Alasan Pengembalian -->
        <div style="margin-bottom:24px;">
          <h4 style="font-size:14px; font-weight:800; color:#0f172a; margin:0 0 8px 0;">Alasan Pengembalian dari Pembeli</h4>
          <div style="background:#ffffff; border:1px solid #cbd5e1; border-radius:8px; padding:14px; font-size:13px; color:#334155; line-height:1.6;">
            ${ret.reason}
          </div>
        </div>

        <!-- Bukti Video -->
        <div style="margin-bottom:24px;">
          <h4 style="font-size:14px; font-weight:800; color:#0f172a; margin:0 0 8px 0;">Bukti Video Unboxing & Tes (1 Video):</h4>
          <div style="background:#f1f5f9; border:1px solid #e2e8f0; border-radius:10px; padding:14px; display:inline-flex; align-items:center; gap:12px;">
            <span style="font-size:24px;">🎥</span>
            <div>
              <div style="font-weight:700; font-size:13px; color:#0f172a;">${ret.video?.name || 'video_unboxing_garansi.mp4'}</div>
              <div style="font-size:11.5px; color:#64748b;">Ukuran: ${ret.video?.size ? (ret.video.size / (1024*1024)).toFixed(1) + ' MB' : 'Terverifikasi'} • Format: Video</div>
            </div>
          </div>
          ${ret.video?.data ? `
            <div style="margin-top:10px; max-width:480px;">
              <video src="${ret.video.data}" controls style="width:100%; border-radius:8px; border:1px solid #cbd5e1; max-height:260px; background:#000000;"></video>
            </div>
          ` : ''}
        </div>

        <!-- Bukti Foto -->
        <div style="margin-bottom:24px;">
          <h4 style="font-size:14px; font-weight:800; color:#0f172a; margin:0 0 8px 0;">Bukti Foto Fisik Produk (${photoList.length} Foto):</h4>
          <div style="display:flex; gap:12px; flex-wrap:wrap;">
            ${photoList.map((p, idx) => `
              <div style="border:1px solid #e2e8f0; border-radius:8px; overflow:hidden; width:110px; height:110px; background:#f8fafc; display:flex; align-items:center; justify-content:center;">
                <img src="${p.data || p.url || p}" alt="Foto Bukti ${idx+1}" style="width:100%; height:100%; object-fit:cover;">
              </div>
            `).join('')}
          </div>
        </div>

        <div style="display:flex; gap:12px; pt:12px; border-top:1px solid #f1f5f9;">
          <button type="button" onclick="PasarinApp.openOrdersModal()" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; padding:10px 18px; border-radius:8px; font-weight:700; font-size:13px; cursor:pointer;">
            &larr; Kembali ke Riwayat Pesanan
          </button>
        </div>

      </div>
    `;
  },

  renderReturnForm(container, order) {
    const arrivedDateText = order.arrivedAt 
      ? new Date(order.arrivedAt).toLocaleDateString('id-ID', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }) + ' WIB'
      : (order.updatedAt ? new Date(order.updatedAt).toLocaleDateString('id-ID', { day:'numeric', month:'short', year:'numeric' }) : 'Hari Ini');

    container.innerHTML = `
      <form id="form-order-return" onsubmit="PasarinApp.handleSubmitReturn(event)" style="background:#ffffff; border-radius:14px; border:1px solid #e2e8f0; padding:28px; box-shadow:0 4px 16px rgba(0,0,0,0.05); margin-bottom:24px;">
        
        <!-- Kartu Rincian Pesanan yang Dikembalikan -->
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:18px 20px; margin-bottom:26px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
            <div>
              <span style="font-size:12px; color:#64748b; font-weight:700; text-transform:uppercase;">Pesanan Terpilih</span>
              <h3 style="font-size:16px; font-weight:800; color:#0f172a; margin:2px 0 0 0;">${order.id}</h3>
            </div>
            <div style="background:#ecfdf5; border:1px solid #a7f3d0; color:#047857; font-size:12px; font-weight:800; padding:4px 12px; border-radius:20px;">
              ✅ Sampai di Tujuan: ${arrivedDateText}
            </div>
          </div>

          <div style="font-size:13px; color:#334155; border-top:1px dashed #cbd5e1; pt:10px; margin-top:10px;">
            <b>Produk yang dibeli:</b>
            <ul style="margin:6px 0 0 0; padding-left:20px; color:#475569; font-size:12.5px;">
              ${(order.items || []).map(it => `<li>${it.name} (${it.quantity}x)</li>`).join('')}
            </ul>
          </div>
        </div>

        <!-- 1. BAGIAN UPLOAD VIDEO (WAJIB, MAX 100 MB) -->
        <div style="margin-bottom:28px;">
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
            <label style="font-size:14px; font-weight:800; color:#0f172a; display:flex; align-items:center; gap:8px;">
              <span>📹</span>
              <span>1. Upload Video Bukti Unboxing & Tes Fungsi</span>
              <span style="background:#fee2e2; color:#ee4d2d; font-size:11px; font-weight:800; padding:2px 8px; border-radius:4px;">WAJIB (1 VIDEO)</span>
            </label>
            <span style="font-size:12px; color:#64748b;">Maksimal 100 MB</span>
          </div>
          <p style="font-size:12px; color:#64748b; margin:0 0 10px 0;">
            Video unboxing utuh tanpa jeda/edit mulai dari paket bersegel dibuka hingga pengetesan sparepart (layar/baterai).
          </p>

          <div id="video-upload-area" style="border:2px dashed #cbd5e1; border-radius:12px; padding:24px; text-align:center; background:#f8fafc; transition:all 0.2s; cursor:pointer;" onclick="document.getElementById('input-return-video').click()">
            <input type="file" id="input-return-video" accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/*" style="display:none;" onchange="PasarinApp.handleVideoSelect(this)">
            
            <div id="video-placeholder">
              <div style="font-size:36px; margin-bottom:8px;">🎥</div>
              <div style="font-size:13.5px; font-weight:700; color:#1e293b; margin-bottom:4px;">Klik untuk Memilih File Video</div>
              <div style="font-size:11.5px; color:#64748b;">Format MP4, MOV, WebM, MKV (Maksimal 100 MB)</div>
            </div>

            <div id="video-preview-box" style="display:none; text-align:left;">
              <div style="display:flex; align-items:center; justify-content:space-between; background:#ffffff; border:1px solid #cbd5e1; border-radius:8px; padding:12px 16px;">
                <div style="display:flex; align-items:center; gap:12px;">
                  <span style="font-size:26px;">🎬</span>
                  <div>
                    <div id="video-filename" style="font-weight:700; font-size:13px; color:#0f172a;">video.mp4</div>
                    <div id="video-filesize" style="font-size:11.5px; color:#059669; font-weight:600;">0 MB • Siap diunggah</div>
                  </div>
                </div>
                <button type="button" onclick="event.stopPropagation(); PasarinApp.removeVideo();" style="background:#fee2e2; color:#dc2626; border:none; padding:6px 12px; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer;">
                  Ganti Video
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. BAGIAN UPLOAD FOTO (MINIMAL 2 FOTO WAJIB, MAKS 5 FOTO, MAX 5 MB/FOTO) -->
        <div style="margin-bottom:28px;">
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; flex-wrap:wrap; gap:8px;">
            <label style="font-size:14px; font-weight:800; color:#0f172a; display:flex; align-items:center; gap:8px;">
              <span>📸</span>
              <span>2. Upload Foto Bukti Kondisi Fisik Sparepart</span>
              <span style="background:#fee2e2; color:#ee4d2d; font-size:11px; font-weight:800; padding:2px 8px; border-radius:4px;">MINIMAL 2 FOTO (WAJIB)</span>
            </label>
            <span style="font-size:12px; color:#64748b;">Maksimal 5 Foto • Maks. 5 MB / foto</span>
          </div>
          <p style="font-size:12px; color:#64748b; margin:0 0 12px 0;">
            Foto tampak depan, tampak belakang, label garansi toko, serta titik kerusakan / fleksibel.
          </p>

          <!-- 5 Slot Grid Foto -->
          <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(140px, 1fr)); gap:12px;">
            ${[0, 1, 2, 3, 4].map(idx => `
              <div class="return-photo-slot" id="slot-photo-${idx}" style="border:2px dashed ${idx < 2 ? '#fca5a5' : '#cbd5e1'}; background:#f8fafc; border-radius:10px; height:140px; display:flex; flex-direction:column; align-items:center; justify-content:center; position:relative; overflow:hidden; cursor:pointer;" onclick="document.getElementById('input-photo-${idx}').click()">
                <input type="file" id="input-photo-${idx}" accept="image/jpeg,image/png,image/webp,image/jpg" style="display:none;" onchange="PasarinApp.handlePhotoSelect(event, ${idx})">
                
                <div id="slot-empty-${idx}" style="text-align:center; padding:10px;">
                  <div style="font-size:24px; margin-bottom:4px;">📷</div>
                  <div style="font-size:11.5px; font-weight:700; color:#1e293b;">Foto ${idx + 1}</div>
                  <div style="font-size:10px; color:${idx < 2 ? '#dc2626' : '#64748b'}; font-weight:${idx < 2 ? '700' : '400'};">
                    ${idx < 2 ? '*Wajib' : 'Opsional'}
                  </div>
                </div>

                <img id="slot-img-${idx}" src="" alt="Preview ${idx + 1}" style="display:none; width:100%; height:100%; object-fit:cover;">
                
                <button type="button" id="slot-del-${idx}" onclick="event.stopPropagation(); PasarinApp.removePhotoSlot(${idx});" style="display:none; position:absolute; top:6px; right:6px; background:rgba(0,0,0,0.65); color:#ffffff; border:none; border-radius:50%; width:24px; height:24px; font-size:12px; cursor:pointer; align-items:center; justify-content:center;">
                  ✕
                </button>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- 3. BAGIAN ALASAN PENGEMBALIAN BARANG -->
        <div style="margin-bottom:28px;">
          <label for="ret-reason-textarea" style="font-size:14px; font-weight:800; color:#0f172a; display:flex; align-items:center; gap:8px; margin-bottom:8px;">
            <span>✍️</span>
            <span>3. Alasan Pengembalian Barang</span>
            <span style="background:#fee2e2; color:#ee4d2d; font-size:11px; font-weight:800; padding:2px 8px; border-radius:4px;">WAJIB</span>
          </label>
          <p style="font-size:12px; color:#64748b; margin:0 0 10px 0;">
            Pilih kategori kendala atau tuliskan deskripsi lengkap alasan mengapa barang ingin dikembalikan:
          </p>

          <!-- Chips Kategori Cepat -->
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            ${[
              'LCD Bergaris / Layar Blank',
              'Touchscreen Tidak Responsif / Ghost Touch',
              'Baterai Drop / Tidak Mengisi Daya',
              'Salah Kirim Tipe Sparepart',
              'Fisik Cacat / Fleksibel Sobek'
            ].map(cat => `
              <button type="button" onclick="PasarinApp.appendReasonTag('${cat}')" style="background:#f1f5f9; border:1px solid #cbd5e1; border-radius:20px; padding:5px 12px; font-size:11.5px; font-weight:600; color:#334155; cursor:pointer; transition:all 0.2s;">
                + ${cat}
              </button>
            `).join('')}
          </div>

          <textarea id="ret-reason-textarea" rows="4" placeholder="Tuliskan secara lengkap detail kendala yang Anda alami saat pengujian sparepart..." required minlength="5" style="width:100%; border:1px solid #cbd5e1; border-radius:10px; padding:12px 14px; font-size:13px; line-height:1.5; color:#1e293b; outline:none; transition:border-color 0.2s; box-sizing:border-box;"></textarea>
        </div>

        <!-- Disclaimer & Tombol Kirim -->
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:14px 18px; margin-bottom:24px; font-size:12px; color:#64748b; line-height:1.5;">
          ℹ️ Dengan mengirim pengajuan ini, Anda menyatakan bahwa segel garansi toko tidak rusak, plastik pelindung belum dilepas, dan sparepart belum dipasang lem.
        </div>

        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
          <button type="button" onclick="PasarinApp.openOrdersModal()" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; padding:12px 20px; border-radius:8px; font-weight:700; font-size:13px; cursor:pointer;">
            &larr; Batal & Kembali
          </button>

          <button type="submit" id="btn-submit-return" style="background:linear-gradient(135deg, #ee4d2d 0%, #d73211 100%); color:#ffffff; border:none; padding:12px 28px; border-radius:8px; font-weight:800; font-size:14px; cursor:pointer; display:inline-flex; align-items:center; gap:8px; box-shadow:0 4px 14px rgba(238, 77, 45,0.35);">
            <span>🚀</span>
            <span>Kirim Pengajuan Pengembalian</span>
          </button>
        </div>

      </form>
    `;
  },

  handleVideoSelect(input) {
    const file = input.files && input.files[0];
    if (!file) return;

    const maxBytes = 100 * 1024 * 1024; // 100 MB
    if (file.size > maxBytes) {
      alert(`Ukuran video (${(file.size / (1024 * 1024)).toFixed(1)} MB) melebihi batas maksimal 100 MB! Mohon pilih video yang lebih ringkas.`);
      input.value = '';
      this.returnState.video = null;
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      this.returnState.video = {
        name: file.name,
        size: file.size,
        type: file.type,
        data: e.target.result
      };

      const placeholder = document.getElementById('video-placeholder');
      const previewBox = document.getElementById('video-preview-box');
      const filename = document.getElementById('video-filename');
      const filesize = document.getElementById('video-filesize');

      if (placeholder) placeholder.style.display = 'none';
      if (previewBox) previewBox.style.display = 'block';
      if (filename) filename.textContent = file.name;
      if (filesize) filesize.textContent = (file.size / (1024 * 1024)).toFixed(1) + ' MB • Siap diunggah';
    };
    reader.readAsDataURL(file);
  },

  removeVideo() {
    this.returnState.video = null;
    const input = document.getElementById('input-return-video');
    if (input) input.value = '';
    const placeholder = document.getElementById('video-placeholder');
    const previewBox = document.getElementById('video-preview-box');
    if (placeholder) placeholder.style.display = 'block';
    if (previewBox) previewBox.style.display = 'none';
  },

  handlePhotoSelect(event, idx) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const maxBytes = 5 * 1024 * 1024; // 5 MB
    if (file.size > maxBytes) {
      alert(`Ukuran foto (${(file.size / (1024 * 1024)).toFixed(1)} MB) melebihi batas maksimal 5 MB!`);
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      this.returnState.photos[idx] = {
        name: file.name,
        size: file.size,
        data: e.target.result
      };

      const empty = document.getElementById(`slot-empty-${idx}`);
      const img = document.getElementById(`slot-img-${idx}`);
      const del = document.getElementById(`slot-del-${idx}`);
      const slot = document.getElementById(`slot-photo-${idx}`);

      if (empty) empty.style.display = 'none';
      if (img) {
        img.src = e.target.result;
        img.style.display = 'block';
      }
      if (del) del.style.display = 'flex';
      if (slot) slot.style.border = '2px solid #059669';
    };
    reader.readAsDataURL(file);
  },

  removePhotoSlot(idx) {
    this.returnState.photos[idx] = null;
    const input = document.getElementById(`input-photo-${idx}`);
    if (input) input.value = '';

    const empty = document.getElementById(`slot-empty-${idx}`);
    const img = document.getElementById(`slot-img-${idx}`);
    const del = document.getElementById(`slot-del-${idx}`);
    const slot = document.getElementById(`slot-photo-${idx}`);

    if (empty) empty.style.display = 'block';
    if (img) {
      img.src = '';
      img.style.display = 'none';
    }
    if (del) del.style.display = 'none';
    if (slot) slot.style.border = idx < 2 ? '2px dashed #fca5a5' : '2px dashed #cbd5e1';
  },

  appendReasonTag(tag) {
    const textarea = document.getElementById('ret-reason-textarea');
    if (!textarea) return;
    if (textarea.value.trim()) {
      textarea.value = textarea.value.trim() + ', ' + tag;
    } else {
      textarea.value = tag + ': ';
    }
    textarea.focus();
  },

  async handleSubmitReturn(event) {
    event.preventDefault();

    // 1. Validasi Video
    if (!this.returnState.video || !this.returnState.video.data) {
      alert('Wajib mengunggah 1 file video bukti unboxing & pengetesan! (Maksimal 100 MB)');
      return;
    }

    // 2. Validasi Minimal 2 Foto
    const validPhotos = this.returnState.photos.filter(p => p !== null && p.data);
    if (validPhotos.length < 2) {
      alert(`Wajib mengunggah minimal 2 foto bukti fisik produk! (Saat ini baru ada ${validPhotos.length} foto)`);
      return;
    }

    // 3. Validasi Alasan
    const textarea = document.getElementById('ret-reason-textarea');
    const reasonText = textarea ? textarea.value.trim() : '';
    if (!reasonText || reasonText.length < 5) {
      alert('Mohon tuliskan alasan pengembalian barang secara lengkap (minimal 5 karakter).');
      if (textarea) textarea.focus();
      return;
    }

    const submitBtn = document.getElementById('btn-submit-return');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = '⏳ Mengirim ke Database...';
    }

    try {
      const payload = {
        reason: reasonText,
        video: this.returnState.video,
        photos: validPhotos
      };

      const res = await PasarinAPI.submitOrderReturn(this.returnState.orderId, payload);
      if (res && res.success) {
        alert('🎉 Pengajuan pengembalian barang berhasil dikirim ke sistem 168 Parts! Tim Admin 168 Parts akan segera meninjau bukti Anda.');
        // Refresh landing page untuk menampilkan status card
        this.renderReturnLandingPage(this.returnState.orderId);
      } else {
        alert((res && res.message) || 'Gagal mengirim pengajuan pengembalian.');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = '🚀 Kirim Pengajuan Pengembalian';
        }
      }
    } catch (err) {
      console.error('Error submitting return:', err);
      alert('Terjadi kesalahan koneksi saat mengirim pengajuan pengembalian.');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = '🚀 Kirim Pengajuan Pengembalian';
      }
    }
  },

  /* =========================================================
     SHOPEE USER PROFILE CONTROLLER (#/user/profile)
     ========================================================= */
  renderUserProfileView() {
    let user = window.PasarinAuth ? window.PasarinAuth.currentUser : null;
    if (!user) {
      try {
        const cached = localStorage.getItem('pasarin_user');
        if (cached) user = JSON.parse(cached);
      } catch (e) {}
    }

    // Default data sesuai screenshot Shopee jika pengguna membuka profil
    const defaultData = {
      username: 'ferdinand2341',
      name: 'Ferdinand',
      email: 'fe************@gmail.com',
      fullEmail: 'ferdinandleandro12@gmail.com',
      phone: '**********76',
      fullPhone: '081234567876',
      shopName: '168Parts Official',
      gender: 'Laki-laki',
      birthDate: '2000-01-15',
      avatar: 'images/white-product.svg'
    };

    const currentUsername = user?.username || (user?.email ? user.email.split('@')[0] : defaultData.username);
    const currentName = user?.name || defaultData.name;
    const currentEmail = user?.email || defaultData.fullEmail;
    const currentPhone = user?.phone || defaultData.fullPhone;
    const currentShop = user?.shopName || defaultData.shopName;
    const currentGender = user?.gender || defaultData.gender;
    const currentBirth = user?.birthDate || defaultData.birthDate;
    const currentAvatar = user?.avatar || defaultData.avatar;

    const maskEmail = (em) => {
      if (!em || !em.includes('@')) return 'fe************@gmail.com';
      const [u, d] = em.split('@');
      const start = u.slice(0, 2);
      return `${start}${'*'.repeat(Math.max(6, u.length - 2))}@${d}`;
    };

    const maskPhone = (ph) => {
      if (!ph || ph.length < 4) return '**********76';
      const last = ph.slice(-2);
      return `${'*'.repeat(Math.max(6, ph.length - 2))}${last}`;
    };

    // Sidebar DOM
    const sideUsername = document.getElementById('sidebar-user-username');
    if (sideUsername) sideUsername.textContent = currentUsername;

    const sideAvatar = document.getElementById('sidebar-user-avatar');
    if (sideAvatar) sideAvatar.src = currentAvatar;

    // Form DOM
    const valUsername = document.getElementById('prof-val-username');
    if (valUsername) valUsername.textContent = currentUsername;

    const hiddenUsername = document.getElementById('prof-hidden-username');
    if (hiddenUsername) hiddenUsername.value = currentUsername;

    const inputName = document.getElementById('prof-input-name');
    if (inputName) inputName.value = currentName;

    const valEmail = document.getElementById('prof-val-email');
    if (valEmail) valEmail.textContent = maskEmail(currentEmail);

    const hiddenEmail = document.getElementById('prof-hidden-email');
    if (hiddenEmail) hiddenEmail.value = currentEmail;

    const valPhone = document.getElementById('prof-val-phone');
    if (valPhone) valPhone.textContent = maskPhone(currentPhone);

    const hiddenPhone = document.getElementById('prof-hidden-phone');
    if (hiddenPhone) hiddenPhone.value = currentPhone;

    const inputShop = document.getElementById('prof-input-shop');
    if (inputShop) inputShop.value = currentShop;

    // Radio Gender
    document.querySelectorAll('input[name="prof-gender"]').forEach(r => {
      r.checked = (r.value === currentGender);
    });

    const inputBirth = document.getElementById('prof-input-birthdate');
    if (inputBirth) inputBirth.value = currentBirth;

    // Avatar preview kanan
    const bigAvatar = document.getElementById('prof-avatar-big-img');
    if (bigAvatar) bigAvatar.src = currentAvatar;
  },

  promptChangeUsername() {
    const hiddenUsername = document.getElementById('prof-hidden-username');
    const valUsername = document.getElementById('prof-val-username');
    const current = hiddenUsername?.value || valUsername?.textContent || 'demomo-1';
    const newUsername = prompt('Masukkan Username baru Anda (tanpa spasi):', current);
    if (newUsername && newUsername.trim()) {
      const clean = newUsername.trim().replace(/\s+/g, '_');
      if (hiddenUsername) hiddenUsername.value = clean;
      if (valUsername) valUsername.textContent = clean;
      const sideUsername = document.getElementById('sidebar-user-username');
      if (sideUsername) sideUsername.textContent = clean;
      if (window.showToast) window.showToast('Username diperbarui. Klik "Simpan" untuk menyimpan ke database.', 'info');
    }
  },

  async handleSaveUserProfile(event) {
    if (event) event.preventDefault();

    const name = document.getElementById('prof-input-name')?.value.trim();
    const username = document.getElementById('prof-hidden-username')?.value.trim() || document.getElementById('prof-val-username')?.textContent.trim();
    const email = document.getElementById('prof-hidden-email')?.value.trim();
    const phone = document.getElementById('prof-hidden-phone')?.value.trim();
    const shopName = document.getElementById('prof-input-shop')?.value.trim();
    const birthDate = document.getElementById('prof-input-birthdate')?.value;
    const gender = document.querySelector('input[name="prof-gender"]:checked')?.value || 'Laki-laki';
    const avatar = document.getElementById('prof-avatar-big-img')?.src;

    const payload = {
      name,
      username,
      email,
      phone,
      shopName,
      gender,
      birthDate,
      avatar
    };

    const saveBtn = document.getElementById('btn-save-profile');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Menyimpan ke Database...';
    }

    try {
      const res = await PasarinAPI.updateProfile(payload);
      if (res && res.success && res.user) {
        if (window.PasarinAuth) {
          window.PasarinAuth.currentUser = res.user;
          localStorage.setItem('pasarin_user', JSON.stringify(res.user));
          window.PasarinAuth.renderNavbarUser();
        }
        if (window.showToast) {
          window.showToast('✓ Profil Anda berhasil disimpan ke database!', 'success');
        }
      } else {
        const current = window.PasarinAuth?.currentUser || {};
        const merged = { ...current, ...payload };
        if (window.PasarinAuth) {
          window.PasarinAuth.currentUser = merged;
          localStorage.setItem('pasarin_user', JSON.stringify(merged));
          window.PasarinAuth.renderNavbarUser();
        }
        if (window.showToast) {
          window.showToast(res?.message || '✓ Profil berhasil diperbarui!', 'success');
        }
      }
      this.renderUserProfileView();
    } catch (err) {
      console.warn('Error saving profile:', err);
      if (window.showToast) window.showToast('Gagal menyimpan profil ke database: ' + (err.message || 'Error server'), 'error');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Simpan';
      }
    }
  },

  handleAvatarFileSelect(input) {
    if (!input || !input.files || !input.files[0]) return;
    const file = input.files[0];
    if (file.size > 1024 * 1024) {
      alert('Ukuran file melebihi batas maksimal 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      const bigAvatar = document.getElementById('prof-avatar-big-img');
      const sideAvatar = document.getElementById('sidebar-user-avatar');
      if (bigAvatar) bigAvatar.src = dataUrl;
      if (sideAvatar) sideAvatar.src = dataUrl;
      if (window.showToast) {
        window.showToast('✓ Foto profil berhasil dipilih! Klik "Simpan" untuk menerapkan.', 'info');
      }
    };
    reader.readAsDataURL(file);
  },

  promptChangeEmail() {
    const hiddenEmail = document.getElementById('prof-hidden-email');
    const valEmail = document.getElementById('prof-val-email');
    const current = hiddenEmail ? hiddenEmail.value : 'ferdinandleandro12@gmail.com';
    const newEmail = prompt('Masukkan alamat email baru Anda:', current);
    if (newEmail && newEmail.trim() && newEmail.includes('@')) {
      if (hiddenEmail) hiddenEmail.value = newEmail.trim();
      if (valEmail) {
        const u = newEmail.trim().split('@')[0];
        const d = newEmail.trim().split('@')[1];
        valEmail.textContent = `${u.slice(0, 2)}${'*'.repeat(Math.max(6, u.length - 2))}@${d}`;
      }
      if (window.showToast) window.showToast('Email diperbarui. Klik "Simpan" untuk menyimpan.', 'info');
    }
  },

  promptChangePhone() {
    const hiddenPhone = document.getElementById('prof-hidden-phone');
    const valPhone = document.getElementById('prof-val-phone');
    const current = hiddenPhone ? hiddenPhone.value : '081234567876';
    const newPhone = prompt('Masukkan nomor telepon (WhatsApp) baru Anda:', current);
    if (newPhone && newPhone.trim()) {
      const clean = newPhone.trim();
      if (hiddenPhone) hiddenPhone.value = clean;
      if (valPhone) {
        valPhone.textContent = `${'*'.repeat(Math.max(6, clean.length - 2))}${clean.slice(-2)}`;
      }
      if (window.showToast) window.showToast('Nomor telepon diperbarui. Klik "Simpan" untuk menyimpan.', 'info');
    }
  },

  /* =========================================================
     LANDING PAGE UBAH PASSWORD DENGAN VERIFIKASI CAPTCHA
     ========================================================= */
  currentCaptchaCode: '',

  togglePasswordVisibility(inputId, btn) {
    const inp = document.getElementById(inputId);
    if (!inp) return;
    if (inp.type === 'password') {
      inp.type = 'text';
      if (btn) btn.textContent = '🙈';
    } else {
      inp.type = 'password';
      if (btn) btn.textContent = '👁️';
    }
  },

  generateCaptcha() {
    const canvas = document.getElementById('profile-captcha-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Bersihkan canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background gradient elegan
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#f1f5f9');
    grad.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Garis gangguan (noise lines)
    const lineColors = ['#cbd5e1', '#fca5a5', '#93c5fd', '#fde047', '#cbd5e1'];
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = lineColors[i % lineColors.length];
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.random() * 20, Math.random() * canvas.height);
      ctx.bezierCurveTo(
        Math.random() * canvas.width, Math.random() * canvas.height,
        Math.random() * canvas.width, Math.random() * canvas.height,
        canvas.width - Math.random() * 20, Math.random() * canvas.height
      );
      ctx.stroke();
    }

    // Titik-titik acak (noise dots)
    for (let i = 0; i < 25; i++) {
      ctx.fillStyle = `rgba(${Math.floor(Math.random() * 200)}, 0, 50, ${Math.random() * 0.4})`;
      ctx.beginPath();
      ctx.arc(Math.random() * canvas.width, Math.random() * canvas.height, Math.random() * 2 + 1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Karakter alphanumeric tanpa ambigu (tanpa 0, O, 1, I, l)
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    this.currentCaptchaCode = code;

    // Gambar karakter dengan sudut rotasi dan warna dinamis
    const charColors = ['#ee4d2d', '#1e293b', '#0369a1', '#b45309', '#047857'];
    for (let i = 0; i < code.length; i++) {
      const char = code[i];
      ctx.save();
      const x = 20 + i * 26;
      const y = 28 + (Math.random() * 6 - 3);
      const angle = (Math.random() * 30 - 15) * (Math.PI / 180);
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.font = `bold ${Math.floor(Math.random() * 4 + 22)}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.fillStyle = charColors[i % charColors.length];
      ctx.fillText(char, 0, 0);
      ctx.restore();
    }

    const input = document.getElementById('cp-captcha-input');
    if (input) input.value = '';
  },

  async handleSaveNewPassword(event) {
    if (event) event.preventDefault();

    const curPass = (document.getElementById('cp-current-password')?.value || '').trim();
    const newPass = (document.getElementById('cp-new-password')?.value || '').trim();
    const confPass = (document.getElementById('cp-confirm-password')?.value || '').trim();
    const captchaVal = (document.getElementById('cp-captcha-input')?.value || '').trim().toUpperCase();

    // 1. Verifikasi Captcha
    if (!captchaVal || captchaVal !== this.currentCaptchaCode) {
      if (window.showToast) {
        window.showToast('❌ Kode verifikasi CAPTCHA salah atau belum diisi!', 'error');
      } else {
        alert('Kode verifikasi CAPTCHA salah atau belum diisi!');
      }
      this.generateCaptcha();
      const capInp = document.getElementById('cp-captcha-input');
      if (capInp) capInp.focus();
      return;
    }

    // 2. Validasi Password
    if (!curPass) {
      if (window.showToast) window.showToast('Silakan masukkan kata sandi saat ini.', 'warning');
      return;
    }
    if (newPass.length < 8) {
      if (window.showToast) window.showToast('Kata sandi baru minimal 8 karakter!', 'warning');
      return;
    }
    if (!/[A-Z]/.test(newPass) || !/[a-z]/.test(newPass)) {
      if (window.showToast) window.showToast('Kata sandi baru harus mengandung huruf besar (A-Z) dan kecil (a-z)!', 'warning');
      return;
    }
    if (!/[0-9]/.test(newPass)) {
      if (window.showToast) window.showToast('Kata sandi baru harus mengandung minimal 1 angka (0-9)!', 'warning');
      return;
    }
    if (!/[^A-Za-z0-9]/.test(newPass)) {
      if (window.showToast) window.showToast('Kata sandi baru harus mengandung minimal 1 karakter spesial/simbol (@, #, $, dll)!', 'warning');
      return;
    }
    if (newPass !== confPass) {
      if (window.showToast) window.showToast('Konfirmasi kata sandi baru tidak cocok!', 'warning');
      return;
    }
    if (curPass === newPass) {
      if (window.showToast) window.showToast('Kata sandi baru tidak boleh sama dengan kata sandi saat ini!', 'warning');
      return;
    }

    const btnSubmit = document.getElementById('btn-save-password');
    const origText = btnSubmit ? btnSubmit.textContent : 'Konfirmasi Ubah Password';
    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.textContent = 'Memverifikasi & Menyimpan...';
    }

    try {
      if (window.PasarinAPI && typeof window.PasarinAPI.changePassword === 'function') {
        const res = await window.PasarinAPI.changePassword({
          currentPassword: curPass,
          newPassword: newPass
        });

        if (res && res.success) {
          if (window.showToast) {
            window.showToast(res.message || '✓ Kata sandi berhasil diperbarui dengan aman!', 'success');
          } else {
            alert('✓ Kata sandi berhasil diperbarui!');
          }
          const form = document.getElementById('form-change-password');
          if (form) form.reset();
          this.generateCaptcha();

          // Arahkan kembali ke tampilan profil setelah jeda singkat
          setTimeout(() => {
            window.location.hash = '#/user/profile';
          }, 1500);
        } else {
          if (window.showToast) {
            window.showToast(res ? res.message : 'Gagal memperbarui kata sandi.', 'error');
          } else {
            alert(res ? res.message : 'Gagal memperbarui kata sandi.');
          }
          this.generateCaptcha();
        }
      } else {
        // Fallback offline bila API belum siap
        if (window.showToast) window.showToast('✓ Kata sandi berhasil diperbarui!', 'success');
        const form = document.getElementById('form-change-password');
        if (form) form.reset();
        this.generateCaptcha();
      }
    } catch (err) {
      if (window.showToast) window.showToast('Terjadi kesalahan saat menyimpan kata sandi.', 'error');
      this.generateCaptcha();
    } finally {
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.textContent = origText;
      }
    }
  },

  openChangePasswordPrompt() {
    window.location.hash = '#/user/password';
  },

  /* ---------- KANAL PENJUAL & ADMIN (WAJIB LOGIN) ---------- */
  activeCrudTab: 'products',

  openProductCrudModal(tab = 'products') {
    window.location.href = 'admin.html' + (tab === 'promos' ? '#promos' : '');
  },

  async _legacyOpenProductCrudModal(tab = 'products') {
    this.activeCrudTab = tab;
    const modalId = 'product-crud-modal';
    let modal = document.getElementById(modalId);
    if (!modal) {
      modal = document.createElement('div');
      modal.id = modalId;
      modal.className = 'pasarin-modal-overlay';
      document.body.appendChild(modal);
    }

    const isProducts = this.activeCrudTab === 'products';

    modal.innerHTML = `
      <div class="pasarin-modal-card" style="max-width: 920px; width: 95%;">
        <div class="pasarin-modal-header" style="background:#f8fafc; border-bottom:1px solid #e2e8f0;">
          <div style="display:flex; align-items:center; gap:10px;">
            <span style="background:var(--primary); color:#fff; width:34px; height:34px; border-radius:8px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:18px;">⚙️</span>
            <div>
              <h3 style="margin:0; font-size:16px;">Kanal Penjual & Admin 168 Parts</h3>
              <small style="color:#64748b;">Kelola katalog produk dan buat sistem kode promo sendiri (Database SQL)</small>
            </div>
          </div>
          <button class="pasarin-modal-close" onclick="document.getElementById('${modalId}').classList.remove('active')">&times;</button>
        </div>

        <!-- Tab Navigasi CRUD -->
        <div style="display: flex; background: #fff; border-bottom: 2px solid #f1f5f9; padding: 0 24px;">
          <button type="button" onclick="PasarinApp.openProductCrudModal('products')" style="padding: 14px 20px; font-weight: 700; font-size: 13px; border: none; background: transparent; cursor: pointer; border-bottom: 3px solid ${isProducts ? 'var(--primary)' : 'transparent'}; color: ${isProducts ? 'var(--primary)' : '#64748b'};">
            📦 Kelola Produk (${this.products.length})
          </button>
          <button type="button" onclick="PasarinApp.openProductCrudModal('promos')" style="padding: 14px 20px; font-weight: 700; font-size: 13px; border: none; background: transparent; cursor: pointer; border-bottom: 3px solid ${!isProducts ? 'var(--primary)' : 'transparent'}; color: ${!isProducts ? 'var(--primary)' : '#64748b'};">
            🏷️ Kelola & Buat Kode Promo (${this.promos.length})
          </button>
        </div>

        ${isProducts ? `
          <!-- PANEL PRODUK -->
          <div style="padding: 16px 24px; display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9;">
            <div style="font-weight:600; color:#334155;">Daftar Produk: <span id="crud-total-count">${this.products.length}</span> item aktif</div>
            <button class="btn-primary" onclick="PasarinApp.openProductFormModal()" style="display:inline-flex; align-items:center; gap:6px; padding:8px 16px; font-size:13px;">
              <span>+</span> Tambah Produk Baru
            </button>
          </div>

          <div class="pasarin-modal-body" style="padding: 16px 24px; max-height: 55vh; overflow-y: auto;">
            <div style="overflow-x: auto;">
              <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
                <thead>
                  <tr style="background: #f8fafc; border-bottom: 2px solid #e2e8f0; color: #475569;">
                    <th style="padding: 10px 12px;">Foto</th>
                    <th style="padding: 10px 12px;">Nama Produk</th>
                    <th style="padding: 10px 12px;">Kategori</th>
                    <th style="padding: 10px 12px;">Harga</th>
                    <th style="padding: 10px 12px;">Stok</th>
                    <th style="padding: 10px 12px; text-align: center;">Aksi</th>
                  </tr>
                </thead>
                <tbody id="crud-product-tbody">
                  ${this.products.map(p => `
                    <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.15s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='#fff'">
                      <td style="padding: 10px 12px; width: 60px;">
                        <div style="width: 48px; height: 48px; border-radius: 6px; overflow: hidden; background: #f1f5f9; display: flex; align-items: center; justify-content: center;">
                          ${this.renderProductMedia(p, 'i')}
                        </div>
                      </td>
                      <td style="padding: 10px 12px; font-weight: 600; color: #1e293b; max-width: 250px;">
                        <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${p.name}</div>
                        <small style="color: #64748b; font-weight: normal;">${p.shopName || '168 Parts Official'} • ${p.location || 'Indonesia'}</small>
                      </td>
                      <td style="padding: 10px 12px; color: #475569;">
                        <span style="background: #f1f5f9; padding: 2px 8px; border-radius: 4px; font-size: 11px;">${p.category}</span>
                      </td>
                      <td style="padding: 10px 12px; font-weight: 700; color: var(--primary);">
                        ${this.formatRupiah(p.price)}
                      </td>
                      <td style="padding: 10px 12px; color: #475569;">
                        ${p.stock || 0} unit
                      </td>
                      <td style="padding: 10px 12px; text-align: center; white-space: nowrap;">
                        <button onclick="PasarinApp.openProductFormModal('${p.id}')" style="background:#e0f2fe; color:#0284c7; padding:5px 10px; border-radius:4px; font-size:12px; font-weight:600; margin-right:6px;">
                          ✏️ Edit
                        </button>
                        <button onclick="PasarinApp.deleteProduct('${p.id}')" style="background:#fee2e2; color:#dc2626; padding:5px 10px; border-radius:4px; font-size:12px; font-weight:600;">
                          🗑️ Hapus
                        </button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : `
          <!-- PANEL KELOLA KODE PROMO -->
          <div style="padding: 16px 24px; display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9;">
            <div>
              <div style="font-weight:700; color:#1e293b; font-size:14px;">Daftar Kode Promo Aktif</div>
              <small style="color:#64748b;">Kode promo ini dapat langsung diinput oleh pembeli saat checkout belanja.</small>
            </div>
            <button class="btn-primary" onclick="PasarinApp.openPromoFormModal()" style="display:inline-flex; align-items:center; gap:6px; padding:8px 16px; font-size:13px;">
              <span>+</span> Buat Kode Promo Baru
            </button>
          </div>

          <div class="pasarin-modal-body" style="padding: 16px 24px; max-height: 55vh; overflow-y: auto;">
            <div style="overflow-x: auto;">
              <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
                <thead>
                  <tr style="background: #f8fafc; border-bottom: 2px solid #e2e8f0; color: #475569;">
                    <th style="padding: 10px 12px;">Kode Promo</th>
                    <th style="padding: 10px 12px;">Judul Promo</th>
                    <th style="padding: 10px 12px;">Nilai Diskon</th>
                    <th style="padding: 10px 12px;">Min. Belanja</th>
                    <th style="padding: 10px 12px;">Kategori</th>
                    <th style="padding: 10px 12px; text-align: center;">Aksi</th>
                  </tr>
                </thead>
                <tbody id="crud-promo-tbody">
                  ${this.promos.map(pr => `
                    <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.15s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='#fff'">
                      <td style="padding: 10px 12px;">
                        <span style="font-family: monospace; font-weight: 800; background: #fff5f1; color: #ff6633; padding: 3px 8px; border-radius: 4px; border: 1px solid #fecdd3;">
                          ${pr.code}
                        </span>
                      </td>
                      <td style="padding: 10px 12px; font-weight: 600; color: #1e293b;">
                        ${pr.title}
                        <div style="font-size: 11px; color: #64748b; font-weight: normal;">${pr.desc || ''}</div>
                      </td>
                      <td style="padding: 10px 12px; font-weight: 700; color: var(--primary);">
                        ${pr.valText}
                      </td>
                      <td style="padding: 10px 12px; color: #475569;">
                        ${pr.minSpend}
                      </td>
                      <td style="padding: 10px 12px;">
                        <span style="background: #f1f5f9; padding: 2px 8px; border-radius: 4px; font-size: 11px; text-transform: uppercase;">
                          ${pr.category || 'diskon'}
                        </span>
                      </td>
                      <td style="padding: 10px 12px; text-align: center; white-space: nowrap;">
                        <button onclick="PasarinApp.copyPromoCode('${pr.code}')" style="background:#f1f5f9; color:#475569; padding:5px 10px; border-radius:4px; font-size:12px; font-weight:600; margin-right:6px;">
                          📋 Salin
                        </button>
                        <button onclick="PasarinApp.deletePromoCode('${pr.code}')" style="background:#fee2e2; color:#dc2626; padding:5px 10px; border-radius:4px; font-size:12px; font-weight:600;">
                          🗑️ Hapus
                        </button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `}
      </div>
    `;

    modal.classList.add('active');
  },

  /* Modal Form Pembuatan Kode Promo Baru Sendiri */
  openPromoFormModal() {
    const modalId = 'promo-form-modal';
    let modal = document.getElementById(modalId);
    if (!modal) {
      modal = document.createElement('div');
      modal.id = modalId;
      modal.className = 'pasarin-modal-overlay';
      modal.style.zIndex = '2700';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="pasarin-modal-card" style="max-width: 540px;">
        <div class="pasarin-modal-header" style="background:#f8fafc;">
          <h3 style="margin:0; font-size:16px;">Buat Kode Promo Baru Sendiri</h3>
          <button class="pasarin-modal-close" onclick="document.getElementById('${modalId}').classList.remove('active')">&times;</button>
        </div>

        <form id="form-create-custom-promo" style="padding: 20px;">
          <div style="margin-bottom: 14px;">
            <label style="display:block; font-size:12px; font-weight:700; margin-bottom:6px;">Kode Promo (Ketik Huruf Kapital & Angka) *</label>
            <input type="text" id="cp-code" class="pasarin-input" placeholder="contoh: MERDEKA50, HEMAT2026, FERDI100" required style="text-transform: uppercase; font-family: monospace; font-weight: 800; letter-spacing: 1px;">
          </div>

          <div style="margin-bottom: 14px;">
            <label style="display:block; font-size:12px; font-weight:700; margin-bottom:6px;">Judul / Nama Promo *</label>
            <input type="text" id="cp-title" class="pasarin-input" placeholder="contoh: Diskon Spesial Pengguna Baru 50%" required>
          </div>

          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px; margin-bottom: 14px;">
            <div>
              <label style="display:block; font-size:12px; font-weight:700; margin-bottom:6px;">Tipe Diskon *</label>
              <select id="cp-type" class="pasarin-input" style="padding: 9px;">
                <option value="percent">Persentase (%)</option>
                <option value="fixed">Nominal Tetap (Rp)</option>
              </select>
            </div>
            <div>
              <label style="display:block; font-size:12px; font-weight:700; margin-bottom:6px;">Nilai Diskon *</label>
              <input type="number" id="cp-val" class="pasarin-input" placeholder="contoh: 20 atau 50000" min="1" required>
            </div>
          </div>

          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px; margin-bottom: 14px;">
            <div>
              <label style="display:block; font-size:12px; font-weight:700; margin-bottom:6px;">Min. Belanja (Rp)</label>
              <input type="number" id="cp-min-spend" class="pasarin-input" placeholder="0 jika tanpa min. belanja" value="0">
            </div>
            <div>
              <label style="display:block; font-size:12px; font-weight:700; margin-bottom:6px;">Maks. Diskon (Rp)</label>
              <input type="number" id="cp-max-disc" class="pasarin-input" placeholder="contoh: 100000">
            </div>
          </div>

          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px; margin-bottom: 14px;">
            <div>
              <label style="display:block; font-size:12px; font-weight:700; margin-bottom:6px;">Kategori Promo</label>
              <select id="cp-category" class="pasarin-input" style="padding: 9px;">
                <option value="diskon">🏷️ Diskon Belanja</option>
                <option value="ongkir">🚚 Gratis Ongkir</option>
                <option value="cashback">💰 Cashback Koin</option>
                <option value="lokal">🇮🇩 Brand Lokal UMKM</option>
              </select>
            </div>
            <div>
              <label style="display:block; font-size:12px; font-weight:700; margin-bottom:6px;">Kuota Penggunaan</label>
              <input type="number" id="cp-quota" class="pasarin-input" placeholder="100" value="100" min="1">
            </div>
          </div>

          <div style="margin-bottom: 18px;">
            <label style="display:block; font-size:12px; font-weight:700; margin-bottom:6px;">Keterangan Singkat</label>
            <input type="text" id="cp-desc" class="pasarin-input" placeholder="contoh: Diskon berlaku untuk semua produk pilihan.">
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button type="button" class="btn-secondary" onclick="document.getElementById('${modalId}').classList.remove('active')">Batal</button>
            <button type="submit" class="btn-primary" id="btn-save-custom-promo">Simpan & Aktifkan Promo</button>
          </div>
        </form>
      </div>
    `;

    const form = modal.querySelector('#form-create-custom-promo');
    form.onsubmit = async (e) => {
      e.preventDefault();
      const saveBtn = modal.querySelector('#btn-save-custom-promo');
      saveBtn.disabled = true;
      saveBtn.textContent = 'Menyimpan...';

      const payload = {
        code: modal.querySelector('#cp-code').value.trim().toUpperCase(),
        title: modal.querySelector('#cp-title').value.trim(),
        description: modal.querySelector('#cp-desc').value.trim(),
        discount_type: modal.querySelector('#cp-type').value,
        discount_value: Number(modal.querySelector('#cp-val').value),
        min_spend: Number(modal.querySelector('#cp-min-spend').value || 0),
        max_discount: modal.querySelector('#cp-max-disc').value ? Number(modal.querySelector('#cp-max-disc').value) : null,
        quota: Number(modal.querySelector('#cp-quota').value || 100),
        category: modal.querySelector('#cp-category').value
      };

      const res = await PasarinAPI.createPromo(payload);
      saveBtn.disabled = false;
      saveBtn.textContent = 'Simpan & Aktifkan Promo';

      if (res && res.success) {
        if (window.showToast) window.showToast(`✓ Promo "${payload.code}" berhasil dibuat!`, 'success');
        modal.classList.remove('active');
        await this.loadInitialData();
        this.openProductCrudModal('promos');
      } else {
        if (window.showToast) window.showToast(res ? res.message : 'Gagal membuat kode promo.', 'error');
      }
    };

    modal.classList.add('active');
  },

  /* Hapus Kode Promo */
  async deletePromoCode(code) {
    if (!confirm(`Hapus kode promo "${code}" dari database?`)) return;

    const res = await PasarinAPI.deletePromo(code);
    if (res && res.success) {
      if (window.showToast) window.showToast(res.message, 'info');
      await this.loadInitialData();
      this.openProductCrudModal('promos');
    } else {
      if (window.showToast) window.showToast(res ? res.message : 'Gagal menghapus kode promo.', 'error');
    }
  },

  /* Form Tambah / Edit Produk */
  openProductFormModal(productId = null) {
    const isEdit = Boolean(productId);
    const p = isEdit ? this.products.find(x => x.id === productId) : null;

    const modalId = 'product-form-modal';
    let modal = document.getElementById(modalId);
    if (!modal) {
      modal = document.createElement('div');
      modal.id = modalId;
      modal.className = 'pasarin-modal-overlay';
      modal.style.zIndex = '2600';
      document.body.appendChild(modal);
    }

    const categoriesList = [
      "LCD & Layar", "Baterai HP", "IC & Chipset", "Alat Servis & Blower",
      "Solder & Timah", "Lem & Perekat", "Backdoor & Kaca", "Alat Ukur & Tester",
      "Pinset & Pembuka", "Sparepart Fleksibel"
    ];

    modal.innerHTML = `
      <div class="pasarin-modal-card" style="max-width: 600px;">
        <div class="pasarin-modal-header" style="background:#f8fafc;">
          <h3>${isEdit ? 'Edit Produk (Update)' : 'Tambah Produk Baru (Create)'}</h3>
          <button class="pasarin-modal-close" onclick="document.getElementById('${modalId}').classList.remove('active')">&times;</button>
        </div>

        <form id="form-product-crud" style="padding: 20px;">
          <input type="hidden" id="crud-id" value="${p ? p.id : ''}">

          <div style="margin-bottom: 14px;">
            <label style="display:block; font-size:12px; font-weight:700; margin-bottom:5px; color:#334155;">Nama Produk *</label>
            <input type="text" id="crud-name" class="pasarin-input" required value="${p ? p.name : ''}" placeholder="contoh: DJI Osmo Action 4 Combo" style="margin-top:0;">
          </div>

          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px; margin-bottom:14px;">
            <div>
              <label style="display:block; font-size:12px; font-weight:700; margin-bottom:5px; color:#334155;">Kategori *</label>
              <select id="crud-category" class="pasarin-input" style="margin-top:0; height:38px;">
                ${categoriesList.map(cat => `
                  <option value="${cat}" ${p && p.category === cat ? 'selected' : ''}>${cat}</option>
                `).join('')}
              </select>
            </div>
            <div>
              <label style="display:block; font-size:12px; font-weight:700; margin-bottom:5px; color:#334155;">Stok Barang *</label>
              <input type="number" id="crud-stock" class="pasarin-input" required value="${p ? p.stock : 25}" style="margin-top:0;" min="1">
            </div>
          </div>

          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px; margin-bottom:14px;">
            <div>
              <label style="display:block; font-size:12px; font-weight:700; margin-bottom:5px; color:#334155;">Harga Jual (Rp) *</label>
              <input type="number" id="crud-price" class="pasarin-input" required value="${p ? p.price : ''}" placeholder="contoh: 3940000" style="margin-top:0;" min="1000">
            </div>
            <div>
              <label style="display:block; font-size:12px; font-weight:700; margin-bottom:5px; color:#334155;">Harga Asli / Coret (Rp)</label>
              <input type="number" id="crud-original-price" class="pasarin-input" value="${p && p.originalPrice ? p.originalPrice : ''}" placeholder="contoh: 4899000" style="margin-top:0;">
            </div>
          </div>

          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px; margin-bottom:14px;">
            <div>
              <label style="display:block; font-size:12px; font-weight:700; margin-bottom:5px; color:#334155;">Lokasi Toko</label>
              <input type="text" id="crud-location" class="pasarin-input" value="${p ? p.location : 'Jakarta Barat'}" style="margin-top:0;">
            </div>
            <div>
              <label style="display:block; font-size:12px; font-weight:700; margin-bottom:5px; color:#334155;">Nama Toko</label>
              <input type="text" id="crud-shop" class="pasarin-input" value="${p ? p.shopName : '168 Parts Official'}" style="margin-top:0;">
            </div>
          </div>

          <div style="margin-bottom: 14px;">
            <label style="display:block; font-size:12px; font-weight:700; margin-bottom:5px; color:#334155;">URL Gambar Produk (Online CDN / Image Link)</label>
            <input type="url" id="crud-image" class="pasarin-input" value="${p && p.image ? p.image : ''}" placeholder="images/white-product.svg" style="margin-top:0;">
          </div>

          <div style="margin-bottom: 14px;">
            <label style="display:flex; align-items:center; gap:8px; font-size:13px; font-weight:600; cursor:pointer;">
              <input type="checkbox" id="crud-flashsale" ${p && p.isFlashSale ? 'checked' : ''}>
              <span>Tampilkan di Bagian <b>⚡ Flash Sale</b></span>
            </label>
          </div>

          <div style="margin-bottom: 18px;">
            <label style="display:block; font-size:12px; font-weight:700; margin-bottom:5px; color:#334155;">Deskripsi Produk</label>
            <textarea id="crud-desc" class="pasarin-input" rows="3" placeholder="Jelaskan keunggulan dan spesifikasi produk..." style="margin-top:0;">${p ? (p.description || '') : ''}</textarea>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button type="button" class="btn-secondary" onclick="document.getElementById('${modalId}').classList.remove('active')">Batal</button>
            <button type="submit" class="btn-primary" id="btn-save-crud-product">${isEdit ? 'Simpan Perubahan' : 'Tambah Produk'}</button>
          </div>
        </form>
      </div>
    `;

    const form = modal.querySelector('#form-product-crud');
    form.onsubmit = async (e) => {
      e.preventDefault();
      const saveBtn = modal.querySelector('#btn-save-crud-product');
      saveBtn.disabled = true;
      saveBtn.textContent = 'Menyimpan ke Database...';

      const payload = {
        name: modal.querySelector('#crud-name').value.trim(),
        category: modal.querySelector('#crud-category').value,
        price: Number(modal.querySelector('#crud-price').value),
        originalPrice: Number(modal.querySelector('#crud-original-price').value) || null,
        stock: Number(modal.querySelector('#crud-stock').value) || 10,
        location: modal.querySelector('#crud-location').value.trim() || 'Jakarta',
        shopName: modal.querySelector('#crud-shop').value.trim() || '168 Parts Official Store',
        image: modal.querySelector('#crud-image').value.trim() || null,
        isFlashSale: modal.querySelector('#crud-flashsale').checked,
        description: modal.querySelector('#crud-desc').value.trim()
      };

      let res;
      if (isEdit) {
        res = await PasarinAPI.updateProduct(productId, payload);
      } else {
        res = await PasarinAPI.createProduct(payload);
      }

      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? 'Simpan Perubahan' : 'Tambah Produk';

      if (res && res.success) {
        if (window.showToast) window.showToast(res.message, 'success');
        modal.classList.remove('active');
        // Refresh katalog
        await this.loadInitialData();
        // Refresh tabel CRUD
        this.openProductCrudModal();
      } else {
        if (window.showToast) window.showToast(res ? res.message : 'Gagal menyimpan produk ke database.', 'error');
      }
    };

    modal.classList.add('active');
  },

  /* Hapus Produk */
  async deleteProduct(productId) {
    const p = this.products.find(x => x.id === productId);
    const prodName = p ? p.name : 'produk ini';

    if (!confirm(`Apakah Anda yakin ingin menghapus "${prodName}" dari database?`)) {
      return;
    }

    const res = await PasarinAPI.deleteProduct(productId);
    if (res && res.success) {
      if (window.showToast) window.showToast(res.message, 'info');
      await this.loadInitialData();
      this.openProductCrudModal();
    } else {
      if (window.showToast) window.showToast(res ? res.message : 'Gagal menghapus produk.', 'error');
    }
  },

  /* =========================================================
     SISTEM POP UP PROMO & VOUCHER KETIKA MASUK
     ========================================================= */
  promos: [
    {
      code: "PASARINBARU",
      category: "diskon",
      title: "Voucher Pengguna Baru",
      desc: "Diskon 100% s.d Rp100.000 tanpa minimum transaksi",
      valText: "Rp100RB",
      typeText: "Diskon 100%",
      icon: "🎁",
      minSpend: "Min. Belanja Rp0",
      validUntil: "Berlaku 7 hari sejak klaim",
      quota: "Sisa 142 voucher hari ini"
    },
    {
      code: "ONGKIRXTRA",
      category: "ongkir",
      title: "Gratis Ongkir Xtra Se-Indonesia",
      desc: "Subsidi ongkir s.d Rp50.000 ke seluruh nusantara",
      valText: "GRATIS",
      typeText: "Ongkir Rp0",
      icon: "🚚",
      minSpend: "Min. Belanja Rp30.000",
      validUntil: "Berlaku s.d akhir bulan",
      quota: "Kuota tersedia"
    },
    {
      code: "FLASHSALE80",
      category: "diskon",
      title: "Flash Sale Kilat Super Murah",
      desc: "Diskon ekstra s.d 80% untuk produk gadget & fashion pilihan",
      valText: "80% OFF",
      typeText: "Flash Sale",
      icon: "⚡",
      minSpend: "Pukul 12:00 & 20:00 WIB",
      validUntil: "Berakhir dalam 3 jam",
      quota: "Sisa 35 kuota"
    },
    {
      code: "CASHBACK50",
      category: "cashback",
      title: "Cashback Kilat 50% 168Pay",
      desc: "Cashback Koin s.d Rp50.000 via GoPay, DANA & OVO",
      valText: "50% CB",
      typeText: "Cashback Koin",
      icon: "💰",
      minSpend: "Min. Belanja Rp50.000",
      validUntil: "Khusus pembayaran digital",
      quota: "Sisa 85 voucher"
    },
    {
      code: "PILIHLOKAL",
      category: "lokal",
      title: "Bangga Buatan Lokal (UMKM)",
      desc: "Potongan langsung Rp25.000 khusus produk UMKM terverifikasi",
      valText: "Rp25RB",
      typeText: "Produk Lokal",
      icon: "🏬",
      minSpend: "Min. Belanja Rp75.000",
      validUntil: "Dukung Produk Lokal",
      quota: "Kuota spesial UMKM"
    },
    {
      code: "GAJIANHEMAT",
      category: "diskon",
      title: "Ekstra Diskon Gajian (Payday Sale)",
      desc: "Ekstra potongan 15% maks. Rp150.000 untuk semua kategori",
      valText: "15% OFF",
      typeText: "Payday Extra",
      icon: "🛍️",
      minSpend: "Min. Belanja Rp150.000",
      validUntil: "Berlaku minggu gajian",
      quota: "Sisa 64 voucher"
    }
  ],

  activePromoTab: 'all',
  claimedPromos: [],
  activeHeroSlideIndex: 0,
  heroSlideTimer: null,

  // 4 Slide Hero Banner Interaktif 168 Parts (Mendukung YouTube, Promo, & Produk Baru)
  heroSlides: [
    {
      badge: '🔥 PRODUK TERBARU',
      title: 'LCD iPhone 11 Incell True Tone Grade A+',
      pills: [
        '📱 Layar Jernih & Presisi Tinggi',
        '🛡️ Garansi Toko Langsung Tukar',
        '🚚 Stok Siap Kirim Hari Ini'
      ],
      modelImage: 'images/categories/cat-lcd.svg',
      bgGradient: 'linear-gradient(135deg, #c92a10 0%, #d73211 100%)',
      targetUrl: '#/product/168-lcd-ip11',
      actionText: 'Lihat Produk ↗',
      actionIcon: '📱'
    },
    {
      badge: '✨ 168 PARTS SURABAYA',
      title: 'Pusat Sparepart & Alat Servis HP Terlengkap',
      pills: [
        '🏷️ LCD & Baterai Bergaransi',
        '⚡ Promo Pengguna Baru: Diskon 50RB',
        '⭐ Sparepart Presisi Siap Kirim'
      ],
      modelImage: 'images/hero-banner-main.svg',
      bgGradient: 'linear-gradient(135deg, #881337 0%, #ee4d2d 100%)',
      targetUrl: 'login.html?promo=newuser#register',
      actionText: 'Daftar & Klaim 50RB ↗',
      actionIcon: '🎁'
    },
    {
      badge: '▶️ YOUTUBE CHANNEL RESMI',
      title: 'Tutorial Servis & Review Sparepart 168 Parts',
      pills: [
        '🔧 Cara Pasang & Tes Touchscreen',
        '🔋 Solusi Baterai Presisi & Awet',
        '🎥 Tonton Gratis di YouTube'
      ],
      modelImage: 'images/categories/cat-tools.svg',
      bgGradient: 'linear-gradient(135deg, #7f1d1d 0%, #b91c1c 100%)',
      targetUrl: 'https://www.youtube.com',
      actionText: 'Tonton di YouTube ▶',
      actionIcon: '📺'
    },
    {
      badge: '🎟️ VOUCHER SPESIAL TEKNISI',
      title: 'Klaim Voucher Diskon 100RB & Bebas Ongkir',
      pills: [
        '💰 Potongan Belanja s.d 100RB',
        '📦 Bebas Ongkir se-Indonesia',
        '⚡ Kuota Terbatas untuk Member'
      ],
      modelImage: 'images/categories/cat-lem.svg',
      bgGradient: 'linear-gradient(135deg, #881337 0%, #ff6633 100%)',
      targetUrl: '#promo',
      actionText: 'Klaim Voucher ↗',
      actionIcon: '🏷️'
    }
  ],

  banners: {
    left: null,
    right: {
      title: 'Flash Sale & Promo Spesial Teknisi',
      pill1Title: 'DISKON S.D.',
      pill1Val: '50%',
      pill2Title: 'VOUCHER',
      pill2Val: '100RB',
      modelImage1: 'images/categories/cat-lcd.svg',
      modelImage2: 'images/categories/cat-solder.svg',
      bgGradient: 'linear-gradient(135deg, #c92a10 0%, #d73211 50%, #ee4d2d 100%)',
      targetUrl: '#promo'
    }
  },

  async loadBanners() {
    this.initHeroSlider();

    try {
      const res = await fetch(`${window.PasarinAPI.baseUrl}/banners`);
      const data = await res.json();
      if (data && data.success && data.data) {
        this.banners = data.data;
        if (data.data.left) {
          // Sinkronkan slide pertama dengan konfigurasi admin
          this.heroSlides[0] = {
            ...this.heroSlides[0],
            badge: data.data.left.badge || this.heroSlides[0].badge,
            title: data.data.left.title || this.heroSlides[0].title,
            pills: Array.isArray(data.data.left.pills) && data.data.left.pills.length ? data.data.left.pills : this.heroSlides[0].pills,
            modelImage: data.data.left.modelImage || this.heroSlides[0].modelImage,
            bgGradient: data.data.left.bgGradient || this.heroSlides[0].bgGradient,
            targetUrl: data.data.left.targetUrl || this.heroSlides[0].targetUrl
          };
          this.renderHeroSlide(this.activeHeroSlideIndex);
        }
        if (data.data.right) {
          this.renderRightBanner(data.data.right);
        }
      }
    } catch (e) {
      console.warn('Gagal fetch banner dari server, menggunakan slide default 168 Parts:', e);
    }
  },

  initHeroSlider() {
    this.renderHeroSlide(this.activeHeroSlideIndex);
    this.renderRightBanner(this.banners.right);

    // Banner dikunci stabil pada tampilan yang dipilih user (tidak berganti otomatis agar tidak ngelag/berubah)
    if (this.heroSlideTimer) clearInterval(this.heroSlideTimer);
    this.heroSlideTimer = null;
  },

  goToSlide(index) {
    if (index >= 0 && index < this.heroSlides.length) {
      this.activeHeroSlideIndex = index;
      this.renderHeroSlide(index);
    }
  },

  nextSlide() {
    this.activeHeroSlideIndex = (this.activeHeroSlideIndex + 1) % this.heroSlides.length;
    this.renderHeroSlide(this.activeHeroSlideIndex);
  },

  renderHeroSlide(index) {
    const slide = this.heroSlides[index];
    if (!slide) return;

    const elLeft = document.getElementById('hero-banner-left');
    const elBadge = document.getElementById('banner-left-badge');
    const elTitle = document.getElementById('banner-left-title');
    const elPills = document.getElementById('banner-left-pills');
    const elImg = document.getElementById('banner-left-img');
    const elActionText = document.getElementById('banner-action-text');
    const elActionIcon = document.getElementById('banner-action-icon');

    if (elLeft) {
      if (slide.bgGradient) elLeft.style.background = slide.bgGradient;
      elLeft.style.cursor = 'pointer';
      elLeft.setAttribute('title', `Klik untuk membuka: ${slide.targetUrl}`);
    }

    if (elBadge) elBadge.textContent = slide.badge;
    if (elTitle) elTitle.textContent = slide.title;
    if (elImg && slide.modelImage) elImg.src = slide.modelImage;

    if (elPills && Array.isArray(slide.pills)) {
      elPills.innerHTML = slide.pills.map(p => `
        <span class="shopee-pill">${p}</span>
      `).join('');
    }

    if (elActionText) {
      elActionText.textContent = slide.actionText || 'Buka Link ↗';
    }
    if (elActionIcon) {
      elActionIcon.textContent = slide.actionIcon || '🚀';
    }

    // Perbarui indikator titik aktif
    const dots = document.querySelectorAll('.shopee-dots .dot');
    dots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === index);
    });
  },

  renderRightBanner(right) {
    if (!right) return;
    const elRight = document.getElementById('hero-banner-right');
    const elImg1 = document.getElementById('banner-right-img1');
    const elImg2 = document.getElementById('banner-right-img2');
    const elPill1Title = document.getElementById('banner-right-pill1-title');
    const elPill1Val = document.getElementById('banner-right-pill1-val');
    const elPill2Title = document.getElementById('banner-right-pill2-title');
    const elPill2Val = document.getElementById('banner-right-pill2-val');

    if (elRight) {
      if (right.bgGradient) elRight.style.background = right.bgGradient;
      elRight.style.cursor = 'pointer';
      elRight.setAttribute('title', `Klik untuk membuka: ${right.targetUrl || '#promo'}`);
    }
    if (elImg1 && right.modelImage1) elImg1.src = right.modelImage1;
    if (elImg2 && right.modelImage2) elImg2.src = right.modelImage2;
    if (elPill1Title && right.pill1Title) elPill1Title.textContent = right.pill1Title;
    if (elPill1Val && right.pill1Val) elPill1Val.textContent = right.pill1Val;
    if (elPill2Title && right.pill2Title) elPill2Title.textContent = right.pill2Title;
    if (elPill2Val && right.pill2Val) elPill2Val.textContent = right.pill2Val;
  },

  onHeroBannerLeftClick(event) {
    if (event && (event.target.closest('.shopee-dots') || event.target.classList.contains('dot'))) return;
    const slide = this.heroSlides[this.activeHeroSlideIndex] || {};
    const targetUrl = slide.targetUrl || 'login.html?promo=newuser#register';
    this.handleBannerClick(targetUrl);
  },

  onHeroBannerRightClick(event) {
    const targetUrl = (this.banners && this.banners.right && this.banners.right.targetUrl) || '#promo';
    this.handleBannerClick(targetUrl);
  },

  handleBannerClick(targetUrl) {
    if (!targetUrl) return;
    targetUrl = targetUrl.trim();

    // 1. YouTube Video / Channel Link
    const isYoutube = /(youtube\.com|youtu\.be)/i.test(targetUrl);
    if (isYoutube) {
      let ytUrl = targetUrl;
      if (!/^https?:\/\//i.test(ytUrl)) {
        ytUrl = 'https://' + ytUrl;
      }
      if (window.showToast) window.showToast('Membuka video YouTube di tab baru...', 'info');
      window.open(ytUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    // 2. Website Eksternal (contoh: https://google.com atau www.domain.com)
    const isExternal = /^(https?:\/\/|www\.)/i.test(targetUrl) || (targetUrl.includes('.') && !targetUrl.startsWith('#') && !targetUrl.endsWith('.html'));
    if (isExternal) {
      let extUrl = targetUrl;
      if (!/^https?:\/\//i.test(extUrl)) {
        extUrl = 'https://' + extUrl;
      }
      if (window.showToast) window.showToast('Membuka tautan di tab baru...', 'info');
      window.open(extUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    // 3. Link Pendaftaran / Login Pengguna Baru
    if (targetUrl.startsWith('login.html')) {
      if (window.showToast) window.showToast('Mengarahkan ke halaman pendaftaran promo baru...', 'info');
      window.location.href = targetUrl;
      return;
    }

    // 4. Modal Klaim Promo / Voucher
    if (targetUrl === '#promo' || targetUrl === 'promo' || targetUrl.includes('promoModal')) {
      this.openPromoModal();
      return;
    }

    // 5. Link Produk Baru / Detail Produk Spesifik (#/product/:id atau ID Produk)
    let prodId = null;
    if (targetUrl.startsWith('#/product/')) {
      prodId = targetUrl.replace('#/product/', '').split('?')[0].trim();
    } else if (this.products && this.products.some(p => p.id === targetUrl)) {
      prodId = targetUrl;
    }

    if (prodId) {
      this.openProductDetail(prodId);
      return;
    }

    // 6. Rute Hash Internal Toko (#/search, #/cart, dll)
    if (targetUrl.startsWith('#')) {
      window.location.hash = targetUrl;
      return;
    }

    // 7. Fallback navigasi umum
    window.location.href = targetUrl;
  },

  async initPromoSystem() {
    try {
      const stored = localStorage.getItem('pasarin_claimed_promos');
      this.claimedPromos = stored ? JSON.parse(stored) : [];
    } catch (e) {
      this.claimedPromos = [];
    }

    try {
      const data = await window.PasarinAPI.getPromos();
      if (data && data.success && Array.isArray(data.data) && data.data.length > 0) {
        this.promos = data.data.map(p => {
          const remaining = p.remainingQuota !== undefined ? Number(p.remainingQuota) : Math.max(0, (p.quota || 100) - (p.usedCount || 0));
          const userClaims = Number(p.userClaimCount || 0);
          return {
            code: p.code,
            category: p.category || 'diskon',
            title: p.title || p.code,
            desc: p.description || '',
            valText: p.discountType === 'percent' ? `${p.discountValue}% OFF` : (p.category === 'ongkir' ? 'GRATIS' : (p.discountValue >= 1000 ? `Rp${Math.round(p.discountValue/1000)}RB` : `Rp${p.discountValue}`)),
            typeText: p.discountType === 'percent' ? `Diskon ${p.discountValue}%` : (p.category === 'ongkir' ? 'Ongkir Rp0' : `Potongan Rp${p.discountValue.toLocaleString('id-ID')}`),
            icon: p.category === 'ongkir' ? '🚚' : (p.category === 'cashback' ? '💰' : (p.category === 'lokal' ? '🏬' : '🎁')),
            minSpend: p.minSpend > 0 ? `Min. Belanja Rp${p.minSpend.toLocaleString('id-ID')}` : 'Min. Belanja Rp0',
            validUntil: 'Berlaku s.d akhir bulan',
            quota: `Sisa ${remaining} voucher`,
            remainingQuota: remaining,
            userClaimCount: userClaims,
            userAvailableCount: Number(p.userAvailableCount || 0),
            maxClaimPerUser: Number(p.maxClaimPerUser || 3),
            isSoldOut: Boolean(p.isSoldOut || remaining <= 0),
            isMaxClaimed: Boolean(p.isMaxClaimed || userClaims >= 3),
            canClaim: Boolean(p.canClaim !== undefined ? p.canClaim : (remaining > 0 && userClaims < 3))
          };
        });
      }
    } catch (e) {
      console.warn('Gagal memuat promo dari server', e);
    }

    this.renderPromoTickets();
    this.updatePromoBadgeCount();

    // Cek parameter login sukses (?login_success=1)
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('login_success') || urlParams.has('welcome')) {
      // Bersihkan URL query tanpa refresh
      const cleanUrl = window.location.origin + window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);

      setTimeout(() => {
        if (window.showToast) {
          window.showToast('🎉 Selamat datang di 168 Parts! Klaim voucher belanja Anda.', 'success');
        }
        this.openPromoModal();
      }, 500);
      return;
    }

    // Auto pop up dinonaktifkan agar tidak mengganggu navigasi pembeli di HP/Desktop.
    // Modal Promo hanya dibuka saat pengguna menekan tombol Promo / Voucher secara eksplisit.
  },

  openPromoModal() {
    const modal = document.getElementById('promo-modal-overlay');
    if (modal) {
      modal.classList.add('active');
      sessionStorage.setItem('pasarin_promo_shown', 'true');
    }
  },

  closePromoModal() {
    const modal = document.getElementById('promo-modal-overlay');
    const chk = document.getElementById('chk-dont-show-promo');
    if (chk && chk.checked) {
      localStorage.setItem('pasarin_promo_dismissed_date', new Date().toDateString());
    }
    if (modal) {
      modal.classList.remove('active');
    }
  },

  /* =========================================================
     PUSAT NOTIFIKASI & BROADCAST TOKO (168 PARTS)
     ========================================================= */
  async fetchNotifications() {
    try {
      const user = window.PasarinAuth?.currentUser || (localStorage.getItem('pasarin_user') ? JSON.parse(localStorage.getItem('pasarin_user')) : null);
      const userId = user ? (user.id || user.username || user.email) : null;
      const res = await PasarinAPI.getNotifications(userId);
      if (res && res.success && Array.isArray(res.data)) {
        this.notifications = res.data;
        this.unreadNotificationsCount = typeof res.unread_count === 'number' ? res.unread_count : 0;
        this.updateNotificationBadges();
        
        // Jika modal sedang terbuka, perbarui isinya secara live
        const modal = document.getElementById('notification-modal-overlay');
        if (modal && modal.classList.contains('active')) {
          this.renderNotificationList();
        }
      }
    } catch (e) {
      console.warn('Gagal fetch notifikasi:', e);
    }
  },

  updateNotificationBadges() {
    const badge = document.getElementById('nav-notif-badge');
    const profBadge = document.getElementById('prof-notif-badge');
    const count = this.unreadNotificationsCount;

    if (badge) {
      if (count > 0) {
        badge.textContent = count > 99 ? '99+' : count;
        badge.style.display = 'inline-block';
      } else {
        badge.style.display = 'none';
      }
    }

    if (profBadge) {
      if (count > 0) {
        profBadge.textContent = count > 99 ? '99+' : count;
        profBadge.style.display = 'inline-block';
      } else {
        profBadge.style.display = 'none';
      }
    }
  },

  openNotificationModal() {
    const modal = document.getElementById('notification-modal-overlay');
    if (modal) {
      modal.classList.add('active');
      this.fetchNotifications().then(() => {
        this.renderNotificationList();
      });
    }
  },

  closeNotificationModal() {
    const modal = document.getElementById('notification-modal-overlay');
    if (modal) {
      modal.classList.remove('active');
    }
  },

  filterNotificationCategory(category, btnElement) {
    this.activeNotificationFilter = category || 'all';
    const tabBtns = document.querySelectorAll('.notif-tab-item');
    tabBtns.forEach(btn => btn.classList.remove('active'));
    if (btnElement) {
      btnElement.classList.add('active');
    }
    this.renderNotificationList();
  },

  renderNotificationList() {
    const container = document.getElementById('notification-items-list');
    if (!container) return;

    let items = this.notifications || [];
    if (this.activeNotificationFilter && this.activeNotificationFilter !== 'all') {
      items = items.filter(n => (n.category || 'system') === this.activeNotificationFilter);
    }

    if (items.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:44px 20px; color:#94a3b8;">
          <span style="font-size:36px; display:block; margin-bottom:10px;">🔕</span>
          <h4 style="font-size:14px; font-weight:800; color:#475569; margin:0 0 4px 0;">Tidak Ada Notifikasi</h4>
          <p style="font-size:12px; margin:0; color:#94a3b8;">Semua pengumuman dan promo terbaru akan langsung muncul di sini.</p>
        </div>
      `;
      return;
    }

    const catMeta = {
      promo: { label: 'PROMO & DISKON', icon: '🎟️', badgeClass: 'notif-tag-promo' },
      info: { label: 'RESTOK & INFO', icon: '📦', badgeClass: 'notif-tag-info' },
      system: { label: 'INFO TOKO', icon: '⚙️', badgeClass: 'notif-tag-system' }
    };

    container.innerHTML = items.map(n => {
      const meta = catMeta[n.category] || catMeta.system;
      const isUnread = !n.is_read;
      const dateStr = n.created_at ? new Date(n.created_at).toLocaleString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      }) : 'Hari ini';

      const actionBtn = n.action_url ? `
        <a href="${n.action_url}" onclick="PasarinApp.handleNotificationClick('${n.id}', '${n.action_url}')" class="btn-notif-action">
          <span>${n.action_label || 'Lihat Selengkapnya'}</span>
          <span>&rarr;</span>
        </a>
      ` : `
        <button type="button" class="btn-notif-action" style="background:#f1f5f9; color:#475569;" onclick="PasarinApp.markNotificationAsRead('${n.id}')">
          ✓ Ditandai Dibaca
        </button>
      `;

      return `
        <div class="notif-card-item ${isUnread ? 'unread' : ''}" id="notif-card-${n.id}" onclick="if(!event.target.closest('a, button')) PasarinApp.markNotificationAsRead('${n.id}')" style="cursor:pointer;">
          <div class="notif-card-icon">
            ${meta.icon}
          </div>
          <div class="notif-card-content">
            <div class="notif-card-header">
              <span class="notif-tag-badge ${meta.badgeClass}">
                ${meta.label}
              </span>
              <div class="notif-card-time">
                <span>🕒 ${dateStr}</span>
                ${isUnread ? '<span class="notif-unread-dot" title="Belum dibaca"></span>' : ''}
              </div>
            </div>
            <h4 class="notif-card-title">${n.title || 'Pengumuman'}</h4>
            <p class="notif-card-desc">${n.message || ''}</p>
            <div class="notif-card-actions">
              ${actionBtn}
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  async handleNotificationClick(id, url) {
    await this.markNotificationAsRead(id);
    this.closeNotificationModal();
    if (url && url.startsWith('#')) {
      window.location.hash = url;
    }
  },

  async markNotificationAsRead(id) {
    if (!id) return;
    const item = this.notifications.find(n => n.id === id);
    if (item && !item.is_read) {
      item.is_read = true;
      if (this.unreadNotificationsCount > 0) {
        this.unreadNotificationsCount--;
        this.updateNotificationBadges();
      }
      const card = document.getElementById(`notif-card-${id}`);
      if (card) {
        card.classList.remove('unread');
        const dot = card.querySelector('.notif-unread-dot');
        if (dot) dot.remove();
      }
      try {
        const user = window.PasarinAuth?.currentUser || (localStorage.getItem('pasarin_user') ? JSON.parse(localStorage.getItem('pasarin_user')) : null);
        const userId = user ? (user.id || user.username || user.email) : null;
        await PasarinAPI.markNotificationRead(id, userId);
      } catch (e) {
        console.warn('Gagal sync read notif:', e);
      }
    }
  },

  async markAllNotificationsRead() {
    try {
      const user = window.PasarinAuth?.currentUser || (localStorage.getItem('pasarin_user') ? JSON.parse(localStorage.getItem('pasarin_user')) : null);
      const userId = user ? (user.id || user.username || user.email) : null;
      await PasarinAPI.markAllNotificationsRead(userId);
      this.notifications.forEach(n => { n.is_read = true; });
      this.unreadNotificationsCount = 0;
      this.updateNotificationBadges();
      this.renderNotificationList();
      if (window.showToast) {
        window.showToast('Semua notifikasi toko telah ditandai sudah dibaca ✅', 'success');
      }
    } catch (e) {
      console.warn('Gagal mark all read:', e);
    }
  },

  filterPromoTab(category, btnElement) {
    this.activePromoTab = category;
    const tabBtns = document.querySelectorAll('.promo-tab-item');
    tabBtns.forEach(btn => {
      btn.classList.remove('active');
      btn.style.background = '#f8fafc';
      btn.style.color = '#475569';
      btn.style.borderColor = '#e2e8f0';
      btn.style.boxShadow = 'none';
      const lbl = btn.querySelector('.tab-label');
      if (lbl) lbl.style.color = '#475569';
    });
    if (btnElement) {
      btnElement.classList.add('active');
      btnElement.style.background = 'linear-gradient(135deg, #ee4d2d 0%, #ff6633 100%)';
      btnElement.style.color = '#ffffff';
      btnElement.style.borderColor = '#ee4d2d';
      btnElement.style.boxShadow = '0 3px 10px rgba(238, 77, 45, 0.28)';
      const lbl = btnElement.querySelector('.tab-label');
      if (lbl) lbl.style.color = '#ffffff';
    }
    this.renderPromoTickets();
  },

  renderPromoTickets() {
    const listEl = document.getElementById('promo-ticket-list');
    if (!listEl) return;

    // Perbarui label tab dengan jumlah voucher terkini
    const tabAllLabel = document.querySelector('#promo-tab-all .tab-label') || document.querySelector('.promo-tabs-bar .promo-tab-item');
    if (tabAllLabel && this.promos) {
      tabAllLabel.textContent = `Semua Promo (${this.promos.length})`;
    }

    let filtered = this.promos || [];
    if (this.activePromoTab !== 'all') {
      filtered = this.promos.filter(p => p.category === this.activePromoTab);
    }

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div style="text-align:center; padding:40px 20px; background:#ffffff; border-radius:12px; border:1px dashed #cbd5e1; color:#64748b;">
          <div style="font-size:36px; margin-bottom:8px;">🎟️</div>
          <div style="font-weight:800; font-size:14px; color:#1e293b;">Belum ada voucher aktif di kategori ini</div>
          <div style="font-size:12px; margin-top:4px; color:#94a3b8;">Silakan klik tab "Semua Promo" untuk melihat semua voucher yang tersedia.</div>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map(p => {
      const claimCount = Number(p.userClaimCount || 0);
      const isMaxClaimed = claimCount >= 3;
      const remainingQuota = p.remainingQuota !== undefined ? Number(p.remainingQuota) : 100;
      const isSoldOut = Boolean(p.isSoldOut || remainingQuota <= 0);

      let claimBtnHtml = '';
      if (isSoldOut) {
        claimBtnHtml = `
          <button class="btn-claim-voucher" disabled style="background:#cbd5e1; color:#64748b; cursor:not-allowed; border:none; padding:8px 12px; border-radius:6px; font-weight:700; font-size:12px;">
            Habis
          </button>
        `;
      } else if (isMaxClaimed) {
        claimBtnHtml = `
          <button class="btn-claim-voucher claimed" disabled style="background:#f1f5f9; color:#059669; border:1px solid #a7f3d0; cursor:not-allowed; padding:8px 12px; border-radius:6px; font-weight:800; font-size:11.5px;" title="Batas maksimal 3 voucher telah tercapai">
            ✓ Maks. 3/3
          </button>
        `;
      } else if (claimCount > 0) {
        claimBtnHtml = `
          <button class="btn-claim-voucher" onclick="PasarinApp.claimPromo('${p.code}', this)" style="background:linear-gradient(135deg, #ee4d2d 0%, #ff6633 100%); color:#fff; border:none; padding:8px 12px; border-radius:6px; font-weight:800; font-size:11.5px; cursor:pointer;" title="Klaim lagi (+1 voucher)">
            +1 Klaim (${claimCount}/3)
          </button>
        `;
      } else {
        claimBtnHtml = `
          <button class="btn-claim-voucher" onclick="PasarinApp.claimPromo('${p.code}', this)" style="background:linear-gradient(135deg, #ee4d2d 0%, #ff6633 100%); color:#fff; border:none; padding:8px 14px; border-radius:6px; font-weight:800; font-size:12px; cursor:pointer;" title="Klaim voucher (maks. 3 per akun)">
            🎟️ Klaim (0/3)
          </button>
        `;
      }

      const catBadges = {
        ongkir: '<span style="background:#e0f2fe; color:#0369a1; font-size:10px; font-weight:800; padding:2px 7px; border-radius:4px; text-transform:uppercase;">🚚 GRATIS ONGKIR</span>',
        cashback: '<span style="background:#fef3c7; color:#b45309; font-size:10px; font-weight:800; padding:2px 7px; border-radius:4px; text-transform:uppercase;">💰 CASHBACK</span>',
        lokal: '<span style="background:#f3e8ff; color:#7e22ce; font-size:10px; font-weight:800; padding:2px 7px; border-radius:4px; text-transform:uppercase;">🏬 BRAND LOKAL</span>',
        diskon: '<span style="background:#fee2e2; color:#ee4d2d; font-size:10px; font-weight:800; padding:2px 7px; border-radius:4px; text-transform:uppercase;">🏷️ DISKON</span>'
      };
      const catBadge = catBadges[p.category] || '<span style="background:#fee2e2; color:#ee4d2d; font-size:10px; font-weight:800; padding:2px 7px; border-radius:4px; text-transform:uppercase;">🎁 PROMO</span>';

      return `
        <div class="promo-ticket" data-code="${p.code}">
          <div class="ticket-left">
            <span class="ticket-val">${p.valText}</span>
            <span class="ticket-type-lbl">${p.typeText}</span>
          </div>
          <div class="ticket-center">
            <div class="ticket-head-row">
              ${catBadge}
              <h4 class="ticket-title" title="${p.title}">${p.title}</h4>
            </div>
            <div class="ticket-meta">
              <span class="ticket-min-spend">${p.minSpend}</span>
              <span class="ticket-code-pill" onclick="PasarinApp.copyPromoCode('${p.code}', this)" title="Klik untuk salin kode voucher">
                <b>${p.code}</b> 📋
              </span>
            </div>
          </div>
          <div class="ticket-right">
            ${claimBtnHtml}
          </div>
        </div>
      `;
    }).join('');
  },

  async claimPromo(code, btn) {
    if (!code) return;
    const cleanCode = code.trim().toUpperCase();

    try {
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Memproses...';
      }

      const res = await PasarinAPI.claimPromo(cleanCode);
      if (res && res.success && res.data) {
        const p = this.promos.find(x => x.code.toUpperCase() === cleanCode);
        if (p) {
          p.userClaimCount = res.data.claimCount;
          p.remainingQuota = res.data.remainingQuota;
          p.quota = `Sisa: ${res.data.remainingQuota} kuota`;
          p.isMaxClaimed = res.data.claimCount >= 3;
          p.isSoldOut = res.data.remainingQuota <= 0;
          p.canClaim = !p.isSoldOut && !p.isMaxClaimed;
        }

        if (!this.claimedPromos.includes(cleanCode)) {
          this.claimedPromos.push(cleanCode);
          localStorage.setItem('pasarin_claimed_promos', JSON.stringify(this.claimedPromos));
        }

        this.renderPromoTickets();
        this.updatePromoBadgeCount();

        if (window.showToast) {
          window.showToast(res.message || `✓ Berhasil klaim voucher "${cleanCode}" (${res.data.claimCount}/3)!`, 'success');
        }

        // Jika berada di checkout, pasang voucher langsung
        if (window.location.hash.startsWith('#/checkout') && window.PasarinCart) {
          window.PasarinCart.applyVoucher(cleanCode);
          this.closePromoModal();
        }
      } else {
        if (window.showToast) {
          window.showToast(res ? res.message : `Gagal klaim voucher "${cleanCode}".`, 'warning');
        }
        this.renderPromoTickets();
      }
    } catch (err) {
      if (window.showToast) {
        window.showToast('Gagal menghubungi server untuk klaim voucher.', 'error');
      }
      this.renderPromoTickets();
    }
  },

  async claimCustomPromoInput() {
    const input = document.getElementById('custom-promo-code-input');
    if (!input) return;
    const code = input.value.trim().toUpperCase();
    if (!code) {
      if (window.showToast) window.showToast('Silakan ketik kode voucher / promo terlebih dahulu.', 'warning');
      return;
    }

    input.value = '';
    await this.claimPromo(code);
  },

  async claimAllPromos() {
    const claimAllBtn = document.getElementById('btn-claim-all');
    if (claimAllBtn) {
      claimAllBtn.textContent = 'Sedang Mengklaim...';
      claimAllBtn.disabled = true;
    }

    let claimedSuccess = 0;
    for (const p of this.promos) {
      if (!p.isSoldOut && (p.userClaimCount || 0) < 3) {
        try {
          const res = await PasarinAPI.claimPromo(p.code);
          if (res && res.success && res.data) {
            claimedSuccess++;
            p.userClaimCount = res.data.claimCount;
            p.remainingQuota = res.data.remainingQuota;
            p.quota = `Sisa: ${res.data.remainingQuota} kuota`;
            p.isMaxClaimed = res.data.claimCount >= 3;
            p.isSoldOut = res.data.remainingQuota <= 0;
            p.canClaim = !p.isSoldOut && !p.isMaxClaimed;
          }
        } catch (e) {}
      }
    }

    this.renderPromoTickets();
    this.updatePromoBadgeCount();

    if (claimAllBtn) {
      claimAllBtn.textContent = '✓ Selesai Diklaim!';
      claimAllBtn.style.background = '#10b981';
      setTimeout(() => {
        claimAllBtn.textContent = '⚡ Klaim Semua Voucher';
        claimAllBtn.style.background = '';
        claimAllBtn.disabled = false;
      }, 3000);
    }

    if (window.showToast) {
      if (claimedSuccess > 0) {
        if (window.PasarinAnimations) {
          window.PasarinAnimations.launchCheckoutCelebration();
        }
        window.showToast(`🎉 Berhasil mengklaim ${claimedSuccess} voucher belanja ke akun Anda! (Maks 3 per voucher)`, 'success');
      } else {
        window.showToast('Seluruh voucher promo sudah mencapai batas maksimal klaim Anda (3/3).', 'info');
      }
    }
  },

  copyPromoCode(code, btnElement) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).then(() => {
        if (btnElement) {
          const originalText = btnElement.innerHTML;
          btnElement.innerHTML = '✓ Disalin!';
          btnElement.style.background = '#10b981';
          btnElement.style.color = '#ffffff';
          btnElement.style.borderColor = '#10b981';
          setTimeout(() => {
            btnElement.innerHTML = originalText;
            btnElement.style.background = '';
            btnElement.style.color = '';
            btnElement.style.borderColor = '';
          }, 2000);
        }
        if (window.showToast) {
          window.showToast(`✓ Kode promo "${code}" berhasil disalin ke clipboard!`, 'success');
        }
      }).catch(() => {
        if (window.showToast) window.showToast(`Kode promo: ${code}`, 'info');
      });
    } else {
      if (window.showToast) window.showToast(`Kode promo: ${code}`, 'info');
    }
  },

  updatePromoBadgeCount() {
    const badge = document.getElementById('fab-voucher-count');
    if (badge) {
      const remaining = this.promos.length - this.claimedPromos.length;
      badge.textContent = remaining > 0 ? remaining : '✓';
      badge.style.background = remaining > 0 ? '#ffffff' : '#10b981';
      badge.style.color = remaining > 0 ? '#ee4d2d' : '#ffffff';
    }
    const tabAll = document.querySelector('#promo-tab-all .tab-label') || document.getElementById('promo-tab-all') || document.querySelector('.promo-tabs-bar .promo-tab-item');
    if (tabAll && this.promos) {
      tabAll.textContent = `Semua Promo (${this.promos.length})`;
    }
  },

  bindGlobalEvents() {
    const homeForm = document.getElementById('form-home');
    if (homeForm) {
      homeForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = homeForm.querySelector('input');
        const q = input ? input.value.trim() : '';
        if (window.PasarinSearchHistory && q) {
          window.PasarinSearchHistory.recordSearch(q);
        }
        window.location.hash = `#/search?q=${encodeURIComponent(q)}`;
      });
    }

    const searchForm = document.getElementById('form-search');
    if (searchForm) {
      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = searchForm.querySelector('input');
        const q = input ? input.value.trim() : '';
        if (window.PasarinSearchHistory && q) {
          window.PasarinSearchHistory.recordSearch(q);
        }
        window.location.hash = `#/search?q=${encodeURIComponent(q)}`;
      });
    }
  }
};

/* =========================================================
   Pencarian Sering & Riwayat Keyword Dinamis (Pasarin Search History)
   ========================================================= */
const PasarinSearchHistory = {
  STORAGE_KEY: 'pasarin_frequent_searches',

  DEFAULT_SUGGESTIONS: [
    { term: 'LCD iPhone 11', count: 28 },
    { term: 'Baterai Original', count: 24 },
    { term: 'Lem LANRUI I9', count: 20 },
    { term: 'IC Power & Charger', count: 18 },
    { term: 'Solder & Blower', count: 15 },
    { term: 'Backdoor Glass', count: 12 },
    { term: 'Multitester Digital', count: 10 }
  ],

  init() {
    this.renderFrequentTags();
  },

  getHistory() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Gagal membaca history pencarian', e);
    }
    return [...this.DEFAULT_SUGGESTIONS];
  },

  recordSearch(rawTerm) {
    if (!rawTerm) return;
    const term = rawTerm.trim();
    if (term.length < 2) return;

    let history = this.getHistory();
    const existingIdx = history.findIndex(it => it.term.toLowerCase() === term.toLowerCase());

    if (existingIdx !== -1) {
      history[existingIdx].count = (history[existingIdx].count || 1) + 1;
      history[existingIdx].lastSearched = Date.now();
    } else {
      history.unshift({
        term: term,
        count: 1,
        lastSearched: Date.now()
      });
    }

    // Urutkan berdasarkan frekuensi pencarian (count) terbanyak, lalu waktu terbaru
    history.sort((a, b) => (b.count - a.count) || ((b.lastSearched || 0) - (a.lastSearched || 0)));

    // Batasi hingga 15 kata kunci teratas
    history = history.slice(0, 15);

    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(history));
    } catch (e) {}

    this.renderFrequentTags();
  },

  renderFrequentTags() {
    const container = document.getElementById('search-frequent-tags');
    if (!container) return;

    const history = this.getHistory();
    const topKeywords = history.slice(0, 7);

    container.innerHTML = topKeywords.map(item => `
      <a href="#/search?q=${encodeURIComponent(item.term)}" 
         class="frequent-search-tag" 
         onclick="PasarinSearchHistory.handleTagClick('${item.term.replace(/'/g, "\\'")}')" 
         title="Sering dicari (${item.count}x)">
        ${item.term}
      </a>
    `).join('');
  },

  handleTagClick(term) {
    this.recordSearch(term);
    const homeInput = document.querySelector('#form-home input');
    if (homeInput) homeInput.value = term;
    const searchInput = document.querySelector('#form-search input');
    if (searchInput) searchInput.value = term;
  }
};

window.PasarinSearchHistory = PasarinSearchHistory;
window.PasarinApp = PasarinApp;

document.addEventListener('DOMContentLoaded', () => {
  if (window.PasarinAuth) window.PasarinAuth.init();
  if (window.PasarinCart) window.PasarinCart.init();
  if (window.PasarinSearchHistory) window.PasarinSearchHistory.init();
  if (window.PasarinApp) window.PasarinApp.init();
});
