const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const QRCode = require('qrcode');

const Admin = require('./models/Admin');
const MenuItem = require('./models/MenuItem');
const Table = require('./models/Table');

dotenv.config();

const menuSeedData = [
  {
    name: 'Cappuccino',
    description: 'Rich espresso with velvety steamed milk foam.',
    category: 'Coffee',
    price: 180,
    image: '',
  },
  {
    name: 'Cold Brew',
    description: 'Slow-steeped coffee served chilled over ice.',
    category: 'Coffee',
    price: 160,
    image: '',
  },
  {
    name: 'Hazelnut Latte',
    description: 'Smooth espresso latte infused with hazelnut syrup.',
    category: 'Coffee',
    price: 210,
    image: '',
  },
  {
    name: 'Margherita Pizza',
    description: 'Classic tomato, mozzarella, and fresh basil.',
    category: 'Pizza',
    price: 320,
    image: '',
  },
  {
    name: 'Farmhouse Pizza',
    description: 'Loaded with mushrooms, capsicum, onions, and olives.',
    category: 'Pizza',
    price: 390,
    image: '',
  },
  {
    name: 'Pepperoni Pizza',
    description: 'Spicy pepperoni slices on melted mozzarella.',
    category: 'Pizza',
    price: 430,
    image: '',
  },
  {
    name: 'Crispy French Fries',
    description: 'Golden potato fries with peri-peri seasoning.',
    category: 'Snacks',
    price: 140,
    image: '',
  },
  {
    name: 'Paneer Tikka Bites',
    description: 'Smoky paneer cubes tossed in house masala.',
    category: 'Snacks',
    price: 220,
    image: '',
  },
  {
    name: 'Garlic Bread',
    description: 'Buttery toasted bread with garlic and herbs.',
    category: 'Snacks',
    price: 170,
    image: '',
  },
  {
    name: 'Chocolate Brownie',
    description: 'Warm gooey brownie served with choco drizzle.',
    category: 'Desserts',
    price: 190,
    image: '',
  },
  {
    name: 'Blueberry Cheesecake',
    description: 'Creamy cheesecake with tangy blueberry topping.',
    category: 'Desserts',
    price: 240,
    image: '',
  },
  {
    name: 'Classic Tiramisu',
    description: 'Coffee-soaked layers with mascarpone cream.',
    category: 'Desserts',
    price: 260,
    image: '',
  },
];

const seed = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is required in environment variables.');
    }

    const adminUsername = (process.env.ADMIN_USERNAME || 'admin').trim();
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

    if (!adminUsername || !adminPassword) {
      throw new Error('ADMIN_USERNAME and ADMIN_PASSWORD must be non-empty.');
    }

    await mongoose.connect(process.env.MONGO_URI);
    // eslint-disable-next-line no-console
    console.log('Connected to MongoDB for seeding...');

    await Promise.all([
      Admin.deleteMany({}),
      MenuItem.deleteMany({}),
      Table.deleteMany({}),
    ]);

    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    await Admin.create({
      username: adminUsername,
      password: hashedPassword,
    });

    await MenuItem.insertMany(menuSeedData);

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const tables = [1, 2, 3];

    for (const tableNumber of tables) {
      const qrUrl = `${frontendUrl}/table/${tableNumber}`;
      const qrCode = await QRCode.toDataURL(qrUrl);

      await Table.create({
        tableNumber,
        qrCode,
      });
    }

    // eslint-disable-next-line no-console
    console.log('✅ Seed completed successfully');
    // eslint-disable-next-line no-console
    console.log(
      `Admin credentials created: username=${adminUsername}, password source=${
        process.env.ADMIN_PASSWORD ? 'ADMIN_PASSWORD env var' : 'default (admin123)'
      }`
    );
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('❌ Seed failed:', error.message);
  } finally {
    await mongoose.connection.close();
    process.exit(0);
  }
};

seed();