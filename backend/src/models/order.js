module.exports = (sequelize, DataTypes) => {
  const Order = sequelize.define('Order', {
    id: {
      type: DataTypes.STRING(64),
      primaryKey: true
    },
    userId: {
      type: DataTypes.STRING(64),
      allowNull: false,
      field: 'user_id'
    },
    items: {
      type: DataTypes.TEXT,
      allowNull: false,
      get() {
        const raw = this.getDataValue('items');
        if (!raw) return [];
        try {
          return typeof raw === 'string' ? JSON.parse(raw) : raw;
        } catch (e) {
          return [];
        }
      },
      set(val) {
        this.setDataValue('items', typeof val === 'object' ? JSON.stringify(val) : val);
      }
    },
    shippingAddress: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'shipping_address'
    },
    paymentMethod: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: 'payment_method'
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    subtotal: {
      type: DataTypes.DOUBLE,
      allowNull: true,
      defaultValue: 0
    },
    promoCode: {
      type: DataTypes.STRING(64),
      allowNull: true,
      field: 'promo_code'
    },
    discountAmount: {
      type: DataTypes.DOUBLE,
      allowNull: true,
      defaultValue: 0,
      field: 'discount_amount'
    },
    totalAmount: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      field: 'total_amount'
    },
    earnedPoints: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 0,
      field: 'earned_points'
    },
    status: {
      type: DataTypes.STRING(50),
      defaultValue: 'Sedang Diproses'
    }
  }, {
    tableName: 'orders',
    timestamps: true,
    underscored: true
  });

  return Order;
};

